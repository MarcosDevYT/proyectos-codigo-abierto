/**
 * Consistencia de datos de una oferta, después de que la arma el adaptador.
 *
 * Cada tienda publica los precios a su manera y a veces mal (ver Maximus o
 * los "precios de lista" ×1,10 de XT-PC). Acá se aplican reglas comunes a
 * todas, sin tocar los adaptadores:
 *
 * - Precios no numéricos o ≤ 0 → null.
 * - "Precio anterior" menor o igual al actual no es una oferta → se descarta
 *   (y con él el % de descuento que dependía de él).
 * - Contado mayor que lista (más de un 2%) es un dato inconsistente: se
 *   marca en `dataIssues` y la oferta no compite por los destacados.
 * - Categoría del producto a partir del título.
 */

import type { Offer } from "./types";
import { normalize as normalizeText } from "./text";

export type ProductCategory =
  | "placa-de-video"
  | "procesador"
  | "monitor"
  | "memoria-ram"
  | "almacenamiento"
  | "motherboard"
  | "fuente"
  | "gabinete"
  | "refrigeracion"
  | "perifericos"
  | "notebook"
  | "pc-armada"
  | "otros";

export type DataIssue = "cash_above_list" | "previous_not_higher";

/**
 * Orden importante: lo que "contiene" otros productos va primero (una PC
 * armada con RTX 5060 es una PC, no una placa de video).
 */
const CATEGORY_RULES: [ProductCategory, RegExp][] = [
  ["notebook", /\b(notebook|laptop|ultrabook)\b/],
  ["pc-armada", /\b(pc|computadora|equipo|cpu armado|mini pc|all in one)\b|\bkit\b.*\b(mother|procesador)/],
  ["placa-de-video", /\b(placa de video|vga|geforce|radeon|rtx|gtx|rx \d{3,4}|arc [ab]\d{3})\b/],
  ["procesador", /\b(procesador|microprocesador|micro amd|micro intel|ryzen|core i[3579]|core ultra|athlon)\b/],
  ["motherboard", /\b(mother|motherboard|placa madre|mainboard)\b/],
  ["memoria-ram", /\b(memoria|ram|sodimm|dimm)\b/],
  ["almacenamiento", /\b(ssd|nvme|disco|hdd|m 2|pendrive|microsd)\b/],
  ["monitor", /\b(monitor)\b/],
  ["fuente", /\b(fuente|psu)\b/],
  ["gabinete", /\b(gabinete|case)\b/],
  ["refrigeracion", /\b(cooler|watercooler|water cooler|refrigeracion|aio|disipador|pasta termica)\b/],
  ["perifericos", /\b(mouse|teclado|auricular|auriculares|headset|joystick|gamepad|webcam|microfono|parlante|mousepad)\b/],
];

export function productCategory(title: string): ProductCategory {
  const text = normalizeText(title);
  for (const [category, pattern] of CATEGORY_RULES) if (pattern.test(text)) return category;
  return "otros";
}

const cleanPrice = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

/** Tolerancia para "contado mayor que lista": redondeos de algunas tiendas. */
const CASH_ABOVE_LIST_TOLERANCE = 1.02;

export function sanitizeOffer<T extends Offer>(offer: T): T & { category: ProductCategory; dataIssues: DataIssue[] } {
  const issues: DataIssue[] = [];
  const cash = cleanPrice(offer.price.cash);
  const list = cleanPrice(offer.price.list);
  let previous = cleanPrice(offer.price.previous);
  const current = cash ?? list;

  let discountPct = offer.discountPct;
  let onSale = offer.onSale;
  if (previous !== null && current !== null && previous <= current) {
    issues.push("previous_not_higher");
    previous = null;
    discountPct = null;
    onSale = false;
  }

  if (cash !== null && list !== null && cash > list * CASH_ABOVE_LIST_TOLERANCE) issues.push("cash_above_list");

  return {
    ...offer,
    price: { ...offer.price, cash, list, previous },
    discountPct,
    onSale,
    category: productCategory(offer.title),
    dataIssues: issues,
  };
}

/** Problemas que invalidan el precio para comparar (no para listar). */
export function hasBlockingIssue(issues: DataIssue[]): boolean {
  return issues.includes("cash_above_list");
}
