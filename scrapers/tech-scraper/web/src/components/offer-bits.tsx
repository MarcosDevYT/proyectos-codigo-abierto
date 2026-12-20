/** Piezas chicas reutilizadas en cards, destacados y modal. */

import { ArrowDownRight, ArrowUpRight, ImageOff, ShieldCheck, ShieldAlert, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatArs, storeLogo, storeName, timeAgo } from "@/lib/format";
import type { Offer, PriceChange } from "@/lib/types";

/** Ícono de la tienda. Decorativo: el nombre siempre va al lado. */
export function StoreLogo({ store, className }: { store: string; className?: string }) {
  const src = storeLogo(store);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      // Sin lazy: son 3 archivos de pocos KB que se repiten en toda la página.
      className={cn("size-5 shrink-0 rounded-md bg-white object-contain ring-1 ring-border", className)}
    />
  );
}

export function StoreName({ store, className }: { store: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <StoreLogo store={store} />
      <span className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">{storeName(store)}</span>
    </span>
  );
}

export function TrustBadge({ score, className }: { score: number; className?: string }) {
  const level = score >= 80 ? "alta" : score >= 60 ? "media" : "baja";
  const Icon = level === "alta" ? ShieldCheck : level === "media" ? Shield : ShieldAlert;
  return (
    <span
      title={`Confianza ${level} (${score}/100): heurística basada en señales verificables de la tienda.`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        level === "alta" && "bg-deal-soft text-deal-ink",
        level === "media" && "bg-pick-soft text-pick-ink",
        level === "baja" && "bg-destructive/10 text-destructive",
        className,
      )}
    >
      <Icon className="size-3" />
      {score}
    </span>
  );
}

export function PriceChangeBadge({ change }: { change: PriceChange | null | undefined }) {
  if (!change) return null;
  const down = change.diffPct < 0;
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <span
      title={`Antes ${formatArs(change.previous)} (${timeAgo(change.since)})`}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular",
        down ? "bg-deal-soft text-drop" : "bg-destructive/10 text-rise",
      )}
    >
      <Icon className="size-3" />
      {down ? "" : "+"}
      {change.diffPct}%
    </span>
  );
}

export function StockLabel({ inStock }: { inStock: boolean | null }) {
  const [label, dot, text] =
    inStock === null
      ? ["Stock sin informar", "bg-muted-foreground/50", "text-muted-foreground"]
      : inStock
        ? ["Con stock", "bg-deal-ink", "text-deal-ink"]
        : ["Sin stock", "bg-destructive", "text-destructive"];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", text)}>
      <span className={cn("size-1.5 rounded-full", dot, inStock && "animate-pulse")} />
      {label}
    </span>
  );
}

/** Precio principal (contado) con el de lista debajo. */
export function PriceBlock({ offer, size = "md" }: { offer: Offer; size?: "md" | "lg" }) {
  const main = offer.price.cash ?? offer.price.list;
  return (
    <div className="space-y-0.5">
      <div className="flex items-baseline gap-2">
        <span className={cn("font-black tabular tracking-tighter", size === "lg" ? "text-3xl md:text-4xl" : "text-xl")}>{formatArs(main)}</span>
        {offer.price.previous && offer.price.previous > (main ?? 0) && (
          <span className="text-sm text-muted-foreground line-through tabular">{formatArs(offer.price.previous)}</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {offer.price.cash ? "Transferencia / efectivo" : "Precio de lista"}
        {offer.price.cash && offer.price.list ? (
          <>
            {" · "}
            <span className="tabular">{formatArs(offer.price.list)}</span> con tarjeta
          </>
        ) : null}
      </p>
    </div>
  );
}

export function ProductImage({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center overflow-hidden rounded-2xl bg-white", className)}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" className="h-full w-full object-contain p-3" referrerPolicy="no-referrer" />
      ) : (
        <ImageOff className="size-6 text-neutral-300" aria-label="Sin imagen" />
      )}
    </div>
  );
}
