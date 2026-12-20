/**
 * Métricas por tienda (última hora, en memoria).
 *
 * Cada pedido real a una tienda (búsqueda o ficha) deja un evento: éxito,
 * fallo u omitido por pausa. Lo que sale de la caché no cuenta: no tocó la
 * tienda. Con eso GET /stores/health arma el estado de cada una.
 *
 * Es en memoria a propósito: son números operativos de corto plazo; el
 * estado que importa sobrevivir a un reinicio (las pausas) ya va a Turso.
 */

import type { StoreId } from "../core/types";

export type EventKind = "ok" | "error" | "skipped";

interface MetricEvent {
  at: number;
  kind: EventKind;
  ms: number;
  status?: number;
  message?: string;
}

const WINDOW_MS = 60 * 60 * 1000;
/** Tope por tienda para que la memoria no crezca aunque haya mucho tráfico. */
const MAX_EVENTS = 2_000;

const events = new Map<StoreId, MetricEvent[]>();
const lastOk = new Map<StoreId, number>();
const lastError = new Map<StoreId, { at: number; message: string; status?: number }>();

export function recordEvent(store: StoreId, event: Omit<MetricEvent, "at"> & { at?: number }) {
  const at = event.at ?? Date.now();
  const list = events.get(store) ?? [];
  list.push({ ...event, at });
  if (list.length > MAX_EVENTS) list.splice(0, list.length - MAX_EVENTS);
  events.set(store, list);
  if (event.kind === "ok") lastOk.set(store, at);
  if (event.kind === "error") lastError.set(store, { at, message: event.message ?? "error", status: event.status });
}

function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[Math.max(0, index)]!);
}

export type HealthStatus = "ok" | "degraded" | "down" | "idle";

export interface StoreMetrics {
  requests: number;
  ok: number;
  errors: number;
  skipped: number;
  /** 0-1, sobre pedidos que llegaron a la tienda (sin contar omitidos). */
  successRate: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  lastSuccessAt: string | null;
  lastError: { at: string; message: string; status?: number } | null;
  status: HealthStatus;
}

export function metricsFor(store: StoreId, now = Date.now()): StoreMetrics {
  const all = events.get(store) ?? [];
  // Poda: fuera de la ventana no sirve.
  const recent = all.filter((e) => now - e.at <= WINDOW_MS);
  if (recent.length !== all.length) events.set(store, recent);

  const ok = recent.filter((e) => e.kind === "ok");
  const errors = recent.filter((e) => e.kind === "error");
  const skipped = recent.length - ok.length - errors.length;
  const attempted = ok.length + errors.length;
  const successRate = attempted ? ok.length / attempted : null;
  const latencies = ok.map((e) => e.ms).sort((a, b) => a - b);

  const status: HealthStatus =
    attempted === 0 ? "idle" : successRate! >= 0.9 ? "ok" : successRate! >= 0.5 ? "degraded" : "down";

  const okAt = lastOk.get(store);
  const err = lastError.get(store);
  return {
    requests: recent.length,
    ok: ok.length,
    errors: errors.length,
    skipped,
    successRate: successRate === null ? null : Math.round(successRate * 1000) / 1000,
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    lastSuccessAt: okAt ? new Date(okAt).toISOString() : null,
    lastError: err ? { at: new Date(err.at).toISOString(), message: err.message, status: err.status } : null,
    status,
  };
}

/** Sólo para tests. */
export function resetMetrics() {
  events.clear();
  lastOk.clear();
  lastError.clear();
}
