/**
 * Perfiles de confianza de cada tienda.
 *
 * Son señales que se pueden verificar en el sitio de cada tienda (revisadas
 * el 2026-11-16) y, cuando hay, en registros públicos de reclamos. Lo que no pudimos confirmar queda en null en vez de
 * suponerlo. El puntaje es una heurística propia, no una calificación
 * oficial: el frontend tiene que mostrarlo así.
 */

import type { StoreId } from "../core/types";

export interface TrustSignal {
  key: string;
  label: string;
  /** null = no verificado. */
  value: boolean | null;
  detail?: string;
}

export interface StoreProfile {
  id: StoreId;
  name: string;
  url: string;
  /** Si ya tenemos adaptador para buscar en la tienda. */
  supported: boolean;
  /** Por qué no se consulta, cuando `supported` es false. */
  blockedReason?: string;
  legalName: string | null;
  address: string | null;
  paymentMethods: string[];
  shipping: string[];
  signals: TrustSignal[];
  trustScore: number;
  trustLevel: "alta" | "media" | "baja";
}

type ProfileInput = Omit<StoreProfile, "trustScore" | "trustLevel">;

/** Peso de cada señal en el puntaje (sobre una base de 40). */
const WEIGHTS: Record<string, number> = {
  afip: 15,
  withdrawal: 10,
  physicalStore: 15,
  pickup: 10,
  buyerProtection: 10,
};

/** Señales que, cuando son negativas (value: false), restan. */
const PENALTIES: Record<string, number> = {
  complaints: 15,
};

function score(p: ProfileInput): StoreProfile {
  let total = 40;
  for (const s of p.signals) {
    if (s.value) total += WEIGHTS[s.key] ?? 0;
    else if (s.value === false) total -= PENALTIES[s.key] ?? 0;
  }
  total = Math.min(100, total);
  return { ...p, trustScore: total, trustLevel: total >= 80 ? "alta" : total >= 60 ? "media" : "baja" };
}

const afip = (detail?: string): TrustSignal => ({
  key: "afip",
  label: "Data Fiscal de AFIP/ARCA publicada",
  value: true,
  detail,
});

const withdrawal: TrustSignal = {
  key: "withdrawal",
  label: "Botón de arrepentimiento (Res. 424/2020)",
  value: true,
};

const buyerProtection = (methods: string): TrustSignal => ({
  key: "buyerProtection",
  label: "Acepta medios con protección al comprador",
  value: true,
  detail: methods,
});

const PROFILES: ProfileInput[] = [
  {
    id: "compragamer",
    name: "Compra Gamer",
    url: "https://compragamer.com",
    supported: true,
    legalName: "Newton Station SRL",
    address: null,
    paymentMethods: ["Depósito/Transferencia", "Mercado Pago", "Tarjeta de crédito", "MODO"],
    shipping: ["Envíos a todo el país"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: null },
      { key: "pickup", label: "Retiro en persona", value: null },
      buyerProtection("Tarjeta de crédito, Mercado Pago"),
      { key: "postSale", label: "Servicio de posventa con turnos", value: true },
    ],
  },
  {
    id: "venex",
    name: "Venex",
    url: "https://www.venex.com.ar",
    supported: true,
    legalName: null,
    address: null,
    paymentMethods: ["Transferencia bancaria", "Mercado Pago"],
    shipping: ["Envíos a todo el país por OCA", "Retiro de la compra"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: null },
      { key: "pickup", label: "Retiro en persona", value: true },
      buyerProtection("Mercado Pago"),
    ],
  },
  {
    id: "maximus",
    name: "Maximus Gaming",
    url: "https://www.maximus.com.ar",
    supported: true,
    legalName: null,
    address: "Florida 537 Local 379 (Galería Jardín), CABA · Depósito en Floresta",
    paymentMethods: ["Efectivo / Transferencia (10% off)", "Tarjeta de débito", "Tarjeta de crédito", "Mercado Pago"],
    shipping: ["Envíos por OCA a todo el país (excepto Tierra del Fuego)", "Retiro sin costo en Galería Jardín o Floresta"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: true, detail: "Galería Jardín, Microcentro" },
      { key: "pickup", label: "Retiro en persona", value: true },
      buyerProtection("Tarjeta de crédito, Mercado Pago"),
    ],
  },
  {
    id: "mexx",
    name: "Mexx",
    url: "https://www.mexx.com.ar",
    supported: true,
    legalName: null,
    address: null,
    paymentMethods: ["Efectivo", "Débito", "Crédito en 1 pago", "Transferencia", "Depósito", "Crédito en 12 cuotas"],
    shipping: ["Envíos a todo el país"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: null },
      { key: "pickup", label: "Retiro en persona", value: null },
      buyerProtection("Tarjeta de crédito, Mercado Pago"),
      {
        key: "complaints",
        label: "Resolución de reclamos públicos",
        value: false,
        detail: "TuQuejaSuma: 35% de reclamos resueltos (demoras, productos fallados)",
      },
    ],
  },
  {
    id: "gamingcity",
    name: "Gaming City",
    url: "https://www.gamingcity.com.ar",
    supported: true,
    legalName: null,
    address: "16 locales en CABA, GBA e interior",
    paymentMethods: ["Efectivo / Transferencia", "Tarjeta (3 cuotas sin interés)", "Mercado Pago"],
    shipping: ["Retiro en sucursal"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: true, detail: "16 sucursales" },
      { key: "pickup", label: "Retiro en persona", value: true },
      buyerProtection("Tarjeta de crédito, Mercado Pago"),
    ],
  },
  {
    id: "katech",
    name: "Katech",
    url: "https://katech.com.ar",
    supported: true,
    legalName: "PC Crafting S.R.L. (CUIT 30-71922266-4)",
    address: "Carlos Gardel 278, Lanús, Buenos Aires",
    paymentMethods: ["Transferencia", "Mercado Pago"],
    shipping: ["Retiro o despacho en 24/48 h hábiles"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: true, detail: "Lanús, lunes a viernes de 10 a 19" },
      { key: "pickup", label: "Retiro en persona", value: true },
      buyerProtection("Mercado Pago"),
      { key: "complaintsBook", label: "Libro de quejas online", value: true },
    ],
  },
  {
    id: "compugarden",
    name: "CompuGarden",
    url: "https://www.compugarden.com.ar",
    supported: true,
    legalName: null,
    address: null,
    paymentMethods: ["Depósito / Transferencia", "Tarjeta de crédito y débito", "Mercado Pago"],
    shipping: ["Envíos a todo el país", "Retiro en el local programado"],
    signals: [
      afip("Dice tener más de 22 años en tecnología"),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: true },
      { key: "pickup", label: "Retiro en persona", value: true },
      buyerProtection("Tarjeta de crédito, Mercado Pago"),
    ],
  },
  {
    id: "xtpc",
    name: "XT-PC",
    url: "https://www.xt-pc.com.ar",
    supported: true,
    legalName: null,
    address: null,
    paymentMethods: ["Débito / Transferencia / Efectivo en el local", "Tarjeta de crédito", "Mercado Pago"],
    shipping: ["Envío a domicilio", "Retiro programado o inmediato en el local"],
    signals: [
      afip(),
      withdrawal,
      { key: "physicalStore", label: "Local físico", value: true, detail: "Venta presencial" },
      { key: "pickup", label: "Retiro en persona", value: true },
      buyerProtection("Tarjeta de crédito, Mercado Pago"),
    ],
  },
];

export const storeProfiles: Record<StoreId, StoreProfile> = Object.fromEntries(
  PROFILES.map((p) => [p.id, score(p)]),
) as Record<StoreId, StoreProfile>;

/**
 * Riesgo según cómo pague el usuario. Aplica a cualquier tienda: es lo que
 * más cambia el riesgo real de una compra online.
 */
export const paymentRisk = [
  {
    method: "Transferencia / depósito",
    risk: "alto",
    note: "Suele ser el precio más bajo, pero no hay contracargo: si algo sale mal, dependés del reclamo a la tienda o a Defensa del Consumidor.",
  },
  {
    method: "Mercado Pago",
    risk: "bajo",
    note: "Pagando dentro de Mercado Pago podés abrir un reclamo si el producto no llega o no es el que compraste.",
  },
  {
    method: "Tarjeta de crédito",
    risk: "bajo",
    note: "Podés desconocer la compra ante el banco (contracargo) si la tienda no cumple.",
  },
] as const;
