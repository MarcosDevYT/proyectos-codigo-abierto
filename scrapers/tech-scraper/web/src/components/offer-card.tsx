import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, CreditCard, Recycle, Sparkles, Tag, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Match, RankedOffer } from "@/lib/types";
import { PriceBlock, PriceChangeBadge, ProductImage, StockLabel, StoreName, TrustBadge } from "./offer-bits";

interface Props {
  offer: RankedOffer | Match;
  onSelect: (offer: RankedOffer) => void;
  /** Muestra por qué se considera mismo producto / variante. */
  showReason?: boolean;
  /** Posición en la grilla: escalona la animación de entrada. */
  index?: number;
}

function Pill({ className, children, title }: { className: string; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm", className)}>
      {children}
    </span>
  );
}

export function OfferCard({ offer, onSelect, showReason, index = 0 }: Props) {
  const outOfStock = offer.inStock === false;
  const reason = showReason && "reason" in offer ? offer : null;

  return (
    <button
      type="button"
      onClick={() => onSelect(offer)}
      style={{ "--i": index } as CSSProperties}
      className={cn(
        "group relative flex h-full flex-col gap-3 rounded-3xl border border-border bg-card p-3 text-left transition-all duration-300",
        "hover:-translate-y-1 hover:border-primary/70 hover:shadow-xl hover:shadow-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        outOfStock && "opacity-55 saturate-50",
      )}
    >
      <div className="relative overflow-hidden rounded-2xl">
        <ProductImage
          src={offer.image}
          alt={offer.title}
          className="aspect-[4/3] w-full rounded-2xl transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {offer.discountPct ? (
            <Pill className="bg-primary text-black">
              <Tag className="size-3" />-{offer.discountPct}%
            </Pill>
          ) : null}
          {offer.used && (
            <Pill className="bg-foreground text-background">
              <Recycle className="size-3" />
              Usado / outlet
            </Pill>
          )}
          {offer.priceSuspect && (
            <Pill
              className="bg-amber-300 text-black"
              title="Mucho más barato que el resto: probablemente un error de carga de la tienda. Confirmalo antes de comprar."
            >
              <TriangleAlert className="size-3" />
              Precio a confirmar
            </Pill>
          )}
        </div>
        <span className="absolute right-2 top-2 flex size-8 translate-y-1 items-center justify-center rounded-full bg-black/80 text-white opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="size-4" />
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <StoreName store={offer.store} />
        <div className="flex shrink-0 items-center gap-1">
          <PriceChangeBadge change={offer.priceChange} />
          <TrustBadge score={offer.trustScore} />
        </div>
      </div>

      <p className="line-clamp-2 min-h-[2.6rem] px-1 text-sm font-semibold leading-snug">{offer.title}</p>

      <div className="mt-auto space-y-2.5 px-1 pb-1">
        <PriceBlock offer={offer} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StockLabel inStock={offer.inStock} />
          {offer.maxInterestFree ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-pick-soft px-2 py-0.5 text-[11px] font-semibold text-pick-ink">
              <CreditCard className="size-3" />
              {offer.maxInterestFree} sin interés
            </span>
          ) : null}
        </div>
        {reason && (
          <p className="rounded-2xl bg-muted px-3 py-2 text-[11px] leading-snug text-muted-foreground">
            {reason.decidedBy === "ai" && <Sparkles className="mr-1 inline size-3 text-pick-ink" />}
            {reason.reason}
          </p>
        )}
      </div>
    </button>
  );
}

/**
 * Grilla con container queries: las columnas dependen del ancho disponible
 * (con o sin barra de filtros), no del de la ventana. 1 columna en celular,
 * hasta 6 en monitores anchos.
 */
export function OfferGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="@container">
      <div
        className={cn(
          "stagger grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5 @[96rem]:grid-cols-6 md:gap-4",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
