import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import webpush from 'web-push';
import { dataDir, db } from './db/index.js';
import { pushSubscriptions } from './db/schema.js';

const vapidFilePath = path.join(dataDir, 'vapid-keys.json');

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

function loadOrCreateVapidKeys(): VapidKeys {
  if (fs.existsSync(vapidFilePath)) {
    const raw = fs.readFileSync(vapidFilePath, 'utf-8');
    return JSON.parse(raw) as VapidKeys;
  }

  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(vapidFilePath, JSON.stringify(keys, null, 2), 'utf-8');
  return keys;
}

const vapidKeys = loadOrCreateVapidKeys();

webpush.setVapidDetails(
  'mailto:contact@plataqr.local',
  vapidKeys.publicKey,
  vapidKeys.privateKey,
);

export function getPublicVapidKey() {
  return vapidKeys.publicKey;
}

export async function sendPushToUser(
  username: string,
  payload: { title: string; body: string; url: string },
) {
  const subs = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.username, username));

  if (subs.length === 0) return;

  const message = JSON.stringify(payload);

  await Promise.all(
    subs.map(async (row) => {
      try {
        const subscription = JSON.parse(row.subscriptionJson) as webpush.PushSubscription;
        await webpush.sendNotification(subscription, message);
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;

        if (statusCode === 404 || statusCode === 410) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.endpoint, row.endpoint));
        } else {
          console.error('Eroare la trimiterea notificării push:', err);
        }
      }
    }),
  );
}
