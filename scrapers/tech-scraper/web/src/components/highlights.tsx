/**
 * Las dos cards destacadas: "Mejor precio" (lima) y "Recomendada" (celeste).
 * Si son la misma oferta se muestra una sola card con las dos etiquetas.
 */

import { Award, BadgeDollarSign, ExternalLink, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatArs } from "@/lib/format";
import type { Highlights as HighlightsType, RankedOffer } from "@/lib/types";
import { PriceBlock, PriceChangeBadge, ProductImage, StockLabel, StoreName, TrustBadge } from "./offer-bits";

type Kind = "deal" | "pick";

const LABELS: Record<Kind, { title: string; hint: string; Icon: typeof Award }> = {
  deal: { title: "Mejor precio", hint: "El contado más barato entre los nuevos con stock.", Icon: BadgeDollarSign },
  pick: {
    title: "Recomendada",
    hint: "Equilibrio entre precio, confianza de la tienda y cuotas sin interés.",
    Icon: Award,
  },
};

function HighlightCard({ offer, kinds, onSelect }: { offer: RankedOffer; kinds: Kind[]; onSelect: (o: RankedOffer) => void }) {
  const primary = kinds[0]!;
  const both = kinds.length > 1;
  return (
    <article
      className={cn(
        "group relative flex animate-rise-in flex-col gap-5 rounded-3xl border-2 bg-card p-4 pt-7 sm:flex-row sm:p-6 sm:pt-8",
        both ? "border-transparent [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(120deg,var(--secondary),var(--primary))_border-box]" : primary === "deal" ? "border-primary" : "border-secondary",
      )}
    >
      {/* Brillo de fondo del color del destacado. Va en su propia capa con
          overflow-hidden: si lo recortara la card, también cortaría las
          etiquetas que sobresalen por arriba. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[calc(1.75rem-2px)]">
        <div
          className={cn(
            "absolute -right-24 -top-24 size-64 rounded-full opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-40",
            primary === "deal" ? "bg-primary" : "bg-secondary",
          )}
        />
      </div>

      <div className="absolute left-4 top-0 flex -translate-y-1/2 gap-1.5 sm:left-6">
        {kinds.map((k) => {
          const { title, hint, Icon } = LABELS[k];
          return (
            <span
              key={k}
              title={hint}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-black uppercase tracking-widest text-black shadow-lg",
                k === "deal" ? "bg-primary shadow-primary/30" : "bg-secondary shadow-secondary/30",
              )}
            >
              <Icon className="size-3.5" />
              {title}
            </span>
          );
        })}
      </div>

      <ProductImage src={offer.image} alt={offer.title} className="relative aspect-square w-full shrink-0 sm:w-40 xl:w-44" />

      <div className="relative flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StoreName store={offer.store} />
          <TrustBadge score={offer.trustScore} />
          <PriceChangeBadge change={offer.priceChange} />
        </div>
        <p className="line-clamp-2 text-base font-bold leading-snug md:text-lg">{offer.title}</p>
        <PriceBlock offer={offer} size="lg" />
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <StockLabel inStock={offer.inStock} />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onSelect(offer)}>
              Ver detalle
            </Button>
            <Button size="sm" variant={both ? "gradient" : primary === "deal" ? "default" : "secondary"} asChild>
              <a href={offer.url} target="_blank" rel="noopener noreferrer">
                Ir a la tienda <ExternalLink className="size-3.5" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function Highlights({ highlights, onSelect }: { highlights: HighlightsType; onSelect: (o: RankedOffer) => void }) {
  const { bestPrice, recommended } = highlights;
  if (!bestPrice && !recommended) return null;

  if (bestPrice && recommended && bestPrice.id === recommended.id) {
    return (
      <div className="pt-3">
        <HighlightCard offer={bestPrice} kinds={["deal", "pick"]} onSelect={onSelect} />
      </div>
    );
  }

  return (
    <div className="grid gap-x-4 gap-y-7 pt-3 xl:grid-cols-2">
      {bestPrice && <HighlightCard offer={bestPrice} kinds={["deal"]} onSelect={onSelect} />}
      {recommended && <HighlightCard offer={recommended} kinds={["pick"]} onSelect={onSelect} />}
    </div>
  );
}

export function SavingsBanner({ amount, pct }: { amount: number; pct: number }) {
  return (
    <div className="flex animate-rise-in items-center gap-3 rounded-3xl bg-primary px-5 py-4 text-black shadow-xl shadow-primary/20">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-black text-primary">
        <PiggyBank className="size-5" />
      </span>
      <p className="text-sm md:text-base">
        Encontramos el mismo producto <strong className="font-black tabular">{formatArs(amount)}</strong> más barato
        {pct > 0 ? <> ({pct}% menos)</> : null} que en el link que pegaste.
      </p>
    </div>
  );
}
