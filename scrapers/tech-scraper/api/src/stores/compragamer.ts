/**
 * Compragamer.
 *
 * La web es una SPA en Angular, pero el catálogo completo sale de un JSON
 * público (static.compragamer.com/productos, ~1.600 productos, ~280 KB
 * comprimido) y la búsqueda se hace del lado del cliente. Hacemos lo mismo:
 * bajamos el catálogo una vez cada 15 minutos y filtramos en memoria.
 *
 * Precios: `precioEspecial` es transferencia/depósito; `precioLista` es
 * tarjeta, Mercado Pago y MODO (según `forma_pagos.es_precio_lista`). Los
 * recargos por cuotas están en `forma_pagos_recargo_v2`, como coeficientes
 * sobre el precio de lista.
 */

import { TtlCache } from "../core/cache";
import { fetchJson } from "../core/http";
import { discountPct, isUsed, relevance } from "../core/text";
import { StoreError, type InstallmentPlan, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const STATIC = "https://static.compragamer.com";
const SITE = "https://compragamer.com";
const IMG = "https://imagenes.compragamer.com/productos";

interface CgProduct {
  id_producto: number;
  nombre: string;
  id_marca: number;
  precioEspecial: number | null;
  precioLista: number | null;
  precioEspecialAnterior: number | null;
  precioListaAnterior: number | null;
  imagenes: { nombre: string; orden: number }[];
  vendible: number;
  stock: number;
  garantia: number | null;
  codigo_principal: string[] | null;
  sale: boolean;
  es_outlet: boolean;
}

interface CgBrand {
  id: number;
  nombre: string;
}

interface CgPlan {
  id_forma_pago: number;
  cuotas: number;
  desde: string | null;
  hasta: string | null;
  coeficiente: number;
  id_banco: number | null;
}

interface Catalog {
  products: CgProduct[];
  brands: Map<number, string>;
  plans: Record<string, CgPlan[]>;
}

/** Medios que cobran precio de lista, con el nombre que mostramos. */
const LIST_PRICE_METHODS: Record<string, string> = {
  "21": "Tarjeta de crédito",
  "2": "Mercado Pago",
  "30": "MODO",
};

const catalogCache = new TtlCache<Catalog>(15 * 60 * 1000, 1);

async function loadCatalog(): Promise<Catalog> {
  return catalogCache.getOrLoad("catalog", async () => {
    const headers = { Origin: SITE, Referer: `${SITE}/` };
    const [products, brands, plans] = await Promise.all([
      fetchJson<CgProduct[]>(`${STATIC}/productos`, { headers, timeoutMs: 25_000 }),
      fetchJson<CgBrand[]>(`${STATIC}/marcas`, { headers }),
      fetchJson<Record<string, CgPlan[]>>(`${STATIC}/forma_pagos_recargo_v2`, { headers }),
    ]);
    return {
      products,
      brands: new Map(brands.map((b) => [b.id, b.nombre])),
      plans,
    };
  });
}

function productUrl(p: CgProduct): string {
  const slug = p.nombre.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return `${SITE}/producto/${slug}_${p.id_producto}`;
}

function imageUrl(p: CgProduct): string | null {
  const first = [...(p.imagenes ?? [])].sort((a, b) => a.orden - b.orden)[0];
  return first ? `${IMG}/compragamer_Imganen_general_${first.nombre}-grn.jpg` : null;
}

/**
 * Planes vigentes que aplican a cualquier tarjeta (sin banco específico).
 * Los planes por banco existen, pero mostrarlos como generales sería
 * prometer cuotas sin interés que la mayoría no tiene.
 */
function genericPlans(catalog: Catalog, listPrice: number): InstallmentPlan[] {
  const now = Date.now();
  const result: InstallmentPlan[] = [];

  for (const [formaId, method] of Object.entries(LIST_PRICE_METHODS)) {
    const best = new Map<number, number>();
    for (const plan of catalog.plans[formaId] ?? []) {
      if (plan.id_banco !== null) continue;
      if (plan.desde && Date.parse(plan.desde) > now) continue;
      if (plan.hasta && Date.parse(plan.hasta) < now) continue;
      const current = best.get(plan.cuotas);
      if (current === undefined || plan.coeficiente < current) best.set(plan.cuotas, plan.coeficiente);
    }
    for (const [count, coef] of [...best].sort((a, b) => a[0] - b[0])) {
      const total = Math.round(listPrice * coef);
      result.push({
        count,
        total,
        perInstallment: Math.round(total / count),
        interestFree: coef <= 1,
        method,
      });
    }
  }
  return result;
}

function maxInterestFree(plans: InstallmentPlan[]): number | null {
  const counts = plans.filter((p) => p.interestFree && p.count > 1).map((p) => p.count);
  return counts.length ? Math.max(...counts) : null;
}

function toOffer(p: CgProduct, catalog: Catalog): Offer {
  const cash = p.precioEspecial || null;
  const list = p.precioLista || null;
  const previous = p.precioEspecialAnterior || null;
  const pct = discountPct(cash, previous);
  const plans = list ? genericPlans(catalog, list) : [];
  const sku = p.codigo_principal?.[0]?.replace(/^SKU:\s*/i, "") ?? null;

  return {
    id: `compragamer:${p.id_producto}`,
    store: "compragamer",
    storeProductId: String(p.id_producto),
    title: p.nombre,
    brand: catalog.brands.get(p.id_marca) ?? null,
    url: productUrl(p),
    image: imageUrl(p),
    price: { cash, list, previous, currency: "ARS" },
    discountPct: pct,
    onSale: pct !== null || p.sale,
    inStock: p.vendible === 1 && p.stock > 0,
    used: p.es_outlet || isUsed(p.nombre),
    maxInterestFree: maxInterestFree(plans),
    warrantyMonths: p.garantia ?? null,
    partNumber: sku,
  };
}

export const compragamer: StoreAdapter = {
  id: "compragamer",
  name: "Compra Gamer",
  domains: ["compragamer.com"],

  async search(query) {
    try {
      const catalog = await loadCatalog();
      return catalog.products
        .filter((p) => relevance(query, p.nombre) > 0)
        .map((p) => toOffer(p, catalog));
    } catch (error) {
      throw new StoreError("compragamer", "no se pudo leer el catálogo", error);
    }
  },

  async detail(url) {
    const id = Number(new URL(url).pathname.match(/_(\d+)\/?$/)?.[1]);
    if (!id) throw new StoreError("compragamer", `no encontré el id de producto en ${url}`);

    const catalog = await loadCatalog();
    const product = catalog.products.find((p) => p.id_producto === id);
    if (!product) throw new StoreError("compragamer", `el producto ${id} no está en el catálogo`);

    const offer = toOffer(product, catalog);
    return {
      ...offer,
      installments: offer.price.list ? genericPlans(catalog, offer.price.list) : [],
      shipping: {
        nationwide: true,
        pickup: null,
        carriers: [],
        notes: ["El costo de envío se calcula en el checkout según el código postal."],
      },
      description: null,
      notes: product.es_outlet ? ["Producto outlet: revisá condición y garantía antes de comprar."] : [],
    } satisfies OfferDetail;
  },
};
