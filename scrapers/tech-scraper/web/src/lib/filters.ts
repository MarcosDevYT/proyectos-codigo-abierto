/**
 * Filtros de resultados (precio, marca, tiendas, stock, cuotas, orden).
 *
 * Se aplican del lado del cliente sobre lo que ya devolvió la API: son
 * instantáneos y no vuelven a consultar las tiendas. Los destacados se
 * recalculan con la misma lógica que el servidor, así nunca se destaca una
 * tienda que el usuario excluyó.
 */

import type { Highlights, RankedOffer, StoreId } from "./types";

export type SortKey = "price-asc" | "price-desc" | "relevance" | "trust";

export interface Filters {
  priceMin: number | null;
  priceMax: number | null;
  /** Fabricantes elegidos (vacío = todos). */
  brands: string[];
  /** Categorías elegidas (vacío = todas). */
  categories: string[];
  /** Tiendas que el usuario no quiere ver. Se recuerda entre visitas. */
  excludedStores: StoreId[];
  onlyInStock: boolean;
  hideUsed: boolean;
  hideBundles: boolean;
  onlyInterestFree: boolean;
  sort: SortKey;
}

export const SORT_LABELS: Record<SortKey, string> = {
  "price-asc": "Menor precio",
  "price-desc": "Mayor precio",
  relevance: "Más relevantes",
  trust: "Más confiables",
};

const EXCLUDED_KEY = "tech-scraper-excluded-stores";

export function defaultFilters(): Filters {
  return {
    priceMin: null,
    priceMax: null,
    brands: [],
    categories: [],
    excludedStores: loadExcludedStores(),
    onlyInStock: false,
    hideUsed: false,
    hideBundles: false,
    onlyInterestFree: false,
    sort: "price-asc",
  };
}

/** Cuántos filtros cambió el usuario (las tiendas excluidas cuentan aparte: son una preferencia). */
export function activeCount(f: Filters): number {
  return (
    (f.priceMin !== null ? 1 : 0) +
    (f.priceMax !== null ? 1 : 0) +
    (f.brands.length ? 1 : 0) +
    (f.categories.length ? 1 : 0) +
    (f.excludedStores.length ? 1 : 0) +
    (f.onlyInStock ? 1 : 0) +
    (f.hideUsed ? 1 : 0) +
    (f.hideBundles ? 1 : 0) +
    (f.onlyInterestFree ? 1 : 0)
  );
}

export function loadExcludedStores(): StoreId[] {
  try {
    const raw = localStorage.getItem(EXCLUDED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed.filter((x) => typeof x === "string") as StoreId[]) : [];
  } catch {
    return [];
  }
}

export function saveExcludedStores(stores: StoreId[]) {
  try {
    localStorage.setItem(EXCLUDED_KEY, JSON.stringify(stores));
  } catch {
    // Modo privado o storage bloqueado: el filtro funciona igual, sólo no se recuerda.
  }
}

/** Combos, kits, PCs armadas y notebooks (misma idea que el servidor). */
const BUNDLE = /\b(kit|combo|pc|notebook|computadora|equipo)\b|\+\s*(kit\s+)?(mother|motherboard|procesador|micro|placa|memoria|ram|ssd|disco|fuente|gabinete|monitor)/i;

export function isBundle(title: string): boolean {
  return BUNDLE.test(title.normalize("NFD").replace(/[̀-ͯ]/g, ""));
}

export function applyFilters<T extends RankedOffer>(offers: T[], f: Filters): T[] {
  const excluded = new Set(f.excludedStores);
  const brands = new Set(f.brands);
  const categories = new Set(f.categories);
  const result = offers.filter((o) => {
    const price = o.bestPrice;
    if (excluded.has(o.store)) return false;
    if (f.priceMin !== null && (price === null || price < f.priceMin)) return false;
    if (f.priceMax !== null && (price === null || price > f.priceMax)) return false;
    if (brands.size && !brands.has(o.manufacturer ?? "otras")) return false;
    if (categories.size && !categories.has(o.category ?? "otros")) return false;
    if (f.onlyInStock && o.inStock !== true) return false;
    if (f.hideUsed && o.used) return false;
    if (f.hideBundles && isBundle(o.title)) return false;
    if (f.onlyInterestFree && !(o.maxInterestFree && o.maxInterestFree > 1)) return false;
    return true;
  });
  return sortOffers(result, f.sort);
}

function sortOffers<T extends RankedOffer>(offers: T[], sort: SortKey): T[] {
  const price = (o: RankedOffer) => o.bestPrice ?? Number.POSITIVE_INFINITY;
  // Sin stock siempre al final: no sirve como opción de compra.
  const stock = (o: RankedOffer) => (o.inStock === false ? 1 : 0);
  const copy = [...offers];
  copy.sort((a, b) => {
    const byStock = stock(a) - stock(b);
    if (byStock) return byStock;
    switch (sort) {
      case "price-desc":
        return price(b) - price(a);
      case "relevance":
        return b.relevance - a.relevance || price(a) - price(b);
      case "trust":
        return b.trustScore - a.trustScore || price(a) - price(b);
      default:
        return price(a) - price(b);
    }
  });
  return copy;
}

/** Mismo criterio que el servidor (services/search.ts#pickHighlights). */
export function computeHighlights(offers: RankedOffer[]): Highlights {
  const available = offers.filter((o) => o.inStock !== false && !o.used && !o.priceSuspect && o.bestPrice !== null);
  if (!available.length) return { bestPrice: null, recommended: null };
  const bestPrice = available.reduce((best, o) => (o.bestPrice! < best.bestPrice! ? o : best));
  const adjusted = (o: RankedOffer) =>
    o.bestPrice! *
    (1 + (100 - o.trustScore) / 200) *
    ((o.maxInterestFree ?? 0) >= 3 ? 0.97 : 1) *
    (o.inStock === null ? 1.02 : 1);
  const recommended = available.reduce((best, o) => (adjusted(o) < adjusted(best) ? o : best));
  return { bestPrice, recommended };
}

export interface FacetOption<K extends string = string> {
  value: K;
  count: number;
}

/** Opciones de marca y tienda con su cantidad, a partir de TODOS los resultados. */
export function facets(offers: RankedOffer[]) {
  const brands = new Map<string, number>();
  const categories = new Map<string, number>();
  const stores = new Map<StoreId, number>();
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  for (const o of offers) {
    const brand = o.manufacturer ?? "otras";
    brands.set(brand, (brands.get(brand) ?? 0) + 1);
    const category = o.category ?? "otros";
    categories.set(category, (categories.get(category) ?? 0) + 1);
    stores.set(o.store, (stores.get(o.store) ?? 0) + 1);
    if (o.bestPrice !== null) {
      min = Math.min(min, o.bestPrice);
      max = Math.max(max, o.bestPrice);
    }
  }
  const sorted = <K extends string>(m: Map<K, number>): FacetOption<K>[] =>
    [...m].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  return {
    brands: sorted(brands),
    categories: sorted(categories),
    stores: sorted(stores),
    priceRange: Number.isFinite(min) ? { min: Math.floor(min), max: Math.ceil(max) } : null,
  };
}

export function brandLabel(brand: string): string {
  if (brand === "otras") return "Otras";
  const special: Record<string, string> = { msi: "MSI", amd: "AMD", hp: "HP", lg: "LG", aoc: "AOC", pny: "PNY", xfx: "XFX", wd: "WD", nzxt: "NZXT", evga: "EVGA", adata: "ADATA" };
  return special[brand] ?? brand.charAt(0).toUpperCase() + brand.slice(1);
}

export const CATEGORY_LABELS: Record<string, string> = {
  "placa-de-video": "Placas de video",
  procesador: "Procesadores",
  monitor: "Monitores",
  "memoria-ram": "Memorias RAM",
  almacenamiento: "Almacenamiento",
  motherboard: "Motherboards",
  fuente: "Fuentes",
  gabinete: "Gabinetes",
  refrigeracion: "Refrigeración",
  perifericos: "Periféricos",
  notebook: "Notebooks",
  "pc-armada": "PCs armadas",
  otros: "Otros",
};
