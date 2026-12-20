/**
 * Comparación a partir del link de un producto.
 *
 * 1. Detecta la tienda por el dominio y lee la ficha.
 * 2. Saca las specs del título y arma una búsqueda amplia (sólo el chip).
 * 3. Busca en todas las tiendas.
 * 4. Clasifica cada resultado: mismo producto, variante u otro.
 * 5. Los casos que las reglas no resuelven van a la IA en una sola llamada.
 * 6. Destaca el mejor precio y el recomendado entre los "mismo producto".
 */

import { TtlCache } from "../core/cache";
import type { OfferDetail } from "../core/types";
import { adapterForUrl, adapters } from "../stores";
import { paymentRisk, storeProfiles, type StoreProfile } from "../stores/profiles";
import { aiEnabled, resolveAmbiguous, type AiOutcome, type AiVerdict } from "./ai";
import { classify, type Verdict } from "./matcher";
import { pickHighlights, searchAll, type RankedOffer, type SearchResult } from "./search";
import { guarded, StorePausedError } from "./store-guard";
import { extractSpecs, searchQueryFor, type Specs } from "./specs";
import { productCategory, sanitizeOffer } from "../core/normalize";

export interface Match extends RankedOffer {
  verdict: Exclude<Verdict, "ambiguous">;
  reason: string;
  decidedBy: "rules" | "ai" | "fallback";
}

export interface CompareResult {
  source: OfferDetail & { trustScore: number; bestPrice: number | null; trust: StoreProfile };
  specs: Specs;
  query: string;
  /** El mismo producto en otras publicaciones (incluye otras tiendas). */
  same: Match[];
  /** Mismo chip/modelo base, otra versión o fabricante. */
  variants: Match[];
  highlights: SearchResult["highlights"] & {
    /** Cuánto se ahorra contra el link original, si hay algo más barato. */
    savings: { amount: number; pct: number } | null;
    /** Variante nueva con stock más barata: la alternativa cuando no hay "mismo producto" más barato. */
    cheapestVariant: Match | null;
  };
  stores: SearchResult["stores"];
  ai: {
    enabled: boolean;
    used: boolean;
    model: string;
    ms: number;
    decided: number;
    /** La IA sigue trabajando en segundo plano: volver a pedir en unos segundos. */
    pending: boolean;
    /** Casos dudosos que se le mandaron (o se le van a mandar). */
    ambiguous: number;
    error?: string;
  };
  paymentRisk: typeof paymentRisk;
  tookMs: number;
}

export class CompareError extends Error {
  constructor(
    message: string,
    public status: 400 | 422 | 502 | 503,
  ) {
    super(message);
  }
}

const compareCache = new TtlCache<CompareResult>(10 * 60 * 1000, 200);

/**
 * Cuánto esperamos a la IA antes de responder. Si no terminó, respondemos con
 * el criterio por reglas (ambiguo = variante) y la IA sigue en segundo plano:
 * cuando termina, reemplaza el resultado en la caché y el front lo levanta
 * con `ai.pending`. Así la comparación no queda colgada de lo que tarde NVIDIA.
 */
const INLINE_AI_WAIT_MS = 2_500;

/**
 * URL canónica de un producto: sin hash ni query (las tiendas agregan cosas
 * como `?criterio=` o `?keywords=` que no cambian el producto). Es la clave
 * de la caché y del historial.
 */
export function canonicalUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    throw new CompareError("El link no es una URL válida", 400);
  }
  if (!/^https?:$/.test(parsed.protocol)) throw new CompareError("El link tiene que ser http o https", 400);
  parsed.hash = "";
  parsed.search = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  return parsed.toString();
}

export async function compareByUrl(url: string): Promise<CompareResult> {
  const key = canonicalUrl(url);

  const result = await compareCache.getOrLoad(key, () => runCompare(key));
  // Un resultado sin IA (falló o tardó) es más pobre: no lo guardamos, así
  // el próximo pedido lo vuelve a intentar.
  if (result.ai.error) compareCache.delete(key);
  return result;
}

async function runCompare(url: string): Promise<CompareResult> {
  const started = Date.now();

  const adapter = adapterForUrl(url);
  if (!adapter) {
    throw new CompareError(`Tienda no soportada. Probá con: ${adapters.map((a) => a.domains[0]).join(", ")}`, 422);
  }

  let detail: OfferDetail;
  try {
    // Mismas reglas de consistencia que en la búsqueda (precio anterior, contado > lista, categoría).
    detail = sanitizeOffer(await guarded(adapter.id, () => adapter.detail(url)));
  } catch (error) {
    if (error instanceof StorePausedError) throw new CompareError(`${adapter.name}: ${error.message}`, 503);
    throw new CompareError(`No se pudo leer el producto: ${error instanceof Error ? error.message : error}`, 502);
  }

  const trust = storeProfiles[adapter.id];
  const source = { ...detail, trustScore: trust.trustScore, bestPrice: detail.price.cash ?? detail.price.list, trust };
  const specs = extractSpecs(detail.title);
  const query = searchQueryFor(specs, detail.title);

  // Relevancia más baja que en /search: el matcher es el filtro fino acá.
  const search = await searchAll(query, { minRelevance: 0.5 });

  const sourceSide = { specs, partNumber: detail.partNumber };
  const classified = search.offers
    .filter((o) => o.id !== detail.id)
    .map((offer) => ({ offer, ...classify(sourceSide, { specs: extractSpecs(offer.title), partNumber: offer.partNumber }) }));

  // Los ambiguos van todos juntos a la IA, que corre en paralelo a todo lo demás.
  const ambiguous = classified.filter((c) => c.verdict === "ambiguous");
  const aiPromise = resolveAmbiguous(
    detail.title,
    ambiguous.map((c) => ({ id: c.offer.id, title: c.offer.title })),
  );

  const build = (ai: AiOutcome | null): CompareResult =>
    assemble({ detail, source, specs, query, classified, search, ai, ambiguous: ambiguous.length, started });

  const quick = await Promise.race([aiPromise, Bun.sleep(INLINE_AI_WAIT_MS).then(() => null)]);
  if (quick) return build(quick);

  // La IA sigue: respondemos ya y actualizamos la caché cuando termine.
  aiPromise.then((outcome) => {
    // Siempre guardamos el resultado final (con o sin error): así el front
    // ve `pending: false` y deja de preguntar. Si hubo error, compareByUrl lo
    // saca de la caché después de entregarlo, y la próxima comparación
    // completa vuelve a intentar con la IA. Borrarlo acá haría que cada poll
    // recalculara todo y volviera a llamar a la IA.
    compareCache.set(url, build(outcome));
    console.info(
      outcome.error
        ? `[compare] IA falló en segundo plano para ${url}: ${outcome.error}`
        : `[compare] IA terminó en segundo plano (${outcome.verdicts.size} casos) para ${url}`,
    );
  });
  return build(null);
}

type Classified = { offer: RankedOffer; verdict: Verdict; reason: string };

function assemble(ctx: {
  detail: OfferDetail;
  source: CompareResult["source"];
  specs: Specs;
  query: string;
  classified: Classified[];
  search: SearchResult;
  /** null = la IA todavía no terminó. */
  ai: AiOutcome | null;
  ambiguous: number;
  started: number;
}): CompareResult {
  const { detail, source, ai } = ctx;
  const verdicts = ai?.verdicts ?? new Map<string, AiVerdict>();

  const matches: Match[] = [];
  for (const c of ctx.classified) {
    if (c.verdict !== "ambiguous") {
      if (c.verdict !== "different") matches.push({ ...c.offer, verdict: c.verdict, reason: c.reason, decidedBy: "rules" });
      continue;
    }
    const aiVerdict = verdicts.get(c.offer.id);
    if (aiVerdict) {
      if (aiVerdict !== "different") {
        matches.push({ ...c.offer, verdict: aiVerdict, reason: `${c.reason} → IA: ${aiVerdict === "same" ? "mismo producto" : "variante"}`, decidedBy: "ai" });
      }
    } else {
      // Sin IA no prometemos "mismo producto".
      matches.push({ ...c.offer, verdict: "variant", reason: c.reason, decidedBy: "fallback" });
    }
  }

  const same = matches.filter((m) => m.verdict === "same");
  const variants = matches.filter((m) => m.verdict === "variant");

  // El original también compite: si es lo más barato, se destaca él.
  // El link que pegó el usuario nunca es "sospechoso": es justamente lo que quiere comparar.
  const sourceRanked: RankedOffer = {
    ...stripDetail(detail),
    relevance: 1,
    trustScore: source.trustScore,
    bestPrice: source.bestPrice,
    priceSuspect: false,
    manufacturer: ctx.specs.manufacturer,
    category: productCategory(detail.title),
    dataIssues: [],
  };
  const highlights = pickHighlights([sourceRanked, ...same]);
  const best = highlights.bestPrice;
  const savings =
    best && best.id !== detail.id && best.bestPrice && source.bestPrice && best.bestPrice < source.bestPrice
      ? {
          amount: Math.round(source.bestPrice - best.bestPrice),
          pct: Math.round((1 - best.bestPrice / source.bestPrice) * 100),
        }
      : null;

  return {
    source,
    specs: ctx.specs,
    query: ctx.query,
    same,
    variants,
    highlights: { ...highlights, savings, cheapestVariant: cheapest(variants) },
    stores: ctx.search.stores,
    ai: {
      enabled: aiEnabled(),
      used: ai?.used ?? ctx.ambiguous > 0,
      model: ai?.model ?? "",
      ms: ai?.ms ?? 0,
      decided: verdicts.size,
      pending: ai === null && aiEnabled() && ctx.ambiguous > 0,
      ambiguous: ctx.ambiguous,
      ...(ai?.error ? { error: ai.error } : {}),
    },
    paymentRisk,
    tookMs: Date.now() - ctx.started,
  };
}

function cheapest(matches: Match[]): Match | null {
  const pool = matches.filter((m) => m.inStock !== false && !m.used && m.bestPrice !== null);
  return pool.reduce<Match | null>((best, m) => (!best || m.bestPrice! < best.bestPrice! ? m : best), null);
}

/** El RankedOffer del original no necesita cuotas, envío ni descripción. */
function stripDetail(detail: OfferDetail) {
  const { installments, shipping, description, notes, ...offer } = detail;
  return offer;
}
