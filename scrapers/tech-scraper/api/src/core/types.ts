/**
 * Tipos compartidos por todos los adaptadores.
 *
 * Cada tienda devuelve la misma forma de oferta, así el ranking y el
 * frontend no necesitan saber de dónde vino cada producto.
 */

export type StoreId = "compragamer" | "venex" | "maximus" | "mexx" | "gamingcity" | "katech" | "compugarden" | "xtpc";

export interface Price {
  /** Precio pagando por transferencia / depósito / efectivo. */
  cash: number | null;
  /** Precio de lista (tarjeta, Mercado Pago). */
  list: number | null;
  /** Precio anterior, si la tienda lo muestra tachado. */
  previous: number | null;
  currency: "ARS";
}

export interface InstallmentPlan {
  /** Cantidad de cuotas. */
  count: number;
  /** Total a pagar en ese plan. */
  total: number;
  /** Valor de cada cuota. */
  perInstallment: number;
  interestFree: boolean;
  /** Medio de pago al que aplica (ej. "Tarjeta de crédito", "Mercado Pago"). */
  method: string;
}

export interface Offer {
  /** `${store}:${storeProductId}`: estable entre búsquedas. */
  id: string;
  store: StoreId;
  storeProductId: string;
  title: string;
  brand: string | null;
  url: string;
  image: string | null;
  price: Price;
  /** % de descuento contra el precio anterior, si hay. */
  discountPct: number | null;
  onSale: boolean;
  /** null = la tienda no informa stock en el listado. */
  inStock: boolean | null;
  /** Usado, outlet o reacondicionado. */
  used: boolean;
  /** Máximo de cuotas sin interés conocido para este producto. */
  maxInterestFree: number | null;
  warrantyMonths: number | null;
  /** Código de fabricante (part number / SKU / GTIN) si la tienda lo expone. */
  partNumber: string | null;
}

export interface OfferDetail extends Offer {
  installments: InstallmentPlan[];
  shipping: ShippingInfo;
  description: string | null;
  /** Notas sueltas que la tienda muestra y no encajan en otro campo. */
  notes: string[];
}

export interface ShippingInfo {
  /** null = no lo pudimos confirmar desde la página. */
  nationwide: boolean | null;
  pickup: boolean | null;
  carriers: string[];
  notes: string[];
}

export interface StoreAdapter {
  id: StoreId;
  name: string;
  /** Dominios que identifican a la tienda en un link pegado por el usuario. */
  domains: string[];
  search(query: string): Promise<Offer[]>;
  detail(url: string): Promise<OfferDetail>;
}

export class StoreError extends Error {
  constructor(
    public store: StoreId,
    message: string,
    public override cause?: unknown,
  ) {
    super(`[${store}] ${message}`);
  }
}
