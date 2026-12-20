/**
 * Búsquedas y comparaciones que quedan en el historial.
 *
 * Envuelve searchAll/compareByUrl: guarda la ejecución, los precios y le
 * agrega a cada oferta `priceChange` (si cambió desde la última vez que la
 * vimos) y a la respuesta `historyId`. Si la base falla, la respuesta sale
 * igual: el historial nunca rompe una búsqueda.
 */

import { normalize } from "../core/text";
import type { Offer } from "../core/types";
import { canonicalUrl, compareByUrl, type CompareResult } from "./compare";
import { recordRun, type PriceChange, type RunTrigger } from "./history";
import { searchAll, type SearchOptions, type SearchResult } from "./search";

type WithChange<T> = T & { priceChange: PriceChange | null };

export type TrackedSearch = Omit<SearchResult, "offers"> & {
  offers: WithChange<SearchResult["offers"][number]>[];
  historyId: number | null;
};

export type TrackedCompare = Omit<CompareResult, "same" | "variants" | "source"> & {
  source: WithChange<CompareResult["source"]>;
  same: WithChange<CompareResult["same"][number]>[];
  variants: WithChange<CompareResult["variants"][number]>[];
  historyId: number | null;
};

async function safeRecord(fn: () => ReturnType<typeof recordRun>) {
  try {
    return await fn();
  } catch (error) {
    console.error("[history] no se pudo guardar la ejecución:", error);
    return { searchId: null, priceChanges: new Map<string, PriceChange>() };
  }
}

const attach = <T extends Offer>(offer: T, changes: Map<string, PriceChange>): WithChange<T> => ({
  ...offer,
  priceChange: changes.get(offer.id) ?? null,
});

export async function trackedSearch(query: string, opts: SearchOptions, trigger: RunTrigger): Promise<TrackedSearch> {
  const result = await searchAll(query, opts);
  // Una búsqueda filtrada por tienda es una vista parcial: no la guardamos
  // para que el historial y el cron trabajen siempre con todas las tiendas.
  if (opts.stores?.length) {
    return { ...result, offers: result.offers.map((o) => ({ ...o, priceChange: null })), historyId: null };
  }

  const best = result.highlights.bestPrice;
  const { searchId, priceChanges } = await safeRecord(() =>
    recordRun({
      kind: "search",
      input: query,
      normalized: normalize(query),
      title: null,
      trigger,
      offers: result.offers,
      best: best ? { price: best.bestPrice, offerId: best.id, store: best.store } : null,
      resultCount: result.total,
    }),
  );

  return { ...result, offers: result.offers.map((o) => attach(o, priceChanges)), historyId: searchId };
}

export async function trackedCompare(url: string, trigger: RunTrigger): Promise<TrackedCompare> {
  const canonical = canonicalUrl(url);
  const result = await compareByUrl(canonical);
  const best = result.highlights.bestPrice;

  const { searchId, priceChanges } = await safeRecord(() =>
    recordRun({
      kind: "compare",
      input: canonical,
      normalized: canonical,
      title: result.source.title,
      trigger,
      offers: [result.source, ...result.same, ...result.variants],
      best: best ? { price: best.bestPrice, offerId: best.id, store: best.store } : null,
      resultCount: result.same.length,
    }),
  );

  return {
    ...result,
    source: attach(result.source, priceChanges),
    same: result.same.map((m) => attach(m, priceChanges)),
    variants: result.variants.map((m) => attach(m, priceChanges)),
    historyId: searchId,
  };
}
