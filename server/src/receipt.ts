import crypto from 'node:crypto';
import { chat } from '@tanstack/ai';
import { GEMINI_MODELS, geminiText } from '@tanstack/ai-gemini';
import { z } from 'zod';

type GeminiModel = (typeof GEMINI_MODELS)[number];

const DEFAULT_MODEL: GeminiModel = 'gemini-3.5-flash-lite';

function resolveModel(): GeminiModel {
  const fromEnv = process.env.GEMINI_MODEL?.trim();
  return fromEnv && (GEMINI_MODELS as readonly string[]).includes(fromEnv)
    ? (fromEnv as GeminiModel)
    : DEFAULT_MODEL;
}

// Cheia se citește din GEMINI_API_KEY (sau GOOGLE_API_KEY) de către adaptorul Gemini
export function isReceiptScanEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim());
}

const ReceiptSchema = z.object({
  isReceipt: z.boolean().meta({
    description: 'true dacă imaginea este un bon, o notă de plată, o factură sau o chitanță',
  }),
  total: z.number().nullable().meta({
    description:
      'Totalul final de plată de pe document (inclusiv TVA, după reduceri, fără bacșiș adăugat de mână). null dacă nu se poate citi.',
  }),
  currency: z.string().meta({
    description: 'Codul ISO al monedei (ex. RON, EUR). Implicit RON dacă documentul e din România.',
  }),
  description: z.string().meta({
    description:
      'Motiv scurt pentru cererea de plată, în română, max 40 de caractere: numele localului sau al firmei și ce s-a cumpărat, ex. „Nota La Mama”, „Pizza Hut — cină”, „Factură Enel”.',
  }),
});

export type ReceiptScan = z.infer<typeof ReceiptSchema>;

export const MAX_RECEIPT_BYTES = 8 * 1024 * 1024;

export async function scanReceipt(image: { base64: string; mimeType: string }): Promise<ReceiptScan> {
  const result = await chat({
    adapter: geminiText(resolveModel()),
    threadId: `receipt-${crypto.randomUUID()}`,
    systemPrompts: [
      'Ești un asistent care citește bonuri fiscale, note de restaurant, facturi și chitanțe din poze. ' +
        'Extragi totalul de plată și o descriere scurtă. Nu inventa valori: dacă totalul nu se vede, întoarce null.',
    ],
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', content: 'Extrage totalul și descrierea din acest document.' },
          { type: 'image', source: { type: 'data', value: image.base64, mimeType: image.mimeType } },
        ],
      },
    ],
    outputSchema: ReceiptSchema,
  });

  return {
    ...result,
    total: result.total != null && result.total > 0 ? Math.round(result.total * 100) / 100 : null,
    currency: result.currency.trim().toUpperCase() || 'RON',
    description: result.description.trim().slice(0, 80),
  };
}
