/**
 * CompuGarden.
 *
 * Misma plataforma ASP.NET que Maximus, pero acá no hace falta el PageMethod:
 * - La búsqueda (`/ARTICULOS/m=0/BUS=<texto>;/compugarden.aspx`) arma las
 *   cards con JavaScript, pero el HTML trae una lista para buscadores
 *   (`ul.cgf-seo`) con link, nombre y precio de cada resultado.
 * - La ficha viene renderizada: #precio (depósito/transferencia),
 *   .cg-12cuotas, .cg-garantia, código y marca.
 *
 * Su robots.txt sólo prohíbe las URLs de filtros (`F=`) y GBP_URL.
 */

import * as cheerio from "cheerio";
import { fetchText } from "../core/http";
import { cleanText, isUsed, parseArs, relevance } from "../core/text";
import { StoreError, type InstallmentPlan, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://www.compugarden.com.ar/";

function idFromUrl(url: string): string | null {
  return url.match(/ITEM_ID=(\d+)/i)?.[1] ?? null;
}

function parseListing(html: string, query: string): Offer[] {
  const $ = cheerio.load(html);
  const offers: Offer[] = [];
  const seen = new Set<string>();

  $("ul.cgf-seo li").each((_, el) => {
    const li = $(el);
    const link = li.find("a").first();
    const href = link.attr("href");
    const title = cleanText(link.text());
    const id = href ? idFromUrl(href) : null;
    if (!href || !id || !title || seen.has(id) || relevance(query, title) === 0) return;
    seen.add(id);

    // El texto del <li> es "<nombre> $ 1082381": el precio va después del link.
    const price = parseArs(cleanText(li.text()).slice(title.length));

    offers.push({
      id: `compugarden:${id}`,
      store: "compugarden",
      storeProductId: id,
      title,
      brand: null,
      url: href,
      image: null,
      price: { cash: price, list: null, previous: null, currency: "ARS" },
      discountPct: null,
      onSale: false,
      inStock: null,
      used: isUsed(title),
      maxInterestFree: null,
      warrantyMonths: null,
      partNumber: null,
    });
  });

  return offers;
}

export const compugarden: StoreAdapter = {
  id: "compugarden",
  name: "CompuGarden",
  domains: ["compugarden.com.ar"],

  async search(query) {
    try {
      // encodeURIComponent no escapa ";" ni "/" del texto: el sitio usa ";" como separador.
      const term = encodeURIComponent(query.replace(/[;/]/g, " "));
      const html = await fetchText(`${SITE}ARTICULOS/m=0/BUS=${term};/compugarden.aspx`);
      return parseListing(html, query);
    } catch (error) {
      throw new StoreError("compugarden", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const id = idFromUrl(url);
    if (!id) throw new StoreError("compugarden", `no encontré ITEM_ID en ${url}`);

    const html = await fetchText(url);
    const $ = cheerio.load(html);
    const text = cleanText($("body").text());
    const title =
      cleanText($("h1").first().text()) ||
      cleanText($('meta[property="og:title"]').attr("content")).replace(/\s*\|\s*Compugarden$/i, "");

    const cash = parseArs($("#precio").first().text());
    const struck = parseArs($(".precio-tachado").not(".d-hidden").first().text());
    const previous = struck && cash && struck > cash ? struck : null;
    const per12 = parseArs($(".cg-12cuotas strong").first().text());
    const warrantyDays = Number(cleanText($(".cg-garantia").text()).match(/(\d+)\s*d[ií]as/)?.[1]) || null;

    const installments: InstallmentPlan[] = per12
      ? [{ count: 12, total: Math.round(per12 * 12), perInstallment: per12, interestFree: false, method: "Tarjeta de crédito" }]
      : [];

    return {
      id: `compugarden:${id}`,
      store: "compugarden",
      storeProductId: id,
      title,
      brand: text.match(/\bMarca\s+([A-Za-z0-9][\w-]*)/)?.[1] ?? null,
      url,
      image: $('meta[property="og:image"]').attr("content") ?? null,
      price: { cash, list: null, previous, currency: "ARS" },
      discountPct: previous && cash ? Math.round((1 - cash / previous) * 100) : null,
      onSale: previous !== null,
      // El stock lo completa JavaScript en el navegador: no lo podemos confirmar.
      inStock: null,
      used: isUsed(title),
      maxInterestFree: null,
      warrantyMonths: warrantyDays ? Math.round(warrantyDays / 30) : null,
      partNumber: text.match(/Código:\s*([\w-]+)/)?.[1] ?? null,
      installments,
      shipping: {
        nationwide: /Env[ií]os a todo el pa[ií]s/i.test(text) ? true : null,
        pickup: /Retiro en el local/i.test(text) ? true : null,
        carriers: [],
        notes: [],
      },
      description: null,
      notes: per12 ? ["Precio en 1 pago con tarjeta: se ve en el checkout de la tienda."] : [],
    } satisfies OfferDetail;
  },
};
