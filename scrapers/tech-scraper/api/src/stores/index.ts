import type { StoreAdapter, StoreId } from "../core/types";
import { compragamer } from "./compragamer";
import { compugarden } from "./compugarden";
import { gamingcity } from "./gamingcity";
import { katech } from "./katech";
import { maximus } from "./maximus";
import { mexx } from "./mexx";
import { venex } from "./venex";
import { xtpc } from "./xtpc";

/** Tiendas activas. */
export const adapters: StoreAdapter[] = [compragamer, venex, maximus, mexx, gamingcity, katech, compugarden, xtpc];

export const adaptersById = new Map<StoreId, StoreAdapter>(adapters.map((a) => [a.id, a]));

/** Identifica la tienda de un link pegado por el usuario. */
export function adapterForUrl(url: string): StoreAdapter | null {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  return adapters.find((a) => a.domains.some((d) => host === d || host.endsWith(`.${d}`))) ?? null;
}
