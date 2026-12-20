import type { StoreId } from "./types";

const ars = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

export function formatArs(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : ars.format(value);
}

export const STORE_NAMES: Record<StoreId, string> = {
  compragamer: "Compra Gamer",
  venex: "Venex",
  maximus: "Maximus",
  mexx: "Mexx",
  gamingcity: "Gaming City",
  katech: "Katech",
  compugarden: "CompuGarden",
  xtpc: "XT-PC",
};

/**
 * Ícono de cada tienda (favicon o isotipo), servido desde /public/stores para
 * no depender de los servidores de la tienda ni avisarles en cada visita.
 */
export const STORE_LOGOS: Record<StoreId, string> = {
  compragamer: "/stores/compragamer.svg",
  venex: "/stores/venex.png",
  maximus: "/stores/maximus.png",
  mexx: "/stores/mexx.png",
  gamingcity: "/stores/gamingcity.jpg",
  katech: "/stores/katech.png",
  compugarden: "/stores/compugarden.png",
  xtpc: "/stores/xtpc.png",
};

export function storeLogo(id: string | null | undefined): string | null {
  return (id && STORE_LOGOS[id as StoreId]) || null;
}

export function storeName(id: string | null | undefined): string {
  return (id && STORE_NAMES[id as StoreId]) || id || "—";
}

/** SQLite guarda "YYYY-MM-DD HH:MM:SS" en UTC sin zona. */
export function parseApiDate(value: string): Date {
  return new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
}

const rtf = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

export function timeAgo(value: string): string {
  const diff = (parseApiDate(value).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "recién";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export function shortDate(value: string): string {
  return parseApiDate(value).toLocaleDateString("es-AR", { day: "2-digit", month: "short" });
}
