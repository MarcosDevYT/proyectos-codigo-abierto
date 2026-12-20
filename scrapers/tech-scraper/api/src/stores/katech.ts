/**
 * Katech (PC Crafting S.R.L., Lanús).
 *
 * WooCommerce con la Store API pública habilitada: /wp-json/wc/store/v1/products
 * devuelve JSON con precio, stock, SKU, imágenes y categorías. Es la API que
 * usa el propio carrito de la tienda, no hace falta parsear HTML.
 *
 * Katech publica un solo precio por producto (no hay precio distinto por
 * transferencia), así que va como precio de lista. Los precios vienen en
 * unidades menores (centavos): "364481000" con currency_minor_unit = 2.
 */

import { fetchJson } from "../core/http";
import { cleanText, discountPct, isUsed, relevance } from "../core/text";
import { StoreError, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://katech.com.ar";
const API = `${SITE}/wp-json/wc/store/v1/products`;

interface WcProduct {
  id: number;
  name: string;
  slug: string;
  permalink: string;
  sku: string;
  short_description: string;
  description: string;
  on_sale: boolean;
  prices: { price: string; regular_price: string; sale_price: string; currency_minor_unit: number };
  images: { src: string }[];
  categories: { name: string }[];
  brands?: { name: string }[];
  is_in_stock: boolean;
  is_purchasable: boolean;
  stock_availability?: { text: string; class: string };
}

const money = (raw: string, minor: number) => {
  const value = Number(raw) / 10 ** minor;
  return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
};

/** Entidades HTML que WooCommerce deja en los nombres ("&#8211;", "&amp;"). */
function decode(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'");
}

function toOffer(p: WcProduct): Offer {
  const minor = p.prices.currency_minor_unit ?? 2;
  const price = money(p.prices.price, minor);
  const regular = money(p.prices.regular_price, minor);
  const previous = regular && price && regular > price ? regular : null;
  const pct = discountPct(price, previous);
  const title = decode(p.name);

  return {
    id: `katech:${p.id}`,
    store: "katech",
    storeProductId: String(p.id),
    title,
    brand: p.brands?.[0]?.name ?? null,
    url: p.permalink,
    image: p.images?.[0]?.src ?? null,
    price: { cash: null, list: price, previous, currency: "ARS" },
    discountPct: pct,
    onSale: pct !== null || p.on_sale,
    // "Disponible en 24/48hs" figura como backorder pero se puede comprar.
    inStock: p.is_in_stock && p.is_purchasable,
    used: isUsed(title) || p.categories.some((c) => /outlet|usado/i.test(c.name)),
    maxInterestFree: null,
    warrantyMonths: null,
    partNumber: p.sku || null,
  };
}

export const katech: StoreAdapter = {
  id: "katech",
  name: "Katech",
  domains: ["katech.com.ar"],

  async search(query) {
    try {
      const products = await fetchJson<WcProduct[]>(`${API}?search=${encodeURIComponent(query)}&per_page=50`);
      return products.filter((p) => relevance(query, decode(p.name)) > 0).map(toOffer);
    } catch (error) {
      throw new StoreError("katech", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const slug = new URL(url).pathname.match(/\/producto\/([^/]+)/)?.[1];
    if (!slug) throw new StoreError("katech", `no reconozco la URL de producto ${url}`);

    const [product] = await fetchJson<WcProduct[]>(`${API}?slug=${encodeURIComponent(slug)}`);
    if (!product) throw new StoreError("katech", `no encontré el producto ${slug}`);

    const offer = toOffer(product);
    const availability = product.stock_availability?.text;
    return {
      ...offer,
      installments: [],
      shipping: {
        // La ficha dice "retiro/despacho" pero no a dónde despacha: sin confirmar.
        nationwide: null,
        pickup: true,
        carriers: [],
        notes: availability ? [cleanText(availability)] : [],
      },
      description: cleanText(decode((product.short_description || product.description).replace(/<[^>]+>/g, " "))).slice(0, 1500) || null,
      notes: ["Katech publica un único precio; las condiciones por medio de pago se ven en su checkout."],
    } satisfies OfferDetail;
  },
};
