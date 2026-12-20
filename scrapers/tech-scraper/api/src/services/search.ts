/**
 * Búsqueda en todas las tiendas, ranking y destacados.
 *
 * Cada tienda corre en paralelo con su propio timeout: si una tarda o se cae,
 * el resto responde igual y el estado de cada una viaja en `stores`.
 */

import { TtlCache } from "../core/cache";
import { normalize, relevance } from "../core/text";
import type { Offer, StoreAdapter, StoreId } from "../core/types";
import { adapters } from "../stores";
import { storeProfiles } from "../stores/profiles";
import { extractSpecs } from "./specs";
import { hasBlockingIssue, sanitizeOffer, type DataIssue, type ProductCategory } from "../core/normalize";
import { guarded, StorePausedError, type PauseInfo } from "./store-guard";

const STORE_TIMEOUT_MS = 20_000;
const searchCache = new TtlCache<Offer[]>(10 * 60 * 1000);

export interface RankedOffer extends Offer {
  relevance: number;
  trustScore: number;
  /** Precio que usamos para comparar: contado si hay, si no lista. */
  bestPrice: number | null;
  /**
   * Precio absurdamente bajo frente al resto de los resultados (ej. una placa
   * a $200 por un error de carga de la tienda). Se lista, pero no se destaca.
   */
  priceSuspect: boolean;
  /** Fabricante detectado en el título ("asus", "msi"...), para filtrar por marca. */
  manufacturer: string | null;
  /** Categoría del producto (placa-de-video, procesador, monitor...). */
  category: ProductCategory;
  /** Inconsistencias detectadas en los datos de la tienda (ver core/normalize.ts). */
  dataIssues: DataIssue[];
}

/** Por debajo de esta fracción de la mediana, el precio es sospechoso. */
const SUSPECT_RATIO = 0.4;
/** Con menos resultados la mediana no dice nada. */
const SUSPECT_MIN_SAMPLE = 4;

function flagSuspicious<T extends Omit<RankedOffer, "priceSuspect">>(offers: T[]): (T & { priceSuspect: boolean })[] {
  const prices = offers
    .filter((o) => !o.used && o.bestPrice !== null)
    .map((o) => o.bestPrice!)
    .sort((a, b) => a - b);
  const median = prices.length >= SUSPECT_MIN_SAMPLE ? prices[Math.floor(prices.length / 2)]! : null;
  return offers.map((o) => ({
    ...o,
    // Sospechoso si es absurdamente barato frente al resto, o si la tienda
    // publicó datos inconsistentes (contado más caro que lista).
    priceSuspect:
      hasBlockingIssue(o.dataIssues) ||
      (median !== null && o.bestPrice !== null && o.bestPrice < median * SUSPECT_RATIO),
  }));
}

export interface StoreStatus {
  store: StoreId;
  ok: boolean;
  count: number;
  ms: number;
  error?: string;
  /** La tienda está en pausa automática por un 403/429 reciente. */
  paused?: PauseInfo;
}

export interface SearchResult {
  query: string;
  total: number;
  offers: RankedOffer[];
  highlights: {
    /** Contado más barato entre los nuevos con stock. */
    bestPrice: RankedOffer | null;
    /** Mejor equilibrio entre precio, confianza de la tienda y cuotas sin interés. */
    recommended: RankedOffer | null;
  };
  stores: StoreStatus[];
  tookMs: number;
}

export interface SearchOptions {
  stores?: StoreId[];
  /** Relevancia mínima (0-1). Default 0.6. */
  minRelevance?: number;
}

export async function searchAll(query: string, opts: SearchOptions = {}): Promise<SearchResult> {
  const started = Date.now();
  const minRelevance = opts.minRelevance ?? 0.6;
  const selected = opts.stores?.length ? adapters.filter((a) => opts.stores!.includes(a.id)) : adapters;

  const results = await Promise.all(selected.map((adapter) => runStore(adapter, query)));

  const ranked = results
    .flatMap((r) => r.offers)
    .map(sanitizeOffer)
    .map((o) => ({
      ...o,
      relevance: Math.round(relevance(query, o.title) * 100) / 100,
      trustScore: storeProfiles[o.store]?.trustScore ?? 50,
      bestPrice: o.price.cash ?? o.price.list,
      manufacturer: extractSpecs(o.title).manufacturer ?? (o.brand ? o.brand.trim().toLowerCase() : null),
    }))
    .filter((o) => o.relevance >= minRelevance && o.bestPrice !== null);
  const offers: RankedOffer[] = flagSuspicious(ranked).sort(compareOffers);

  return {
    query,
    total: offers.length,
    offers,
    highlights: pickHighlights(offers),
    stores: results.map((r) => r.status),
    tookMs: Date.now() - started,
  };
}

async function runStore(adapter: StoreAdapter, query: string) {
  const started = Date.now();
  const key = `${adapter.id}:${normalize(query)}`;
  try {
    // La caché va por fuera de la guardia: si la tienda está pausada, lo que
    // ya teníamos guardado se sigue sirviendo sin tocarla.
    const offers = await withTimeout(
      searchCache.getOrLoad(key, () => guarded(adapter.id, () => adapter.search(query))),
      STORE_TIMEOUT_MS,
      `${adapter.name} no respondió en ${STORE_TIMEOUT_MS / 1000}s`,
    );
    return {
      offers,
      status: { store: adapter.id, ok: true, count: offers.length, ms: Date.now() - started } satisfies StoreStatus,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const paused = error instanceof StorePausedError ? error.pause : undefined;
    if (!paused) console.warn(`[search] ${adapter.id}: ${message}`, error instanceof Error ? error.cause ?? "" : "");
    return {
      offers: [] as Offer[],
      status: {
        store: adapter.id,
        ok: false,
        count: 0,
        ms: Date.now() - started,
        error: message,
        ...(paused ? { paused } : {}),
      } satisfies StoreStatus,
    };
  }
}

/** Con stock primero (sin dato de stock en el medio), después por precio. */
function compareOffers(a: RankedOffer, b: RankedOffer): number {
  const stockRank = (o: RankedOffer) => (o.inStock === true ? 0 : o.inStock === null ? 1 : 2);
  return stockRank(a) - stockRank(b) || (a.bestPrice ?? Infinity) - (b.bestPrice ?? Infinity);
}

export function pickHighlights(offers: RankedOffer[]): SearchResult["highlights"] {
  // Usados/outlet y precios sospechosos se listan, pero no se destacan.
  const available = offers.filter((o) => o.inStock !== false && !o.used && !o.priceSuspect);
  if (available.length === 0) return { bestPrice: null, recommended: null };

  const bestPrice = available.reduce((best, o) => ((o.bestPrice ?? Infinity) < (best.bestPrice ?? Infinity) ? o : best));

  // Precio "ajustado por riesgo": una tienda con 60 puntos de confianza
  // penaliza un 20% frente a una de 100. Las cuotas sin interés restan un 3%
  // porque financiarse sin recargo vale algo con la inflación argentina.
  const adjusted = (o: RankedOffer) => {
    const trustPenalty = 1 + (100 - o.trustScore) / 200;
    const installmentBonus = (o.maxInterestFree ?? 0) >= 3 ? 0.97 : 1;
    const stockPenalty = o.inStock === null ? 1.02 : 1;
    return (o.bestPrice ?? Infinity) * trustPenalty * installmentBonus * stockPenalty;
  };
  const recommended = available.reduce((best, o) => (adjusted(o) < adjusted(best) ? o : best));

  return { bestPrice, recommended };
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
