/**
 * Límite de concurrencia por dominio.
 *
 * Sin esto, si coinciden el cron, varios usuarios y una comparación, una
 * tienda puede recibir decenas de pedidos simultáneos (Venex pide 3 páginas
 * por categoría, Maximus 4 fichas a la vez por búsqueda). Cada dominio tiene:
 * - un máximo de pedidos en vuelo (los demás esperan en una cola), y
 * - una separación mínima entre el inicio de dos pedidos.
 *
 * Es por proceso (en memoria): alcanza porque la API corre en una sola
 * instancia.
 */

export interface HostLimits {
  /** Pedidos simultáneos como máximo. */
  maxConcurrent: number;
  /** Milisegundos mínimos entre el inicio de dos pedidos al mismo dominio. */
  minGapMs: number;
}

export const DEFAULT_LIMITS: HostLimits = { maxConcurrent: 4, minGapMs: 150 };

interface HostState {
  active: number;
  queue: (() => void)[];
  /** Turno reservado más reciente. */
  lastStart: number;
  /** Inicio real del pedido más reciente. */
  lastActual: number;
  limits: HostLimits;
}

const hosts = new Map<string, HostState>();
const overrides = new Map<string, HostLimits>();

/** Límites propios para un dominio (ej. uno más lento o más delicado). */
export function setHostLimits(host: string, limits: Partial<HostLimits>) {
  const merged = { ...DEFAULT_LIMITS, ...limits };
  overrides.set(host, merged);
  const state = hosts.get(host);
  if (state) state.limits = merged;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function stateFor(host: string): HostState {
  let state = hosts.get(host);
  if (!state) {
    state = { active: 0, queue: [], lastStart: 0, lastActual: 0, limits: overrides.get(host) ?? DEFAULT_LIMITS };
    hosts.set(host, state);
  }
  return state;
}

async function acquire(host: string): Promise<() => void> {
  const state = stateFor(host);
  if (state.active >= state.limits.maxConcurrent) {
    await new Promise<void>((resolve) => state.queue.push(resolve));
  }
  state.active++;

  // Separación mínima: se reserva el turno antes de esperar, así dos pedidos
  // que salen juntos no calculan el mismo hueco.
  const now = Date.now();
  const startAt = Math.max(now, state.lastStart + state.limits.minGapMs);
  state.lastStart = startAt;
  if (startAt > now) await Bun.sleep(startAt - now);

  // Ajuste fino contra el inicio REAL del pedido anterior: los timers (sobre
  // todo en Windows) despiertan unos ms antes o después de lo pedido, y la
  // reserva sola dejaba huecos de 70-80 ms con un mínimo de 100. Entre el
  // chequeo y la asignación no hay await, así que no hay carrera.
  for (;;) {
    const wait = state.lastActual + state.limits.minGapMs - Date.now();
    if (wait <= 0) break;
    await Bun.sleep(wait);
  }
  state.lastActual = Date.now();
  state.lastStart = Math.max(state.lastStart, state.lastActual);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    state.active--;
    state.queue.shift()?.();
  };
}

/** Corre `fn` ocupando un lugar del dominio de `url`. */
export async function withHostSlot<T>(url: string, fn: () => Promise<T>): Promise<T> {
  const release = await acquire(hostOf(url));
  try {
    return await fn();
  } finally {
    release();
  }
}

/** Estado actual por dominio, para métricas. */
export function hostStats() {
  return [...hosts].map(([host, s]) => ({ host, active: s.active, queued: s.queue.length, ...s.limits }));
}
