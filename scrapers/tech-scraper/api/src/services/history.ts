/**
 * Historial: búsquedas guardadas, ejecuciones y precios en el tiempo.
 */

import type { InValue } from "@libsql/client";
import type { Offer, StoreId } from "../core/types";
import { db, ensureSchema } from "../db";

export type SearchKind = "search" | "compare";
export type RunTrigger = "user" | "schedule";

export interface PriceChange {
  previous: number;
  current: number;
  /** Negativo = bajó. */
  diffPct: number;
  /** Desde cuándo regía el precio anterior. */
  since: string;
}

export interface RecordInput {
  kind: SearchKind;
  input: string;
  normalized: string;
  title: string | null;
  trigger: RunTrigger;
  offers: Offer[];
  best: { price: number | null; offerId: string; store: StoreId } | null;
  resultCount: number;
}

interface SnapshotRow {
  offer_id: string;
  cash: number | null;
  list: number | null;
  in_stock: number | null;
  captured_at: string;
}

/** Una fila nueva por oferta sólo si cambió algo o pasó este tiempo. */
const SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_SNAPSHOT_OFFERS = 150;

const priceOf = (cash: number | null, list: number | null) => cash ?? list;
const stockFlag = (inStock: boolean | null) => (inStock === null ? null : inStock ? 1 : 0);
/** SQLite guarda "YYYY-MM-DD HH:MM:SS" en UTC, sin zona. */
const parseSqlDate = (value: string) => Date.parse(`${value.replace(" ", "T")}Z`);

export async function recordRun(input: RecordInput): Promise<{ searchId: number; priceChanges: Map<string, PriceChange> }> {
  await ensureSchema();

  const isUser = input.trigger === "user" ? 1 : 0;
  const upsert = await db.execute({
    sql: `INSERT INTO searches (kind, input, normalized, title, last_run_at, run_count)
          VALUES (?, ?, ?, ?, datetime('now'), 1)
          ON CONFLICT (kind, normalized) DO UPDATE SET
            input = CASE WHEN ? THEN excluded.input ELSE searches.input END,
            title = COALESCE(excluded.title, searches.title),
            last_run_at = datetime('now'),
            last_requested_at = CASE WHEN ? THEN datetime('now') ELSE searches.last_requested_at END,
            run_count = searches.run_count + 1
          RETURNING id`,
    args: [input.kind, input.input, input.normalized, input.title, isUser, isUser],
  });
  const searchId = Number(upsert.rows[0]!.id);

  const offers = dedupe(input.offers).slice(0, MAX_SNAPSHOT_OFFERS);
  const latest = await latestSnapshots(offers.map((o) => o.id));
  const priceChanges = new Map<string, PriceChange>();
  const statements: { sql: string; args: InValue[] }[] = [
    {
      sql: `INSERT INTO search_runs (search_id, trigger, result_count, best_price, best_offer_id, best_store)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        searchId,
        input.trigger,
        input.resultCount,
        input.best?.price ?? null,
        input.best?.offerId ?? null,
        input.best?.store ?? null,
      ],
    },
  ];

  const now = Date.now();
  for (const offer of offers) {
    const prev = latest.get(offer.id);
    const cash = offer.price.cash;
    const list = offer.price.list;
    const current = priceOf(cash, list);

    if (prev) {
      const previous = priceOf(prev.cash, prev.list);
      if (previous && current && previous !== current) {
        priceChanges.set(offer.id, {
          previous,
          current,
          diffPct: Math.round(((current - previous) / previous) * 1000) / 10,
          since: prev.captured_at,
        });
      }
    }

    const changed =
      !prev ||
      prev.cash !== cash ||
      prev.list !== list ||
      prev.in_stock !== stockFlag(offer.inStock) ||
      now - parseSqlDate(prev.captured_at) > SNAPSHOT_MAX_AGE_MS;
    if (changed) {
      statements.push({
        sql: `INSERT INTO price_snapshots (offer_id, store, title, url, cash, list, in_stock) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [offer.id, offer.store, offer.title, offer.url, cash, list, stockFlag(offer.inStock)],
      });
    }
  }

  await db.batch(statements, "write");
  return { searchId, priceChanges };
}

function dedupe(offers: Offer[]): Offer[] {
  const seen = new Set<string>();
  return offers.filter((o) => !seen.has(o.id) && seen.add(o.id));
}

async function latestSnapshots(offerIds: string[]): Promise<Map<string, SnapshotRow>> {
  const result = new Map<string, SnapshotRow>();
  for (let i = 0; i < offerIds.length; i += 200) {
    const chunk = offerIds.slice(i, i + 200);
    if (chunk.length === 0) continue;
    const placeholders = chunk.map(() => "?").join(",");
    const rows = await db.execute({
      sql: `SELECT s.offer_id, s.cash, s.list, s.in_stock, s.captured_at
            FROM price_snapshots s
            JOIN (SELECT offer_id, MAX(id) AS id FROM price_snapshots WHERE offer_id IN (${placeholders}) GROUP BY offer_id) m
              ON s.id = m.id`,
      args: chunk,
    });
    for (const row of rows.rows) result.set(String(row.offer_id), row as unknown as SnapshotRow);
  }
  return result;
}

export interface SearchSummary {
  id: number;
  kind: SearchKind;
  input: string;
  title: string | null;
  createdAt: string;
  lastRequestedAt: string;
  lastRunAt: string | null;
  runCount: number;
  lastBestPrice: number | null;
  lastBestStore: string | null;
  lastResultCount: number | null;
  /** Mejor precio de la ejecución anterior, para mostrar la tendencia. */
  previousBestPrice: number | null;
  /** Mejor precio más bajo visto en todas las ejecuciones. */
  lowestBestPrice: number | null;
}

const SUMMARY_SELECT = `
  SELECT s.id, s.kind, s.input, s.title, s.created_at, s.last_requested_at, s.last_run_at, s.run_count,
    (SELECT best_price FROM search_runs WHERE search_id = s.id ORDER BY id DESC LIMIT 1) AS last_best_price,
    (SELECT best_store FROM search_runs WHERE search_id = s.id ORDER BY id DESC LIMIT 1) AS last_best_store,
    (SELECT result_count FROM search_runs WHERE search_id = s.id ORDER BY id DESC LIMIT 1) AS last_result_count,
    (SELECT best_price FROM search_runs WHERE search_id = s.id ORDER BY id DESC LIMIT 1 OFFSET 1) AS previous_best_price,
    (SELECT MIN(best_price) FROM search_runs WHERE search_id = s.id) AS lowest_best_price
  FROM searches s`;

function toSummary(row: Record<string, unknown>): SearchSummary {
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    id: Number(row.id),
    kind: row.kind as SearchKind,
    input: String(row.input),
    title: (row.title as string | null) ?? null,
    createdAt: String(row.created_at),
    lastRequestedAt: String(row.last_requested_at),
    lastRunAt: (row.last_run_at as string | null) ?? null,
    runCount: Number(row.run_count),
    lastBestPrice: num(row.last_best_price),
    lastBestStore: (row.last_best_store as string | null) ?? null,
    lastResultCount: num(row.last_result_count),
    previousBestPrice: num(row.previous_best_price),
    lowestBestPrice: num(row.lowest_best_price),
  };
}

export async function listSearches(limit = 20): Promise<SearchSummary[]> {
  await ensureSchema();
  const rows = await db.execute({ sql: `${SUMMARY_SELECT} ORDER BY s.last_requested_at DESC, s.id DESC LIMIT ?`, args: [limit] });
  return rows.rows.map((r) => toSummary(r as unknown as Record<string, unknown>));
}

export async function getSearch(id: number) {
  await ensureSchema();
  const rows = await db.execute({ sql: `${SUMMARY_SELECT} WHERE s.id = ?`, args: [id] });
  const row = rows.rows[0];
  if (!row) return null;
  const runs = await db.execute({
    sql: `SELECT ran_at, trigger, result_count, best_price, best_offer_id, best_store
          FROM search_runs WHERE search_id = ? ORDER BY id DESC LIMIT 60`,
    args: [id],
  });
  return {
    ...toSummary(row as unknown as Record<string, unknown>),
    runs: runs.rows.map((r) => ({
      ranAt: String(r.ran_at),
      trigger: r.trigger as RunTrigger,
      resultCount: Number(r.result_count),
      bestPrice: r.best_price === null ? null : Number(r.best_price),
      bestOfferId: (r.best_offer_id as string | null) ?? null,
      bestStore: (r.best_store as string | null) ?? null,
    })),
  };
}

export async function deleteSearch(id: number): Promise<boolean> {
  await ensureSchema();
  // Sin depender de ON DELETE CASCADE: Turso no siempre tiene foreign_keys activo.
  const res = await db.batch(
    [
      { sql: "DELETE FROM search_runs WHERE search_id = ?", args: [id] },
      { sql: "DELETE FROM searches WHERE id = ?", args: [id] },
    ],
    "write",
  );
  return (res[1]?.rowsAffected ?? 0) > 0;
}

export async function offerHistory(offerId: string) {
  await ensureSchema();
  const rows = await db.execute({
    sql: `SELECT store, title, url, cash, list, in_stock, captured_at
          FROM price_snapshots WHERE offer_id = ? ORDER BY id ASC LIMIT 500`,
    args: [offerId],
  });
  return rows.rows.map((r) => ({
    capturedAt: String(r.captured_at),
    cash: r.cash === null ? null : Number(r.cash),
    list: r.list === null ? null : Number(r.list),
    inStock: r.in_stock === null ? null : Number(r.in_stock) === 1,
    title: String(r.title),
    url: String(r.url),
    store: String(r.store),
  }));
}

/** Búsquedas a refrescar: no corridas en `intervalHours` y pedidas en los últimos `maxIdleDays`. */
export async function dueSearches(intervalHours: number, maxIdleDays: number, limit: number) {
  await ensureSchema();
  const rows = await db.execute({
    sql: `SELECT id, kind, input FROM searches
          WHERE (last_run_at IS NULL OR last_run_at <= datetime('now', ?))
            AND last_requested_at >= datetime('now', ?)
          ORDER BY last_run_at ASC
          LIMIT ?`,
    args: [`-${intervalHours} hours`, `-${maxIdleDays} days`, limit],
  });
  return rows.rows.map((r) => ({ id: Number(r.id), kind: r.kind as SearchKind, input: String(r.input) }));
}

export async function getSearchRef(id: number) {
  await ensureSchema();
  const rows = await db.execute({ sql: "SELECT id, kind, input FROM searches WHERE id = ?", args: [id] });
  const r = rows.rows[0];
  return r ? { id: Number(r.id), kind: r.kind as SearchKind, input: String(r.input) } : null;
}
