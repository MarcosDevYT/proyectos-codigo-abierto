/**
 * Gaming City (16 locales en CABA, GBA e interior).
 *
 * HTML del servidor. Búsqueda en `busqueda_avanzada.php?buscar=1&palabra=`
 * (20 por página). Cada card trae casi todo: precio especial (contado),
 * precio sugerido (el de lista: es el que se paga en 3 cuotas sin interés),
 * stock exacto y cuotas.
 *
 * Su robots.txt prohíbe `/detalle.php?` y `/productos.php?`. Las fichas que
 * usamos son las URLs "lindas" (`...--det--18859`), que no están prohibidas.
 */

import * as cheerio from "cheerio";
import { fetchText } from "../core/http";
import { absoluteUrl, cleanText, isUsed, parseArs, relevance } from "../core/text";
import { StoreError, type InstallmentPlan, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://www.gamingcity.com.ar/";

function idFromUrl(url: string): string | null {
  return url.match(/--det--(\d+)/)?.[1] ?? null;
}

type Root = cheerio.Cheerio<any>;

/** Lee precios, stock y cuotas de una card o de la ficha (usan las mismas clases). */
function readBlock(node: Root) {
  const cash = parseArs(node.find(".precio_fp_efectivo_precio").first().text()) ?? parseArs(node.find(".price").first().text());
  const list = parseArs(node.find(".precio-sugerido").first().text());
  const units = Number(cleanText(node.find("[class^='semaf_'], [class*=' semaf_']").first().text())) || null;
  const legend = cleanText(node.find(".leyendaConStock, .leyendaSinStock").first().text());
  const freeCount = Number(cleanText(node.find(".financiacion .cuotas").first().text())) || null;
  const perInstallment = parseArs(node.find(".financiacion .montocuota").first().text());
  const inStock = units !== null ? units > 0 : /en stock/i.test(legend) ? true : /sin stock/i.test(legend) ? false : null;
  return { cash, list, inStock, units, freeCount, perInstallment };
}

function parseListing(html: string, query: string): Offer[] {
  const $ = cheerio.load(html);
  const offers: Offer[] = [];
  const seen = new Set<string>();

  $(".cajasoferta").each((_, el) => {
    const card = $(el);
    const link = card.find("a.titprod").first();
    const href = link.attr("href");
    const title = cleanText(link.text());
    const id = href ? idFromUrl(href) : null;
    if (!href || !id || !title || seen.has(id) || relevance(query, title) === 0) return;
    seen.add(id);

    const b = readBlock(card);
    const img = card.find(".image img").attr("data-src") ?? card.find(".image img").attr("src");

    offers.push({
      id: `gamingcity:${id}`,
      store: "gamingcity",
      storeProductId: id,
      title,
      brand: null,
      url: absoluteUrl(href, SITE),
      image: img ? absoluteUrl(img, SITE) : null,
      price: { cash: b.cash, list: b.list, previous: null, currency: "ARS" },
      discountPct: null,
      onSale: false,
      inStock: b.inStock,
      used: isUsed(title),
      maxInterestFree: b.freeCount,
      warrantyMonths: null,
      partNumber: null,
    });
  });

  return offers;
}

export const gamingcity: StoreAdapter = {
  id: "gamingcity",
  name: "Gaming City",
  domains: ["gamingcity.com.ar"],

  async search(query) {
    try {
      const html = await fetchText(`${SITE}busqueda_avanzada.php?buscar=1&palabra=${encodeURIComponent(query)}`);
      return parseListing(html, query);
    } catch (error) {
      throw new StoreError("gamingcity", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const id = idFromUrl(url);
    if (!id) throw new StoreError("gamingcity", `uso sólo las fichas --det-- (no detalle.php): ${url}`);

    const html = await fetchText(url);
    const $ = cheerio.load(html);
    const root = $(".detalle_producto").first().length ? $(".detalle_producto").first().parent() : $("body");
    const b = readBlock(root);
    const title = cleanText($("h1.product-title").first().text()) || cleanText($('meta[property="og:title"]').attr("content"));

    const installments: InstallmentPlan[] = [];
    if (b.list) installments.push({ count: 1, total: b.list, perInstallment: b.list, interestFree: true, method: "Tarjeta" });
    if (b.freeCount && b.perInstallment) {
      const total = Math.round(b.freeCount * b.perInstallment);
      installments.push({
        count: b.freeCount,
        total,
        perInstallment: b.perInstallment,
        interestFree: b.list !== null && total <= b.list * 1.005,
        method: "Todos los medios de pago",
      });
    }

    return {
      id: `gamingcity:${id}`,
      store: "gamingcity",
      storeProductId: id,
      title,
      brand: cleanText($(".marca_span").first().text()) || null,
      url,
      image: $('meta[property="og:image"]').attr("content") ?? null,
      price: { cash: b.cash, list: b.list, previous: null, currency: "ARS" },
      discountPct: null,
      onSale: false,
      inStock: b.inStock,
      used: isUsed(title),
      maxInterestFree: b.freeCount,
      warrantyMonths: null,
      partNumber: null,
      installments,
      shipping: {
        nationwide: null,
        pickup: true,
        carriers: [],
        notes: b.units !== null ? [`${b.units} unidades disponibles.`] : [],
      },
      description: null,
      notes: [],
    } satisfies OfferDetail;
  },
};
