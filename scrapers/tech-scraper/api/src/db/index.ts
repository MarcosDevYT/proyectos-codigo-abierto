/**
 * Base de datos: libSQL.
 *
 * En local es un archivo SQLite (data/tech-scraper.sqlite). En Render el
 * disco del plan free se borra en cada deploy, así que en producción va
 * Turso (DATABASE_URL=libsql://... + DATABASE_AUTH_TOKEN). Mismo cliente y
 * mismo SQL en los dos casos.
 */

import { createClient, type Client } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { config } from "../config";

function resolveUrl(): string {
  if (config.databaseUrl) return config.databaseUrl;
  const dir = join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  return `file:${join(dir, "tech-scraper.sqlite").replace(/\\/g, "/")}`;
}

export const db: Client = createClient({
  url: resolveUrl(),
  authToken: config.databaseAuthToken ?? undefined,
});

/**
 * Esquema. Idempotente: corre en cada arranque.
 *
 * - searches: cada búsqueda o comparación distinta que hizo un usuario.
 * - search_runs: cada vez que se ejecutó (a mano o por el cron), con el
 *   mejor precio de ese momento: es la curva de precio de la búsqueda.
 * - price_snapshots: precio de cada oferta en el tiempo. Sólo se guarda una
 *   fila nueva si cambió el precio o el stock, o si pasó un día.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS searches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('search', 'compare')),
    input TEXT NOT NULL,
    normalized TEXT NOT NULL,
    title TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_requested_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_run_at TEXT,
    run_count INTEGER NOT NULL DEFAULT 0,
    UNIQUE (kind, normalized)
  )`,
  `CREATE TABLE IF NOT EXISTS search_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    search_id INTEGER NOT NULL REFERENCES searches(id) ON DELETE CASCADE,
    ran_at TEXT NOT NULL DEFAULT (datetime('now')),
    trigger TEXT NOT NULL CHECK (trigger IN ('user', 'schedule')),
    result_count INTEGER NOT NULL,
    best_price INTEGER,
    best_offer_id TEXT,
    best_store TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_runs_search ON search_runs (search_id, ran_at)`,
  `CREATE TABLE IF NOT EXISTS price_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    offer_id TEXT NOT NULL,
    store TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    cash INTEGER,
    list INTEGER,
    in_stock INTEGER,
    captured_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_snapshots_offer ON price_snapshots (offer_id, captured_at)`,
  // Pausas automáticas por tienda (services/store-guard.ts). `until` en ms epoch.
  `CREATE TABLE IF NOT EXISTS store_pauses (
    store TEXT PRIMARY KEY,
    status INTEGER NOT NULL,
    until INTEGER NOT NULL,
    streak INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
];

let ready: Promise<void> | null = null;

/** Crea las tablas una sola vez; los demás módulos lo esperan antes de usar la base. */
export function ensureSchema(): Promise<void> {
  ready ??= (async () => {
    await db.execute("PRAGMA foreign_keys = ON");
    await db.batch(SCHEMA, "write");
  })().catch((error) => {
    // Sin esto, una falla al arrancar (Turso caído) quedaría cacheada para siempre.
    ready = null;
    throw error;
  });
  return ready;
}
