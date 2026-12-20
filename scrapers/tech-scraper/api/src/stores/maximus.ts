/**
 * Maximus Gaming.
 *
 * El sitio arma todo en el navegador a partir de un PageMethod de ASP.NET:
 * POST /wfmWebSite2.aspx/wsNRW_Script { guidWS_Id, strScriptLabel, JSonParameters }.
 * Pide la cookie de sesión que da cualquier página del sitio (sin ella
 * responde "-2, Módulo ... NO ADQUIRIDO"), así que hacemos lo mismo que un
 * navegador: un GET a la home y después las llamadas con esa cookie.
 *
 * OJO con los precios del listado (GetItemList4Search): están desactualizados
 * o directamente mal (placas a $200 o $1.800, otras 20-40% más baratas que en
 * su ficha). La ficha (GetItemDetail_V6) sí es consistente con lo que se paga.
 * Por eso el listado sólo sirve para encontrar productos y el precio sale
 * siempre de la ficha.
 */

import { TtlCache } from "../core/cache";
import { HttpError, parseRetryAfter } from "../core/http";
import { setHostLimits, withHostSlot } from "../core/limiter";
import { cleanText, isUsed, relevance } from "../core/text";
import { StoreError, type InstallmentPlan, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://www.maximus.com.ar/";
const ENDPOINT = `${SITE}wfmWebSite2.aspx/wsNRW_Script`;
const WS_ID = "a632009a-7686-4fcb-a0b4-24b18caf5234";
const PRICE_LIST_ID = 17;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

/** Páginas del listado a leer y fichas a pedir por búsqueda. */
const MAX_PAGES = 2;
const MAX_DETAILS = 20;
const DETAIL_CONCURRENCY = 4;
// Cada búsqueda pide hasta 20 fichas: un máximo de 3 en vuelo y 200 ms entre
// pedidos alcanza (las fichas tardan ~150 ms) y no castiga a la tienda.
setHostLimits("maximus.com.ar", { maxConcurrent: 3, minGapMs: 200 });

interface ListItem {
  item_id: number;
  item_desc: string;
}

interface ListResponse {
  page: number;
  pagesTotal: number;
  items: ListItem[];
}

interface DetailData {
  item_id: number;
  item_code4web: string;
  item_desc: string;
  item_desc4link: string;
  brand_desc: string | null;
  price_1_original: number;
  strikeThroughPriceCombo_original: number | null;
  itst_LastAvailableInRelalculation: number | null;
  cantLocal: number | null;
  item_guarantee: number | null;
  item_outlet: boolean;
  item_annotation2: string | null;
  quota_mercadopago: { ccp_desc: string; price_quota: string; price_final: string }[] | null;
  campaign: { camp_desc?: string; camp_pricePercentMinus?: number } | null;
  bestPriceData: { disc_price: number; disc_percentage1: number } | null;
}

// ── Sesión ──────────────────────────────────────────────────

const sessionCache = new TtlCache<string>(20 * 60 * 1000, 1);

function session(): Promise<string> {
  return sessionCache.getOrLoad("cookie", async () => {
    const res = await withHostSlot(SITE, () =>
      fetch(SITE, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(15_000) }),
    );
    if (!res.ok) throw new HttpError(res.status, SITE, parseRetryAfter(res.headers.get("retry-after")));
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    if (!cookie) throw new StoreError("maximus", "el sitio no devolvió cookie de sesión");
    return cookie;
  });
}

async function callScript<T>(label: string, params: object, retried = false): Promise<T> {
  const cookie = await session();
  // Mismo límite de concurrencia por dominio que el resto de los pedidos.
  const res = await withHostSlot(ENDPOINT, () => fetch(ENDPOINT, {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      Referer: SITE,
      Cookie: cookie,
    },
    body: JSON.stringify({ guidWS_Id: WS_ID, strScriptLabel: label, JSonParameters: JSON.stringify(params) }),
  }));
  // HttpError lleva el status: lo usa la pausa automática ante 403/429.
  if (!res.ok) throw new HttpError(res.status, `${ENDPOINT} (${label})`, parseRetryAfter(res.headers.get("retry-after")));

  const body = (await res.json()) as { d?: string };
  const raw = body.d ?? "";
  // "-2, Módulo ... NO ADQUIRIDO" = sesión vencida: una más con cookie nueva.
  if (raw.startsWith("-")) {
    if (retried) throw new StoreError("maximus", `respuesta inválida: ${raw.slice(0, 80)}`);
    sessionCache.clear();
    return callScript<T>(label, params, true);
  }
  return (JSON.parse(raw) as { data: T }).data;
}

// ── Fichas ──────────────────────────────────────────────────

const detailCache = new TtlCache<DetailData>(30 * 60 * 1000, 2000);

function fetchDetail(itemId: number): Promise<DetailData> {
  return detailCache.getOrLoad(String(itemId), () =>
    callScript<DetailData>("web.MAX.GetItemDetail_V6", {
      prli_id: PRICE_LIST_ID,
      comp_id: 1,
      item_id: itemId,
      ws_id: WS_ID,
      cust_id: -1,
    }),
  );
}

/** Corre `fn` sobre `items` de a `limit` en paralelo, sin fallar todo por uno. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const results: (R | null)[] = new Array(items.length).fill(null);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = await fn(items[index]!);
      } catch (error) {
        console.warn(`[maximus] ficha falló: ${error instanceof Error ? error.message : error}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** "1.144.572,00" → 1144572 */
const parseAr = (value: string) => Number(value.replace(/\./g, "").replace(",", "."));

function productUrl(d: DetailData): string {
  return `${SITE}Producto/${d.item_desc4link}/ITEM=${d.item_id}/maximus.aspx?PN=${encodeURIComponent(d.item_code4web)}`;
}

function installments(d: DetailData): InstallmentPlan[] {
  return (d.quota_mercadopago ?? [])
    .map((q): InstallmentPlan | null => {
      const count = Number(q.ccp_desc.match(/^(\d+)/)?.[1]);
      const total = Math.round(parseAr(q.price_final));
      if (!count || !total) return null;
      return {
        count,
        total,
        perInstallment: Math.round(parseAr(q.price_quota)),
        interestFree: count === 1 || /sin inter[eé]s/i.test(q.ccp_desc) || total <= d.price_1_original,
        method: "Mercado Pago",
      };
    })
    .filter((p): p is InstallmentPlan => p !== null);
}

function toOffer(d: DetailData): Offer {
  const list = Math.round(d.price_1_original) || null;
  const cash = d.bestPriceData?.disc_price ? Math.round(d.bestPriceData.disc_price) : null;
  // Campañas ("Maximus Sale -5%"): el sitio muestra el ahorro contra el precio sin campaña.
  const campaignPct = d.campaign?.camp_pricePercentMinus ?? 0;
  const strike = d.strikeThroughPriceCombo_original ?? 0;
  const previousList = strike > (list ?? 0) ? strike : campaignPct > 0 && list ? Math.round(list / (1 - campaignPct / 100)) : null;
  const plans = installments(d);
  const free = plans.filter((p) => p.interestFree && p.count > 1).map((p) => p.count);
  const online = d.itst_LastAvailableInRelalculation ?? 0;
  const local = d.cantLocal ?? 0;

  return {
    id: `maximus:${d.item_id}`,
    store: "maximus",
    storeProductId: String(d.item_id),
    title: d.item_desc,
    brand: d.brand_desc ?? null,
    url: productUrl(d),
    image: `${SITE}Temp/App_WebSite/App_PictureFiles/Items/${encodeURIComponent(d.item_code4web)}_600.jpg`,
    // El precio anterior se compara contra el contado, igual que en las otras tiendas.
    price: {
      cash,
      list,
      previous: previousList && cash && list ? Math.round(previousList * (cash / list)) : null,
      currency: "ARS",
    },
    discountPct: campaignPct > 0 ? Math.round(campaignPct) : null,
    onSale: campaignPct > 0 || strike > (list ?? 0),
    inStock: online > 0 || local > 0,
    used: d.item_outlet || isUsed(d.item_desc),
    maxInterestFree: free.length ? Math.max(...free) : null,
    warrantyMonths: d.item_guarantee ? Math.round(d.item_guarantee / 30) : null,
    partNumber: d.item_code4web || null,
  };
}

function htmlToText(html: string | null): string | null {
  if (!html) return null;
  const text = cleanText(html.replace(/<\/div>|<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "));
  return text ? text.slice(0, 1500) : null;
}

// ── Adaptador ───────────────────────────────────────────────

export const maximus: StoreAdapter = {
  id: "maximus",
  name: "Maximus Gaming",
  domains: ["maximus.com.ar"],

  async search(query) {
    try {
      const params = (page: number) => ({
        ws_id: WS_ID,
        comp_id: 1,
        prli_id: PRICE_LIST_ID,
        cust_id: -1,
        page,
        cat_id: -1,
        subcat_id: -1,
        brand_id: -1,
        local: 0,
        search: query,
        order: 1,
        price_min: "",
        price_max: "",
        wco_tV: [],
      });

      const first = await callScript<ListResponse>("web.MAX.GetItemList4Search_v3_V6", params(1));
      const items = [...(first.items ?? [])];
      for (let page = 2; page <= Math.min(first.pagesTotal ?? 1, MAX_PAGES); page++) {
        const next = await callScript<ListResponse>("web.MAX.GetItemList4Search_v3_V6", params(page)).catch(() => null);
        if (next?.items) items.push(...next.items);
      }

      // Filtramos por relevancia ANTES de pedir fichas: es lo que cuesta.
      const seen = new Set<number>();
      const candidates = items
        .filter((it) => !seen.has(it.item_id) && seen.add(it.item_id))
        .map((it) => ({ it, score: relevance(query, it.item_desc) }))
        .filter((c) => c.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_DETAILS);

      const details = await mapLimit(candidates, DETAIL_CONCURRENCY, (c) => fetchDetail(c.it.item_id));
      return details.filter((d): d is DetailData => d !== null).map(toOffer);
    } catch (error) {
      throw error instanceof StoreError ? error : new StoreError("maximus", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const itemId = Number(url.match(/ITEM=(\d+)/i)?.[1]);
    if (!itemId) throw new StoreError("maximus", `no encontré ITEM= en ${url}`);

    const d = await fetchDetail(itemId);
    const offer = toOffer(d);
    const online = d.itst_LastAvailableInRelalculation ?? 0;
    const local = d.cantLocal ?? 0;
    const notes: string[] = [];
    if (d.campaign?.camp_desc && d.campaign.camp_pricePercentMinus) {
      notes.push(`Campaña "${d.campaign.camp_desc}": ${d.campaign.camp_pricePercentMinus}% off ya aplicado.`);
    }
    if (online > 0 && online <= 2) notes.push("Últimas unidades para compra online.");

    return {
      ...offer,
      installments: installments(d),
      shipping: {
        nationwide: true,
        pickup: true,
        carriers: ["OCA"],
        notes: [
          "Envíos a todo el país excepto Tierra del Fuego.",
          local > 0 ? `Stock en el local: ${local}.` : "Sin stock en el local (sólo compra online).",
        ],
      },
      description: htmlToText(d.item_annotation2),
      notes,
    } satisfies OfferDetail;
  },
};
