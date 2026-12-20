/**
 * Mexx.
 *
 * HTML del servidor. Búsqueda en `/buscar/?p=<texto>` (30 resultados). Cada
 * card trae el precio anterior tachado, el "Mejor Precio" (efectivo, débito,
 * crédito en 1 pago, transferencia y depósito: todos el mismo) y la etiqueta
 * EN STOCK. La ficha agrega el precio en 12 cuotas, garantía y código.
 *
 * Como el crédito en 1 pago cuesta lo mismo que el contado, el "Mejor Precio"
 * va como contado y como lista.
 */

import * as cheerio from "cheerio";
import { fetchText } from "../core/http";
import { absoluteUrl, cleanText, discountPct, isUsed, parseArs, relevance } from "../core/text";
import { StoreError, type InstallmentPlan, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://www.mexx.com.ar";

function idFromUrl(url: string): string | null {
  return url.match(/\/(\d+)-[^/]+\.html/)?.[1] ?? null;
}

function parseListing(html: string, query: string): Offer[] {
  const $ = cheerio.load(html);
  const offers: Offer[] = [];
  const seen = new Set<string>();

  $(".card-ecommerce").each((_, el) => {
    const card = $(el);
    const link = card.find("h4.card-title a").first();
    const href = link.attr("href");
    const title = cleanText(link.text());
    const id = href ? idFromUrl(href) : null;
    if (!href || !id || !title || seen.has(id) || relevance(query, title) === 0) return;
    seen.add(id);

    const best = parseArs(card.find(".price h4 b").first().text());
    const previous = parseArs(card.find(".price .anterior").first().text());
    const pct = discountPct(best, previous);
    const stockLabel = cleanText(card.find(".enstocklistado, [class*='stock']").first().text());
    const img = card.find(".view img").attr("src");

    offers.push({
      id: `mexx:${id}`,
      store: "mexx",
      storeProductId: id,
      title,
      brand: null,
      url: absoluteUrl(href, SITE),
      image: img ? absoluteUrl(img, SITE) : null,
      price: { cash: best, list: best, previous, currency: "ARS" },
      discountPct: pct,
      onSale: pct !== null,
      inStock: /en stock/i.test(stockLabel) ? true : /sin stock|agotado/i.test(stockLabel) ? false : null,
      used: isUsed(title),
      maxInterestFree: null,
      warrantyMonths: null,
      partNumber: null,
    });
  });

  return offers;
}

export const mexx: StoreAdapter = {
  id: "mexx",
  name: "Mexx",
  domains: ["mexx.com.ar"],

  async search(query) {
    try {
      const html = await fetchText(`${SITE}/buscar/?p=${encodeURIComponent(query)}`);
      return parseListing(html, query);
    } catch (error) {
      throw new StoreError("mexx", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const id = idFromUrl(url);
    if (!id) throw new StoreError("mexx", `no encontré el id de producto en ${url}`);

    const html = await fetchText(url);
    const $ = cheerio.load(html);
    // Un espacio antes de cada etiqueta: sin esto "$1.749.684</h6><span>11% OFF"
    // queda pegado como "$1.749.68411% OFF" y el precio sale multiplicado.
    const spaced = cheerio.load(html.replace(/</g, " <"));
    spaced("script, style").remove();
    const text = cleanText(spaced("body").text());
    const title = cleanText($("h1").first().text()) || cleanText($('meta[property="og:title"]').attr("content"));

    // "$1.749.684 11% OFF $1.557.219 Mejor Precio ... $2.117.809 Precio 12 cuotas"
    const block = text.match(/(\$[\d.,]+)\s*(?:(\d+)%\s*OFF\s*)?(\$[\d.,]+)\s*Mejor Precio/i);
    const previous = block?.[2] ? parseArs(block[1]) : null;
    const best = parseArs(block?.[2] ? block[3] : (block?.[3] ?? block?.[1]));
    const twelve = parseArs(text.match(/(\$[\d.,]+)\s*Precio 12 cuotas/i)?.[1]);
    const pct = discountPct(best, previous);

    const installments: InstallmentPlan[] = [];
    if (best) installments.push({ count: 1, total: best, perInstallment: best, interestFree: true, method: "Tarjeta de crédito" });
    if (twelve) {
      installments.push({
        count: 12,
        total: twelve,
        perInstallment: Math.round(twelve / 12),
        interestFree: best !== null && twelve <= best * 1.005,
        method: "Tarjeta de crédito (Visa, Master, Amex)",
      });
    }

    const img = $('meta[property="og:image"]').attr("content") ?? $(".view img, .carousel img").first().attr("src");

    return {
      id: `mexx:${id}`,
      store: "mexx",
      storeProductId: id,
      title,
      brand: null,
      url,
      image: img ? absoluteUrl(img, SITE) : null,
      price: { cash: best, list: best, previous, currency: "ARS" },
      discountPct: pct,
      onSale: pct !== null,
      inStock: /\bEN STOCK\b/.test(text) ? true : /\bSIN STOCK\b/i.test(text) ? false : null,
      used: isUsed(title),
      maxInterestFree: null,
      warrantyMonths: null,
      partNumber: text.match(/Código:\s*([\w-]+)/)?.[1] ?? null,
      installments,
      shipping: {
        nationwide: /Env[ií]o a todo el pa[ií]s/i.test(text) ? true : null,
        pickup: null,
        carriers: ["Mercado Envíos", "OCA", "Andreani"].filter((c) => text.toLowerCase().includes(c.toLowerCase())),
        notes: [],
      },
      description: null,
      notes: /Garant[ií]a Oficial/i.test(text) ? ["Garantía oficial."] : [],
    } satisfies OfferDetail;
  },
};
