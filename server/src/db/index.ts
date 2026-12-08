import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// În producție (Docker) datele stau în DATA_DIR, pe un volum persistent
export const dataDir = process.env.DATA_DIR || path.resolve(__dirname, '../..');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'data.db');

const client = createClient({
  url: `file:${dbPath}`,
});

export const db = drizzle(client, { schema });

async function addColumnIfMissing(sql: string) {
  try {
    await client.execute(sql);
  } catch {
    // Coloana există deja
  }
}

export async function initDb() {
  await client.execute('PRAGMA foreign_keys = ON');

  await client.execute(`
    CREATE TABLE IF NOT EXISTS payment_requests (
      id TEXT PRIMARY KEY,
      amount REAL NOT NULL,
      reason TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      target_count INTEGER,
      target_total REAL,
      is_closed INTEGER NOT NULL DEFAULT 0
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS payment_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL REFERENCES payment_requests(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL,
      requestee TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('accepted', 'declined')),
      note TEXT,
      responded_at TEXT NOT NULL
    )
  `);

  // Versiunea veche permitea un singur nume per browser (endpoint UNIQUE) -> o refacem
  const oldPush = await client.execute(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'push_subscriptions'",
  );
  if (String(oldPush.rows[0]?.sql ?? '').includes('endpoint TEXT NOT NULL UNIQUE')) {
    await client.execute('ALTER TABLE push_subscriptions RENAME TO push_subscriptions_old');
  }

  await client.execute(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      subscription_json TEXT NOT NULL
    )
  `);
  await client.execute(`
    CREATE UNIQUE INDEX IF NOT EXISTS push_user_endpoint_unique
    ON push_subscriptions(username, endpoint)
  `);

  if (oldPush.rows.length > 0) {
    const hasOld = await client.execute(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'push_subscriptions_old'",
    );
    if (hasOld.rows.length > 0) {
      await client.execute(`
        INSERT OR IGNORE INTO push_subscriptions (username, endpoint, subscription_json)
        SELECT username, endpoint, subscription_json FROM push_subscriptions_old
      `);
      await client.execute('DROP TABLE push_subscriptions_old');
    }
  }

  // Migrări ușoare dacă există deja o bază de date mai veche
  await addColumnIfMissing('ALTER TABLE payment_requests ADD COLUMN target_count INTEGER');
  await addColumnIfMissing('ALTER TABLE payment_requests ADD COLUMN target_total REAL');
  await addColumnIfMissing('ALTER TABLE payment_requests ADD COLUMN is_closed INTEGER NOT NULL DEFAULT 0');
  await addColumnIfMissing('ALTER TABLE payment_responses ADD COLUMN note TEXT');
  await addColumnIfMissing("ALTER TABLE payment_responses ADD COLUMN client_id TEXT NOT NULL DEFAULT ''");

  // Backfill pentru rânduri vechi fără client_id și migrare index unic pe (request_id, client_id)
  await client.execute(`
    UPDATE payment_responses
    SET client_id = 'legacy-' || id
    WHERE client_id IS NULL OR client_id = ''
  `);
  await client.execute('DROP INDEX IF EXISTS request_requestee_unique');
  await client.execute(`
    CREATE UNIQUE INDEX IF NOT EXISTS request_client_unique
    ON payment_responses(request_id, client_id)
  `);
}
