/**
 * Pausa automática por tienda (circuit breaker).
 *
 * Si una tienda responde 403 (nos bloqueó) o 429 (demasiados pedidos), dejamos
 * de consultarla por un rato en vez de insistir en cada búsqueda y en cada
 * pasada del cron. Insistir contra un bloqueo no lo levanta: sólo empeora la
 * reputación de la IP y molesta a la tienda.
 *
 * Estados:
 * - cerrado: sin registro, todo normal.
 * - abierto: pausada hasta `until`; no se la consulta.
 * - semiabierto: venció la pausa; pasa UN pedido de prueba. Si responde bien
 *   se levanta la pausa; si vuelve a bloquear, se pausa de nuevo y más largo.
 *   Mientras la prueba está en curso, el resto de los pedidos esperan afuera.
 *
 * Tiempos (bloqueos seguidos, sin un éxito en el medio):
 * - 429: respeta Retry-After si viene; si no, 1 → 5 → 15 → 60 → 360 min.
 * - 403: 6 h → 12 h → 24 h. No es un error pasajero: la pausa evita
 *   insistir, no promete que después vaya a estar permitido.
 *
 * El estado se guarda en la base (tabla store_pauses) para sobrevivir a los
 * reinicios y deploys de Render; en memoria hay una copia para no consultar
 * la base en cada búsqueda.
 */

import { HttpError } from "../core/http";
import type { StoreId } from "../core/types";
import { db, ensureSchema } from "../db";
import { recordEvent } from "./store-metrics";

type BlockStatus = 403 | 429;

interface PauseState {
  until: number;
  status: BlockStatus;
  /** Bloqueos seguidos sin un éxito en el medio. */
  streak: number;
}

export interface PauseInfo {
  until: string;
  status: BlockStatus;
  /** "probing" = semiabierto, con un pedido de prueba en curso. */
  phase: "paused" | "probing";
  reason: string;
}

const MINUTE = 60_000;
const BACKOFF_429 = [1, 5, 15, 60, 360].map((m) => m * MINUTE);
const BACKOFF_403 = [6, 12, 24].map((h) => h * 60 * MINUTE);

const state = new Map<StoreId, PauseState>();
/** Tiendas con un pedido de prueba (semiabierto) en curso. */
const probing = new Set<StoreId>();

export class StorePausedError extends Error {
  constructor(
    public store: StoreId,
    public pause: PauseInfo,
  ) {
    super(pause.reason);
  }
}

// ── Persistencia ────────────────────────────────────────────

/** Carga las pausas guardadas. Se llama una vez al arrancar. */
export async function loadPauses(): Promise<void> {
  await ensureSchema();
  const rows = await db.execute("SELECT store, status, until, streak FROM store_pauses");
  for (const r of rows.rows) {
    state.set(String(r.store) as StoreId, {
      status: Number(r.status) as BlockStatus,
      until: Number(r.until),
      streak: Number(r.streak),
    });
  }
  if (rows.rows.length) console.info(`[guard] ${rows.rows.length} pausa(s) cargadas de la base`);
}

/** La base es respaldo: si falla, la pausa en memoria sigue funcionando. */
function persist(store: StoreId, s: PauseState | null) {
  const query = s
    ? {
        sql: `INSERT INTO store_pauses (store, status, until, streak, updated_at) VALUES (?, ?, ?, ?, ?)
              ON CONFLICT (store) DO UPDATE SET status = excluded.status, until = excluded.until,
                streak = excluded.streak, updated_at = excluded.updated_at`,
        args: [store, s.status, s.until, s.streak, Date.now()],
      }
    : { sql: "DELETE FROM store_pauses WHERE store = ?", args: [store] };
  ensureSchema()
    .then(() => db.execute(query))
    .catch((error) => console.warn(`[guard] no se pudo guardar la pausa de ${store}: ${error}`));
}

// ── Lógica ──────────────────────────────────────────────────

/** Busca un HttpError 403/429 en la cadena de `cause` (los adaptadores envuelven los errores). */
function blockingError(error: unknown): HttpError | null {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    if (current instanceof HttpError && (current.status === 403 || current.status === 429)) return current;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

function describe(status: BlockStatus, until: number, phase: PauseInfo["phase"]): string {
  if (phase === "probing") return "Comprobando si la tienda volvió a responder.";
  const time = new Date(until).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  });
  return status === 403
    ? `Pausada hasta las ${time}: la tienda bloqueó las consultas (403).`
    : `Pausada hasta las ${time}: la tienda pidió bajar la frecuencia (429).`;
}

/** Estado visible de la pausa, o null si la tienda se puede consultar. */
export function pauseOf(store: StoreId): PauseInfo | null {
  const s = state.get(store);
  if (!s) return null;
  const phase = s.until > Date.now() ? "paused" : probing.has(store) ? "probing" : null;
  if (!phase) return null;
  return { until: new Date(s.until).toISOString(), status: s.status, phase, reason: describe(s.status, s.until, phase) };
}

export function allPauses(): Partial<Record<StoreId, PauseInfo>> {
  const result: Partial<Record<StoreId, PauseInfo>> = {};
  for (const store of state.keys()) {
    const p = pauseOf(store);
    if (p) result[store] = p;
  }
  return result;
}

function recordBlock(store: StoreId, error: HttpError) {
  const status = error.status as BlockStatus;
  const prev = state.get(store);
  const streak = prev?.status === status ? prev.streak + 1 : 1;
  const ladder = status === 429 ? BACKOFF_429 : BACKOFF_403;
  const max = ladder[ladder.length - 1]!;
  const backoff = ladder[Math.min(streak, ladder.length) - 1]!;
  const wait = status === 429 && error.retryAfterMs !== null ? Math.min(Math.max(error.retryAfterMs, MINUTE), max) : backoff;
  const next: PauseState = { until: Date.now() + wait, status, streak };
  state.set(store, next);
  persist(store, next);
  console.warn(`[guard] ${store}: ${status} (#${streak} seguido) → pausada ${Math.round(wait / MINUTE)} min`);
}

function recordSuccess(store: StoreId) {
  if (!state.has(store)) return;
  state.delete(store);
  persist(store, null);
  console.info(`[guard] ${store}: respondió bien, se levanta la pausa`);
}

/** Levanta la pausa a mano (POST /stores/:id/resume). */
export function resumeStore(store: StoreId): boolean {
  const had = state.delete(store);
  probing.delete(store);
  if (had) {
    persist(store, null);
    console.info(`[guard] ${store}: pausa levantada a mano`);
  }
  return had;
}

/**
 * Corre un pedido a una tienda respetando la pausa: si está pausada (o
 * alguien ya está haciendo el pedido de prueba) no la toca y tira
 * StorePausedError; si responde 403/429, la pausa.
 */
export async function guarded<T>(store: StoreId, fn: () => Promise<T>): Promise<T> {
  const pause = pauseOf(store);
  if (pause) {
    recordEvent(store, { kind: "skipped", ms: 0, message: pause.reason });
    throw new StorePausedError(store, pause);
  }

  // Venció la pausa: este pedido es la prueba (semiabierto).
  const isProbe = state.has(store);
  if (isProbe) {
    probing.add(store);
    console.info(`[guard] ${store}: pausa vencida, pedido de prueba`);
  }

  const started = performance.now();
  try {
    const result = await fn();
    recordSuccess(store);
    recordEvent(store, { kind: "ok", ms: performance.now() - started });
    return result;
  } catch (error) {
    const blocked = blockingError(error);
    if (blocked) recordBlock(store, blocked);
    recordEvent(store, {
      kind: "error",
      ms: performance.now() - started,
      status: httpStatusOf(error) ?? undefined,
      message: rootMessage(error),
    });
    // Una prueba que falla por otra cosa (timeout, 500) no levanta ni
    // extiende la pausa: el próximo pedido vuelve a probar.
    throw error;
  } finally {
    if (isProbe) probing.delete(store);
  }
}

/** Status HTTP en la cadena de `cause`, si hubo. */
function httpStatusOf(error: unknown): number | null {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    if (current instanceof HttpError) return current.status;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

/** El mensaje más específico de la cadena (el del error original, no el envoltorio). */
function rootMessage(error: unknown): string {
  let current: unknown = error;
  let message = error instanceof Error ? error.message : String(error);
  for (let depth = 0; current && depth < 5; depth++) {
    if (current instanceof Error) message = current.message;
    current = (current as { cause?: unknown }).cause;
  }
  return message.slice(0, 200);
}

/** Sólo para tests. */
export function resetGuard() {
  state.clear();
  probing.clear();
}
