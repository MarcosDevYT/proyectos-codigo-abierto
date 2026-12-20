/**
 * Cliente HTTP para las tiendas.
 *
 * Todas las tiendas que soportamos responden HTML o JSON del servidor, así que
 * alcanza con fetch: sin navegador headless, que en el plan free de Render
 * (512 MB) es lo primero que tumba la instancia.
 *
 * Cada pedido pasa por el límite de concurrencia del dominio (core/limiter.ts)
 * y los reintentos usan espera exponencial con variación aleatoria.
 */

import { withHostSlot } from "./limiter";

export const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const DEFAULT_TIMEOUT_MS = 15_000;
/** Base de la espera entre reintentos: 500 ms, 1 s, 2 s... (+ variación). */
const BACKOFF_BASE_MS = 500;
/** Un Retry-After más largo que esto no se espera acá: se corta y decide la pausa por tienda. */
const MAX_INLINE_RETRY_AFTER_MS = 5_000;

export interface FetchOptions {
  timeoutMs?: number;
  headers?: Record<string, string>;
  /** Fuerza el charset al decodificar (Venex sirve ISO-8859-1). */
  encoding?: string;
  retries?: number;
}

export async function fetchText(url: string, opts: FetchOptions = {}): Promise<string> {
  const res = await fetchWithRetry(url, opts);
  const buffer = await res.arrayBuffer();
  const encoding = opts.encoding ?? charsetFrom(res.headers.get("content-type")) ?? "utf-8";
  // Bun tipa el constructor con una lista cerrada; en runtime acepta cualquier label WHATWG.
  return new TextDecoder(encoding as ConstructorParameters<typeof TextDecoder>[0]).decode(buffer);
}

export async function fetchJson<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const res = await fetchWithRetry(url, {
    ...opts,
    headers: { Accept: "application/json", ...opts.headers },
  });
  return (await res.json()) as T;
}

/**
 * Espera antes del reintento `attempt` (0 = primero): exponencial con
 * variación aleatoria ("full jitter" acotado), para que varios pedidos que
 * fallaron juntos no vuelvan a pegarle a la tienda todos en el mismo instante.
 */
export function backoffDelay(attempt: number, random = Math.random): number {
  const ceiling = BACKOFF_BASE_MS * 2 ** attempt;
  return Math.round(ceiling / 2 + random() * (ceiling / 2));
}

async function fetchWithRetry(url: string, opts: FetchOptions): Promise<Response> {
  const retries = opts.retries ?? 1;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    let waitMs = backoffDelay(attempt);
    try {
      // El lugar del dominio se ocupa sólo mientras dura el pedido, no durante la espera.
      const res = await withHostSlot(url, () =>
        fetch(url, {
          signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS),
          headers: {
            "User-Agent": USER_AGENT,
            "Accept-Language": "es-AR,es;q=0.9",
            Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
            ...opts.headers,
          },
          redirect: "follow",
        }),
      );
      const retryAfter = parseRetryAfter(res.headers.get("retry-after"));

      // 4xx no se reintenta: la URL está mal o nos bloquearon, insistir no ayuda.
      if (res.status >= 400 && res.status < 500) throw new HttpError(res.status, url, retryAfter);

      if (!res.ok) {
        lastError = new HttpError(res.status, url, retryAfter);
        // 503 con Retry-After: si pide poco, se respeta; si pide mucho, no tiene
        // sentido esperarlo dentro de una búsqueda.
        if (res.status === 503 && retryAfter !== null) {
          if (retryAfter > MAX_INLINE_RETRY_AFTER_MS) throw lastError;
          waitMs = retryAfter;
        }
      } else {
        return res;
      }
    } catch (error) {
      if (error instanceof HttpError && (error.status < 500 || error === lastError)) throw error;
      lastError = error;
    }
    if (attempt < retries) await Bun.sleep(waitMs);
  }

  throw lastError;
}

function charsetFrom(contentType: string | null): string | null {
  const match = contentType?.match(/charset=([\w-]+)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

/** Retry-After viene en segundos o como fecha HTTP. Devuelve milisegundos. */
export function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public url: string,
    /** Cuánto pide esperar la tienda (header Retry-After), en ms. */
    public retryAfterMs: number | null = null,
  ) {
    super(`HTTP ${status} en ${url}`);
  }
}
