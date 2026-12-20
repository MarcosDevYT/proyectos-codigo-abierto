/**
 * Venex.
 *
 * HTML del servidor en ISO-8859-1. Cada card del listado trae el precio en
 * un pago (efectivo/transferencia), el precio tachado si hay oferta y la
 * etiqueta "Sin stock". La ficha agrega precio de lista, modelo de
 * fabricante (MODELO / GTIN), garantía y stock.
 *
 * NO usamos su buscador: el robots.txt de Venex prohíbe
 * `/resultado-busqueda.htm`. Sí permite las categorías, así que recorremos
 * las categorías que corresponden a la búsqueda (cacheadas 30 minutos) y
 * filtramos en memoria, igual que con el catálogo de Compragamer.
 */

import * as cheerio from "cheerio";
import { TtlCache } from "../core/cache";
import { fetchText } from "../core/http";
import { absoluteUrl, cleanText, discountPct, isUsed, normalize, parseArs, relevance } from "../core/text";
import { StoreError, type Offer, type OfferDetail, type StoreAdapter } from "../core/types";

const SITE = "https://www.venex.com.ar/";
const ENCODING = "iso-8859-1";
/** Tope de páginas por categoría (24 productos por página). */
const MAX_PAGES = 15;
const PAGE_BATCH = 3;

/** Qué categorías recorrer según las palabras de la búsqueda. */
const CATEGORY_RULES: [RegExp, string[]][] = [
  [/\b(rtx|gtx|radeon|rx ?\d{3,4}|arc|placa de video|grafica|gpu|geforce)\b/, ["componentes-de-pc/placas-de-video"]],
  [/\b(ryzen|athlon|intel|core|i[3579]|ultra [579]|procesador|micro|cpu)\b/, ["componentes-de-pc/microprocesadores"]],
  [/\b(monitor|pulgadas|hz)\b/, ["monitores"]],
  [/\b(mother|motherboard|placa madre|[abhxz]\d{3}m?)\b/, ["componentes-de-pc/motherboards"]],
  [/\b(ram|ddr[345]|memoria)\b/, ["componentes-de-pc/memorias-ram"]],
  [/\b(ssd|nvme|m 2|disco solido)\b/, ["componentes-de-pc/discos-solidos-ssd"]],
  [/\b(fuente|psu|watts|80 plus)\b/, ["componentes-de-pc/fuentes"]],
  [/\b(gabinete|case)\b/, ["componentes-de-pc/gabinetes"]],
  [/\b(cooler|watercooling|refrigeracion|aio)\b/, ["componentes-de-pc/refrigeracion"]],
  [/\b(mouse)\b/, ["perifericos/mouse"]],
  [/\b(teclado)\b/, ["perifericos/teclados"]],
  [/\b(auricular|headset)\b/, ["perifericos/auriculares"]],
  [/\b(notebook|laptop)\b/, ["notebooks"]],
];
/** Si la búsqueda no encaja en ninguna regla: lo que más se compara. */
const DEFAULT_CATEGORIES = ["componentes-de-pc/placas-de-video", "componentes-de-pc/microprocesadores", "monitores"];

const categoryCache = new TtlCache<Offer[]>(30 * 60 * 1000, 50);

export function categoriesFor(query: string): string[] {
  const q = normalize(query);
  const found = new Set<string>();
  for (const [pattern, categories] of CATEGORY_RULES) {
    if (pattern.test(q)) categories.forEach((c) => found.add(c));
  }
  return found.size ? [...found] : DEFAULT_CATEGORIES;
}

/** Todas las ofertas de una categoría, sin filtrar. */
async function crawlCategory(path: string): Promise<Offer[]> {
  return categoryCache.getOrLoad(path, async () => {
    const byId = new Map<string, Offer>();
    for (let start = 1; start <= MAX_PAGES; start += PAGE_BATCH) {
      const pages = Array.from({ length: Math.min(PAGE_BATCH, MAX_PAGES - start + 1) }, (_, i) => start + i);
      const htmls = await Promise.all(
        pages.map((page) =>
          fetchText(`${SITE}${path}${page > 1 ? `?page=${page}` : ""}`, { encoding: ENCODING }).catch((error) => {
            if (page === 1) throw error;
            return "";
          }),
        ),
      );
      let added = 0;
      for (const html of htmls) {
        for (const offer of parseListing(html)) {
          if (!byId.has(offer.id)) {
            byId.set(offer.id, offer);
            added++;
          }
        }
      }
      // Pasada la última página Venex repite la última o devuelve vacío.
      if (added === 0) break;
    }
    return [...byId.values()];
  });
}

/** El slug del path es el único identificador estable que aparece en listado y ficha. */
function slugFromUrl(url: string): string | null {
  try {
    const path = new URL(url, SITE).pathname;
    return path.match(/\/([^/]+)\.html$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

function cleanUrl(href: string): string {
  const url = new URL(href.replace(/ /g, "%20"), SITE);
  url.search = "";
  return url.toString();
}

interface EnhancedClick {
  id?: string;
  name?: string;
  brand?: string;
  price?: string;
}

function readEnhancedClick(onclick: string | undefined): EnhancedClick {
  const json = onclick?.match(/enhancedClick\((\{.*\})\)/)?.[1];
  if (!json) return {};
  try {
    return JSON.parse(json) as EnhancedClick;
  } catch {
    return {};
  }
}

function parseListing(html: string): Offer[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  const offers: Offer[] = [];

  $(".product-box").each((_, el) => {
    const box = $(el);
    const link = box.find("h3.product-box-title a").first();
    const href = link.attr("href");
    const title = cleanText(link.text());
    if (!href || !title) return;

    const url = cleanUrl(href);
    const slug = slugFromUrl(url);
    if (!slug) return;

    const meta = readEnhancedClick(link.attr("onclick"));
    const cash = parseArs(box.find(".current-price").first().text()) ?? parseArs(meta.price);
    const previous = parseArs(box.find(".product-box-old-price").first().text());
    const pct = discountPct(cash, previous);
    const noStock = box.find(".label-no-stock, .btn-no-stock").length > 0;
    const img = box.find(".product-box-media img").attr("src");

    offers.push({
      id: `venex:${slug}`,
      store: "venex",
      storeProductId: slug,
      title,
      brand: meta.brand ?? null,
      url,
      image: img ? absoluteUrl(img, SITE) : null,
      price: { cash, list: null, previous, currency: "ARS" },
      discountPct: pct,
      onSale: pct !== null,
      inStock: !noStock,
      used: isUsed(title),
      maxInterestFree: null,
      warrantyMonths: null,
      partNumber: null,
    });
  });

  return offers;
}

export const venex: StoreAdapter = {
  id: "venex",
  name: "Venex",
  domains: ["venex.com.ar"],

  async search(query) {
    try {
      const lists = await Promise.all(categoriesFor(query).map(crawlCategory));
      const seen = new Set<string>();
      return lists
        .flat()
        .filter((o) => relevance(query, o.title) > 0)
        .filter((o) => !seen.has(o.id) && seen.add(o.id));
    } catch (error) {
      throw new StoreError("venex", "falló la búsqueda", error);
    }
  },

  async detail(url) {
    const clean = cleanUrl(url);
    const slug = slugFromUrl(clean);
    if (!slug) throw new StoreError("venex", `no reconozco la URL de producto ${url}`);

    const html = await fetchText(clean, { encoding: ENCODING });
    const $ = cheerio.load(html);
    const text = cleanText($("body").text());

    const title = cleanText($("h1.tituloProducto").first().text()) || cleanText($('meta[property="og:title"]').attr("content"));
    // Sin oferta: "$ 107.390 Precio especial venex".
    // Con oferta: "$ 172.299 $ 181.310 5% OFF Precio especial venex".
    const priceBlock = text.match(/(\$\s?[\d.,]+)(?:\s*(\$\s?[\d.,]+))?(?:\s*\d+\s*%\s*OFF)?\s*Precio especial venex/i);
    const cash = parseArs(priceBlock?.[1]);
    const previous = parseArs(priceBlock?.[2]);
    const pct = discountPct(cash, previous);
    const list = parseArs(text.match(/Precio de lista:\s*(\$\s?[\d.,]+)/i)?.[1]);
    const model = text.match(/MODELO:\s*([\w.\-/]+)/)?.[1] ?? null;
    const gtin = text.match(/GTIN:\s*(\d{8,14})/)?.[1] ?? null;
    const warranty = Number(text.match(/GARANT[IÍ]A\s*Plazo:\s*(\d+)\s*Mes/i)?.[1]) || null;
    const maxInstallments = Number(text.match(/hasta\s+(\d+)\s+Cuotas/i)?.[1]) || null;
    const inStock = /\bEN STOCK\b/.test(text) ? true : /\bSIN STOCK\b/i.test(text) ? false : null;

    const notes: string[] = [];
    if (maxInstallments) {
      notes.push(`La tienda ofrece hasta ${maxInstallments} cuotas; el detalle de recargos se ve en su checkout.`);
    }

    return {
      id: `venex:${slug}`,
      store: "venex",
      storeProductId: slug,
      title,
      // La ficha no trae la marca propia en un lugar confiable (los JSON de
      // tracking que tiene son de productos relacionados); viene del listado.
      brand: null,
      url: clean,
      image: $('meta[property="og:image"]').attr("content") ?? null,
      price: { cash, list, previous, currency: "ARS" },
      discountPct: pct,
      onSale: pct !== null,
      inStock,
      used: isUsed(title),
      maxInterestFree: null,
      warrantyMonths: warranty,
      partNumber: model ?? gtin,
      installments: [],
      shipping: {
        nationwide: /todo el pa[ií]s/i.test(text) ? true : null,
        pickup: /Retir[aá] tu compra|retiro personalmente/i.test(text),
        carriers: ["OCA", "Andreani", "Correo Argentino"].filter((c) => text.includes(c)),
        notes: [],
      },
      description: null,
      notes,
    } satisfies OfferDetail;
  },
};
