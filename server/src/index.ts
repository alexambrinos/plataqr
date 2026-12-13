import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { and, desc, eq } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { streamSSE } from 'hono/streaming';
import QRCode from 'qrcode';
import { db, initDb } from './db/index.js';
import {
  paymentRequests,
  paymentResponses,
  pushSubscriptions,
  type PaymentRequestRow,
  type PaymentResponseRow,
} from './db/schema.js';
import { getPublicVapidKey, sendPushToUser } from './push.js';
import { isReceiptScanEnabled, MAX_RECEIPT_BYTES, scanReceipt } from './receipt.js';

// În dezvoltare citim variabilele din server/.env (în producție vin din Coolify)
const envFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env');
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const app = new Hono();

app.use('/api/*', cors());

// Abonați SSE în memorie grupați după id-ul cererii
type SseListener = (eventName: string, data: unknown) => void;
const requestListeners = new Map<string, Set<SseListener>>();

function subscribeToRequest(requestId: string, listener: SseListener) {
  let set = requestListeners.get(requestId);
  if (!set) {
    set = new Set();
    requestListeners.set(requestId, set);
  }
  set.add(listener);

  return () => {
    set.delete(listener);
    if (set.size === 0) {
      requestListeners.delete(requestId);
    }
  };
}

function broadcastRequestUpdate(requestId: string, eventName: string, data: unknown) {
  const set = requestListeners.get(requestId);
  if (!set) return;
  for (const listener of set) {
    listener(eventName, data);
  }
}

function getUsername(c: Context): string | null {
  const raw = c.req.header('x-username')?.trim();
  return raw && raw.length > 0 ? raw : null;
}

function getClientId(c: Context): string | null {
  const raw = c.req.header('x-client-id')?.trim();
  return raw && raw.length > 0 ? raw : null;
}

function getBaseUrl(c: Context): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const appOrigin = c.req.header('x-app-origin') || c.req.header('origin');
  if (appOrigin) {
    return appOrigin.replace(/\/$/, '');
  }
  return 'http://localhost:5173';
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatRon(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} RON`;
}

async function formatRequest(
  request: PaymentRequestRow,
  responses: PaymentResponseRow[],
  baseUrl: string,
  options: { includeQr?: boolean; clientId?: string | null } = {},
) {
  const { includeQr = true, clientId = null } = options;
  const acceptedCount = responses.filter((r) => r.status === 'accepted').length;
  const total = roundMoney(acceptedCount * request.amount);
  const payUrl = `${baseUrl}/pay/${request.id}`;
  const qrCodeDataUrl = includeQr
    ? await QRCode.toDataURL(payUrl, { width: 320, margin: 2 })
    : undefined;

  const matched = clientId ? responses.find((r) => r.clientId === clientId) : undefined;

  return {
    id: request.id,
    amount: request.amount,
    reason: request.reason,
    createdAt: request.createdAt,
    createdBy: request.createdBy,
    targetCount: request.targetCount ?? null,
    targetTotal: request.targetTotal ?? null,
    isClosed: Boolean(request.isClosed),
    responses: responses.map((r) => ({
      id: r.id,
      requestee: r.requestee,
      status: r.status,
      note: r.note ?? null,
      respondedAt: r.respondedAt,
    })),
    myResponse: matched
      ? {
          id: matched.id,
          requestee: matched.requestee,
          status: matched.status,
          note: matched.note ?? null,
          respondedAt: matched.respondedAt,
        }
      : null,
    total,
    payUrl,
    qrCodeDataUrl,
  };
}

app.get('/api/health', (c) => c.json({ ok: true }));

// Ce funcții opționale sunt active pe server (ex. scanarea bonurilor cu AI)
app.get('/api/config', (c) => c.json({ receiptScan: isReceiptScanEnabled() }));

// Scanează poza unui bon / unei note / facturi și extrage totalul + o descriere
app.post('/api/receipts/scan', async (c) => {
  const username = getUsername(c);
  if (!username) {
    return c.json({ error: 'Te rugăm să te autentifici cu un nume de utilizator.' }, 401);
  }
  if (!isReceiptScanEnabled()) {
    return c.json({ error: 'Scanarea bonurilor nu este configurată pe server.' }, 503);
  }

  const body = await c.req.parseBody().catch(() => null);
  const file = body?.image;
  if (!(file instanceof File)) {
    return c.json({ error: 'Alege o poză cu bonul sau factura.' }, 400);
  }
  if (!file.type.startsWith('image/')) {
    return c.json({ error: 'Fișierul trebuie să fie o imagine.' }, 400);
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    return c.json({ error: 'Poza este prea mare (maxim 8 MB).' }, 413);
  }

  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString('base64');
    const scan = await scanReceipt({ base64, mimeType: file.type });

    if (!scan.isReceipt || scan.total == null) {
      return c.json(
        { error: 'Nu am găsit un total pe poză. Încearcă o poză mai clară sau completează manual.' },
        422,
      );
    }
    return c.json(scan);
  } catch (err) {
    console.error('Scanarea bonului a eșuat:', err);
    const message = err instanceof Error ? err.message : '';
    const rateLimited = /429|quota|rate/i.test(message);
    return c.json(
      {
        error: rateLimited
          ? 'Limita gratuită de scanări a fost atinsă. Încearcă din nou peste un minut.'
          : 'Nu am putut citi bonul. Încearcă din nou sau completează manual.',
      },
      rateLimited ? 429 : 502,
    );
  }
});

// Creează o cerere nouă de plată (normală sau „Împarte nota”) și generează codul QR
app.post('/api/requests', async (c) => {
  const username = getUsername(c);
  if (!username) {
    return c.json({ error: 'Te rugăm să te autentifici cu un nume de utilizator.' }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const amount = Number(body?.amount);
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';

  const rawTargetCount = body?.targetCount != null ? Number(body.targetCount) : null;
  const targetCount =
    rawTargetCount != null && Number.isInteger(rawTargetCount) && rawTargetCount >= 1
      ? rawTargetCount
      : null;

  const rawTargetTotal = body?.targetTotal != null ? Number(body.targetTotal) : null;
  const targetTotal =
    rawTargetTotal != null && Number.isFinite(rawTargetTotal) && rawTargetTotal > 0
      ? roundMoney(rawTargetTotal)
      : targetCount
        ? roundMoney(amount * targetCount)
        : null;

  if (!Number.isFinite(amount) || amount <= 0) {
    return c.json({ error: 'Suma trebuie să fie un număr pozitiv.' }, 400);
  }
  if (!reason) {
    return c.json({ error: 'Te rugăm să introduci un motiv pentru cerere.' }, 400);
  }

  const newRequest: PaymentRequestRow = {
    id: crypto.randomUUID(),
    amount: roundMoney(amount),
    reason,
    createdBy: username,
    createdAt: new Date().toISOString(),
    targetCount,
    targetTotal,
    isClosed: 0,
  };

  await db.insert(paymentRequests).values(newRequest);

  const payload = await formatRequest(newRequest, [], getBaseUrl(c), {
    includeQr: true,
    clientId: getClientId(c),
  });
  return c.json(payload, 201);
});

// Listează cererile create de utilizatorul curent
app.get('/api/requests', async (c) => {
  const username = getUsername(c);
  if (!username) {
    return c.json({ error: 'Te rugăm să te autentifici cu un nume de utilizator.' }, 401);
  }

  const requests = await db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.createdBy, username))
    .orderBy(desc(paymentRequests.createdAt));

  const baseUrl = getBaseUrl(c);
  const result = await Promise.all(
    requests.map(async (reqRow) => {
      const responses = await db
        .select()
        .from(paymentResponses)
        .where(eq(paymentResponses.requestId, reqRow.id))
        .orderBy(desc(paymentResponses.respondedAt));

      return formatRequest(reqRow, responses, baseUrl, { includeQr: false });
    }),
  );

  return c.json(result);
});

// Detalii pentru o singură cerere de plată
app.get('/api/requests/:id', async (c) => {
  const id = c.req.param('id');

  const [request] = await db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.id, id));

  if (!request) {
    return c.json({ error: 'Cererea de plată nu a fost găsită.' }, 404);
  }

  const responses = await db
    .select()
    .from(paymentResponses)
    .where(eq(paymentResponses.requestId, id))
    .orderBy(desc(paymentResponses.respondedAt));

  const payload = await formatRequest(request, responses, getBaseUrl(c), {
    includeQr: true,
    clientId: getClientId(c),
  });
  return c.json(payload);
});

// Stream SSE pentru actualizări în timp real pe pagina solicitantului și în Mod Proiector
app.get('/api/requests/:id/stream', async (c) => {
  const id = c.req.param('id');

  const [request] = await db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.id, id));

  if (!request) {
    return c.json({ error: 'Cererea de plată nu a fost găsită.' }, 404);
  }

  return streamSSE(c, async (stream) => {
    let closed = false;

    const unsubscribe = subscribeToRequest(id, (eventName, data) => {
      if (closed) return;
      void stream.writeSSE({
        event: eventName,
        data: JSON.stringify(data),
      });
    });

    stream.onAbort(() => {
      closed = true;
      unsubscribe();
    });

    await stream.writeSSE({ event: 'connected', data: JSON.stringify({ ok: true }) });

    while (!closed) {
      await stream.sleep(20_000);
      if (!closed) {
        await stream.writeSSE({ event: 'ping', data: '{}' });
      }
    }
  });
});

// Închide sau redeschide o cerere de plată
app.patch('/api/requests/:id/status', async (c) => {
  const username = getUsername(c);
  if (!username) {
    return c.json({ error: 'Te rugăm să te autentifici mai întâi.' }, 401);
  }

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const isClosed = Boolean(body?.isClosed);

  const [request] = await db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.id, id));

  if (!request) {
    return c.json({ error: 'Cererea de plată nu a fost găsită.' }, 404);
  }

  if (request.createdBy !== username) {
    return c.json({ error: 'Doar creatorul cererii îi poate schimba starea.' }, 403);
  }

  await db
    .update(paymentRequests)
    .set({ isClosed: isClosed ? 1 : 0 })
    .where(eq(paymentRequests.id, id));

  const updatedRow: PaymentRequestRow = { ...request, isClosed: isClosed ? 1 : 0 };
  const responses = await db
    .select()
    .from(paymentResponses)
    .where(eq(paymentResponses.requestId, id))
    .orderBy(desc(paymentResponses.respondedAt));

  const payload = await formatRequest(updatedRow, responses, getBaseUrl(c), {
    includeQr: true,
    clientId: getClientId(c),
  });
  broadcastRequestUpdate(id, 'update', { request: payload });
  return c.json(payload);
});

// Răspunsul plătitorului (definitiv: o singură dată per client/dispozitiv) + SSE live + push
app.post('/api/requests/:id/respond', async (c) => {
  const username = getUsername(c);
  if (!username) {
    return c.json({ error: 'Te rugăm să introduci numele tău înainte de a răspunde.' }, 401);
  }

  const clientId = getClientId(c) ?? `user:${username}`;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const status = body?.status;
  const rawNote = typeof body?.note === 'string' ? body.note.trim() : '';
  const note = rawNote ? rawNote.slice(0, 120) : null;

  if (status !== 'accepted' && status !== 'declined') {
    return c.json({ error: 'Status invalid. Folosește "accepted" sau "declined".' }, 400);
  }

  const [request] = await db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.id, id));

  if (!request) {
    return c.json({ error: 'Cererea de plată nu a fost găsită.' }, 404);
  }

  if (request.isClosed) {
    return c.json({ error: 'Această cerere de plată a fost închisă de solicitant.' }, 400);
  }

  // Odată ce ai acceptat sau refuzat, răspunsul nu mai poate fi schimbat
  const [existing] = await db
    .select()
    .from(paymentResponses)
    .where(and(eq(paymentResponses.requestId, id), eq(paymentResponses.clientId, clientId)));

  if (existing) {
    return c.json(
      {
        error:
          existing.status === 'accepted'
            ? 'Ai acceptat deja această cerere de plată. Răspunsul nu mai poate fi modificat.'
            : 'Ai refuzat deja această cerere de plată. Răspunsul nu mai poate fi modificat.',
      },
      409,
    );
  }

  const now = new Date().toISOString();

  await db.insert(paymentResponses).values({
    requestId: id,
    clientId,
    requestee: username,
    status,
    note,
    respondedAt: now,
  });

  // Trimite notificare push către creatorul cererii
  const actionLabel = status === 'accepted' ? 'a acceptat' : 'a refuzat';
  const title =
    status === 'accepted' ? 'Cerere de plată acceptată' : 'Cerere de plată refuzată';
  const noteSuffix = note ? ` („${note}”)` : '';

  void sendPushToUser(request.createdBy, {
    title,
    body: `${username} ${actionLabel} cererea ta de ${formatRon(request.amount)} pentru „${request.reason}”${noteSuffix}.`,
    url: `/requests/${request.id}`,
  });

  const responses = await db
    .select()
    .from(paymentResponses)
    .where(eq(paymentResponses.requestId, id))
    .orderBy(desc(paymentResponses.respondedAt));

  const payload = await formatRequest(request, responses, getBaseUrl(c), {
    includeQr: true,
    clientId,
  });

  const publicPayload = { ...payload, myResponse: null };
  broadcastRequestUpdate(id, 'update', {
    request: publicPayload,
    latest: {
      requestee: username,
      status,
      note,
      respondedAt: now,
    },
  });

  return c.json(payload);
});

// Cheia publică VAPID pentru abonarea la Web Push
app.get('/api/push/public-key', (c) => {
  return c.json({ publicKey: getPublicVapidKey() });
});

// Salvează abonamentul de notificări push pentru utilizatorul curent
app.post('/api/push/subscribe', async (c) => {
  const username = getUsername(c);
  if (!username) {
    return c.json({ error: 'Te rugăm să te autentifici mai întâi.' }, 401);
  }

  const subscription = await c.req.json().catch(() => null);
  const endpoint = typeof subscription?.endpoint === 'string' ? subscription.endpoint : '';

  if (!endpoint) {
    return c.json({ error: 'Abonament push invalid.' }, 400);
  }

  const subscriptionJson = JSON.stringify(subscription);

  await db
    .insert(pushSubscriptions)
    .values({
      username,
      endpoint,
      subscriptionJson,
    })
    .onConflictDoUpdate({
      target: [pushSubscriptions.username, pushSubscriptions.endpoint],
      set: { subscriptionJson },
    });

  return c.json({ ok: true });
});

// În producție, același server livrează și frontend-ul construit (client/dist)
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(clientDist)) {
  const root = path.relative(process.cwd(), clientDist);
  app.use('/*', serveStatic({ root }));
  // Orice altă rută (ex. /pay/123) primește index.html, iar TanStack Router se ocupă de ea
  app.get('*', serveStatic({ root, path: 'index.html' }));
}

const port = Number(process.env.PORT) || 3000;

await initDb();

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Serverul API rulează la http://localhost:${info.port}`);
});
