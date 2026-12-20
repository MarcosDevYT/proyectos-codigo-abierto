/** Tipos de la API (espejo de tech-scraper/api). */

export type StoreId = "compragamer" | "venex" | "maximus" | "mexx" | "gamingcity" | "katech" | "compugarden" | "xtpc";

export interface Price {
  cash: number | null;
  list: number | null;
  previous: number | null;
  currency: "ARS";
}

export interface PriceChange {
  previous: number;
  current: number;
  diffPct: number;
  since: string;
}

export interface Offer {
  id: string;
  store: StoreId;
  storeProductId: string;
  title: string;
  brand: string | null;
  url: string;
  image: string | null;
  price: Price;
  discountPct: number | null;
  onSale: boolean;
  inStock: boolean | null;
  used: boolean;
  maxInterestFree: number | null;
  warrantyMonths: number | null;
  partNumber: string | null;
}

export interface RankedOffer extends Offer {
  relevance: number;
  trustScore: number;
  bestPrice: number | null;
  /** Precio muy por debajo del resto: probable error de carga de la tienda. */
  priceSuspect?: boolean;
  /** Fabricante detectado en el título ("asus", "msi"...). */
  manufacturer?: string | null;
  /** Categoría detectada en el título. */
  category?: ProductCategory;
  /** Inconsistencias en los datos que publicó la tienda. */
  dataIssues?: ("cash_above_list" | "previous_not_higher")[];
  priceChange?: PriceChange | null;
}

export interface Match extends RankedOffer {
  verdict: "same" | "variant";
  reason: string;
  decidedBy: "rules" | "ai" | "fallback";
}

export interface InstallmentPlan {
  count: number;
  total: number;
  perInstallment: number;
  interestFree: boolean;
  method: string;
}

export interface ShippingInfo {
  nationwide: boolean | null;
  pickup: boolean | null;
  carriers: string[];
  notes: string[];
}

export interface TrustSignal {
  key: string;
  label: string;
  value: boolean | null;
  detail?: string;
}

export interface StoreProfile {
  id: StoreId;
  name: string;
  url: string;
  supported: boolean;
  blockedReason?: string;
  legalName: string | null;
  address: string | null;
  paymentMethods: string[];
  shipping: string[];
  signals: TrustSignal[];
  trustScore: number;
  trustLevel: "alta" | "media" | "baja";
  paused?: PauseInfo | null;
}

export interface PaymentRisk {
  method: string;
  risk: "alto" | "bajo";
  note: string;
}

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

export interface StoreHealth {
  id: StoreId;
  name: string;
  supported: boolean;
  requests: number;
  ok: number;
  errors: number;
  skipped: number;
  successRate: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  lastSuccessAt: string | null;
  lastError: { at: string; message: string; status?: number } | null;
  status: "ok" | "degraded" | "down" | "idle" | "paused";
  paused: PauseInfo | null;
}

export interface PauseInfo {
  until: string;
  status: 403 | 429;
  phase: "paused" | "probing";
  reason: string;
}

export interface StoreStatus {
  store: StoreId;
  ok: boolean;
  count: number;
  ms: number;
  error?: string;
  /** Pausa automática por un 403/429 reciente de la tienda. */
  paused?: PauseInfo;
}

export interface Highlights {
  bestPrice: RankedOffer | null;
  recommended: RankedOffer | null;
}

export interface SearchResult {
  query: string;
  total: number;
  offers: RankedOffer[];
  highlights: Highlights;
  stores: StoreStatus[];
  tookMs: number;
  historyId: number | null;
}

export interface OfferDetail extends Offer {
  installments: InstallmentPlan[];
  shipping: ShippingInfo;
  description: string | null;
  notes: string[];
  trust: StoreProfile;
  paymentRisk: PaymentRisk[];
}

export interface CompareResult {
  source: Omit<OfferDetail, "paymentRisk"> & { trustScore: number; bestPrice: number | null; priceChange?: PriceChange | null };
  specs: { category: string; manufacturer: string | null; model: string | null };
  query: string;
  same: Match[];
  variants: Match[];
  highlights: Highlights & {
    savings: { amount: number; pct: number } | null;
    cheapestVariant: Match | null;
  };
  stores: StoreStatus[];
  ai: {
    enabled: boolean;
    used: boolean;
    model: string;
    ms: number;
    decided: number;
    /** La IA sigue revisando los casos dudosos en segundo plano. */
    pending: boolean;
    ambiguous: number;
    error?: string;
  };
  paymentRisk: PaymentRisk[];
  tookMs: number;
  historyId: number | null;
}

export interface SearchSummary {
  id: number;
  kind: "search" | "compare";
  input: string;
  title: string | null;
  createdAt: string;
  lastRequestedAt: string;
  lastRunAt: string | null;
  runCount: number;
  lastBestPrice: number | null;
  lastBestStore: StoreId | null;
  lastResultCount: number | null;
  previousBestPrice: number | null;
  lowestBestPrice: number | null;
}

export interface SearchDetail extends SearchSummary {
  runs: {
    ranAt: string;
    trigger: "user" | "schedule";
    resultCount: number;
    bestPrice: number | null;
    bestOfferId: string | null;
    bestStore: StoreId | null;
  }[];
}

export interface PriceSnapshot {
  capturedAt: string;
  cash: number | null;
  list: number | null;
  inStock: boolean | null;
}
