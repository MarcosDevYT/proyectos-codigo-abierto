import type {
  CompareResult,
  OfferDetail,
  PaymentRisk,
  PriceSnapshot,
  SearchDetail,
  SearchResult,
  SearchSummary,
  StoreHealth,
  StoreProfile,
} from "./types";

const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8080").replace(/\/+$/, "");
/**
 * Clave liviana para que la API no quede abierta a cualquiera. Ojo: todo lo
 * que va en el bundle del front es visible, así que esto frena el uso casual,
 * no a alguien decidido.
 */
const API_KEY = import.meta.env.VITE_API_KEY as string | undefined;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(API_KEY ? { "x-api-key": API_KEY } : {}),
        ...init.headers,
      },
    });
  } catch {
    // En Render free el servicio puede estar despertando (~30-60 s).
    throw new ApiError("No pudimos conectar con el servidor. Si recién se despierta, probá de nuevo en unos segundos.", 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.error ?? `Error ${res.status}`, res.status);
  return body as T;
}

export const api = {
  search: (q: string) => request<SearchResult>(`/search?q=${encodeURIComponent(q)}`),
  compare: (url: string) => request<CompareResult>("/compare", { method: "POST", body: JSON.stringify({ url }) }),
  /** Mismo resultado, sin registrarlo en el historial: para refrescar mientras la IA termina. */
  comparePoll: (url: string) => request<CompareResult>(`/compare?url=${encodeURIComponent(url)}&poll=1`),
  offerDetail: (url: string) => request<OfferDetail>(`/offers/detail?url=${encodeURIComponent(url)}`),
  offerHistory: (id: string) =>
    request<{ id: string; snapshots: PriceSnapshot[] }>(`/offers/history?id=${encodeURIComponent(id)}`),
  stores: () => request<{ stores: StoreProfile[]; paymentRisk: PaymentRisk[] }>("/stores"),
  storesHealth: () => request<{ stores: StoreHealth[]; windowMinutes: number }>("/stores/health"),
  history: (limit = 20) => request<{ searches: SearchSummary[] }>(`/history?limit=${limit}`),
  historyDetail: (id: number) => request<SearchDetail>(`/history/${id}`),
  refreshHistory: (id: number) => request<SearchResult | CompareResult>(`/history/${id}/refresh`, { method: "POST" }),
  deleteHistory: (id: number) => request<{ ok: true }>(`/history/${id}`, { method: "DELETE" }),
};

/** ¿Lo que pegó el usuario es un link de producto o un texto a buscar? */
export function isUrl(input: string): boolean {
  return /^https?:\/\//i.test(input.trim()) || /^(www\.)?[a-z0-9-]+\.com(\.ar)?\//i.test(input.trim());
}

export function normalizeUrl(input: string): string {
  const value = input.trim();
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}
