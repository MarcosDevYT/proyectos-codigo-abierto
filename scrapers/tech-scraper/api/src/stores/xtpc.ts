/**
 * XT-PC.
 *
 * HTML del servidor. La búsqueda es `/cat/search/<texto>` (sin paginar: trae
 * todos los resultados). Cada card tiene el precio especial (transferencia /
 * débito / efectivo) y un segundo número que es siempre especial × 1,10 y NO
 * coincide con el precio de lista real de la ficha: igual que en otras
 * tiendas de la misma plataforma, en el listado usamos sólo el especial y el
 * precio de lista sale de la ficha.
 */

import * as cheerio from "cheerio";
import { fetchText } from "../core/http";
import { absoluteUrl, cleanText, isUsed, parseArs, relevance } from "../core/text";
import { StoreError, type InstallmentPlan, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://www.xt-pc.com.ar";

function idFromHref(href: string): string | null {
  return href.match(/\/prod\/(\d+)/)?.[1] ?? null;
}

function parseListing(html: string, query: string): Offer[] {
  const $ = cheerio.load(html);
  const offers: Offer[] = [];
  const seen = new Set<string>();

  $(".item.product-list > a[href^='/prod/']").each((_, el) => {
    const card = $(el);
    const href = card.attr("href")!;
    const id = idFromHref(href);
    const title = cleanText(card.find("h3").first().text());
    if (!id || !title || seen.has(id) || relevance(query, title) === 0) return;
    seen.add(id);

    // .price = "$1.020.500,00 <span class=price-promo>$1.122.550,00</span>": nos quedamos con el primero.
    const priceNode = card.find(".price").first().clone();
    priceNode.find(".price-promo").remove();
    const img = card.find(".image img").attr("src");

    offers.push({
      id: `xtpc:${id}`,
      store: "xtpc",
      storeProductId: id,
      title,
      brand: null,
      url: absoluteUrl(href, SITE),
      image: img ? absoluteUrl(img, SITE) : null,
      price: { cash: parseArs(priceNode.text()), list: null, previous: null, currency: "ARS" },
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

interface LdProduct {
  "@type": string;
  name?: string;
  image?: string;
  description?: string;
  brand?: { name?: string };
  offers?: { price?: string; availability?: string };
}

function readLdProduct($: cheerio.CheerioAPI): LdProduct | null {
  for (const el of $('script[type="application/ld+json"]').toArray()) {
    try {
      const data = JSON.parse($(el).text());
      if (data?.["@type"] === "Product") return data as LdProduct;
    } catch {
      // Un bloque mal formado no invalida la ficha.
    }
  }
  return null;
}

function parseInstallments($: cheerio.CheerioAPI, listPrice: number | null): InstallmentPlan[] {
  const plans: InstallmentPlan[] = [];
  $("#mercadopago-cuotas-modal tr").each((_, row) => {
    const cells = $(row).find("td");
    const count = Number(cleanText(cells.eq(0).text()).match(/^(\d+)/)?.[1]);
    const per = parseArs(cells.eq(1).text());
    if (!count || !per) return;
    const total = Math.round(per * count);
    plans.push({
      count,
      total,
      perInstallment: per,
      // Tolerancia por redondeo de la cuota: hasta 0,5% sobre el precio de lista.
      interestFree: listPrice !== null && total <= listPrice * 1.005,
      method: "Mercado Pago",
    });
  });
  return plans;
}

export const xtpc: StoreAdapter = {
  id: "xtpc",
  name: "XT-PC",
  domains: ["xt-pc.com.ar"],

  async search(query) {
    try {
      const html = await fetchText(`${SITE}/cat/search/${encodeURIComponent(query)}`);
      return parseListing(html, query);
    } catch (error) {
      throw new StoreError("xtpc", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const id = idFromHref(url);
    if (!id) throw new StoreError("xtpc", `no encontré el id de producto en ${url}`);

    const html = await fetchText(url);
    const $ = cheerio.load(html);
    const ld = readLdProduct($);
    const text = cleanText($("body").text());

    const cash = parseArs(text.match(/Precio especial:\s*(\$[\d.,]+)/)?.[1]) ?? parseArs(ld?.offers?.price);
    const list = parseArs(text.match(/Precio de lista\s*(\$[\d.,]+)/)?.[1]);
    const installments = parseInstallments($, list);
    const interestFree = installments.filter((p) => p.interestFree && p.count > 1).map((p) => p.count);
    const stockLines = $("h5")
      .toArray()
      .map((el) => cleanText($(el).text()))
      .filter((t) => /stock/i.test(t));
    const inStock = ld?.offers?.availability
      ? ld.offers.availability.endsWith("InStock")
      : stockLines.length
        ? stockLines.some((t) => !/sin stock/i.test(t))
        : null;
    const title = ld?.name ?? cleanText($("h1").first().text());

    return {
      id: `xtpc:${id}`,
      store: "xtpc",
      storeProductId: id,
      title,
      brand: ld?.brand?.name ?? null,
      url,
      image: ld?.image ?? null,
      price: { cash, list, previous: null, currency: "ARS" },
      discountPct: null,
      onSale: false,
      inStock,
      used: isUsed(title),
      maxInterestFree: interestFree.length ? Math.max(...interestFree) : null,
      warrantyMonths: null,
      partNumber: text.match(/Código del producto:\s*([\w-]+)/)?.[1] ?? null,
      installments,
      shipping: {
        nationwide: /Env[ií]o a domicilio/i.test(text) ? true : null,
        pickup: /Retiro (programado|inmediato)/i.test(text),
        carriers: ["Andreani", "Rapiboy", "OCA", "Correo Argentino"].filter((c) => text.includes(c)),
        notes: stockLines,
      },
      description: ld?.description ? cleanText(ld.description).slice(0, 1500) : null,
      notes: installments.some((p) => !p.interestFree && p.count > 1)
        ? ["Las cuotas tienen recargo sobre el precio de lista (valores que informa la tienda)."]
        : [],
    } satisfies OfferDetail;
  },
};
