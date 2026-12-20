/**
 * Modal de detalle de una oferta: precios, cuotas, envío, garantía, confianza
 * de la tienda, riesgo según el medio de pago e historial de precio.
 */

import { useMemo } from "react";
import { Check, ExternalLink, HelpCircle, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOfferDetail, useOfferHistory } from "@/hooks/queries";
import { formatArs, storeName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InstallmentPlan, OfferDetail, RankedOffer } from "@/lib/types";
import { PriceBlock, ProductImage, StockLabel, StoreName, TrustBadge } from "./offer-bits";
import { PriceChart } from "./price-chart";

export function OfferDetailDialog({ offer, onClose }: { offer: RankedOffer | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(offer)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {offer && <DetailBody offer={offer} />}
      </DialogContent>
    </Dialog>
  );
}

function DetailBody({ offer }: { offer: RankedOffer }) {
  const { data: detail, isLoading, error } = useOfferDetail(offer.url);
  const { data: history } = useOfferHistory(offer.id);

  // Mientras carga el detalle mostramos lo que ya sabemos del listado.
  const shown = detail ?? offer;

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2">
          <StoreName store={offer.store} />
          <TrustBadge score={detail?.trust.trustScore ?? offer.trustScore} />
        </div>
        <DialogTitle className="text-left leading-snug">{shown.title}</DialogTitle>
        <DialogDescription className="sr-only">Detalle del producto en {storeName(offer.store)}</DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4 sm:flex-row">
        <ProductImage src={shown.image} alt={shown.title} className="aspect-square w-full shrink-0 sm:w-40" />
        <div className="flex flex-1 flex-col gap-3">
          <PriceBlock offer={shown} size="lg" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <StockLabel inStock={shown.inStock} />
            {shown.warrantyMonths ? <span className="text-xs text-muted-foreground">Garantía {shown.warrantyMonths} meses</span> : null}
            {shown.partNumber ? <span className="text-xs text-muted-foreground">Código {shown.partNumber}</span> : null}
          </div>
          <Button asChild className="mt-auto w-full sm:w-auto">
            <a href={offer.url} target="_blank" rel="noopener noreferrer">
              Ir a {storeName(offer.store)} <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>
      </div>

      {error ? (
        <p className="rounded-lg bg-destructive/10 p-3 text-sm">No pudimos leer el detalle: {error.message}</p>
      ) : isLoading || !detail ? (
        <div className="space-y-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <Tabs defaultValue="cuotas" className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="cuotas">Cuotas</TabsTrigger>
            <TabsTrigger value="envio">Envío</TabsTrigger>
            <TabsTrigger value="confianza">Confianza</TabsTrigger>
            <TabsTrigger value="historial">Precio</TabsTrigger>
          </TabsList>
          <TabsContent value="cuotas" className="pt-2">
            <Installments detail={detail} />
          </TabsContent>
          <TabsContent value="envio" className="pt-2">
            <Shipping detail={detail} />
          </TabsContent>
          <TabsContent value="confianza" className="pt-2">
            <Trust detail={detail} />
          </TabsContent>
          <TabsContent value="historial" className="pt-2">
            <PriceChart
              points={(history?.snapshots ?? [])
                .filter((s) => (s.cash ?? s.list) !== null)
                .map((s) => ({ date: s.capturedAt, value: (s.cash ?? s.list)! }))}
            />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}

function Installments({ detail }: { detail: OfferDetail }) {
  const byMethod = useMemo(() => {
    const map = new Map<string, InstallmentPlan[]>();
    for (const p of detail.installments) map.set(p.method, [...(map.get(p.method) ?? []), p]);
    return [...map.entries()];
  }, [detail.installments]);

  if (byMethod.length === 0) {
    return (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>La tienda no publica la tabla de cuotas en la ficha.</p>
        {detail.notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {byMethod.map(([method, plans]) => (
        <div key={method} className="space-y-1.5">
          <h4 className="text-sm font-medium">{method}</h4>
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm tabular">
              <tbody>
                {plans.map((p) => (
                  <tr key={p.count} className="border-b last:border-0">
                    <td className="px-3 py-1.5">
                      {p.count} {p.count === 1 ? "pago" : "cuotas"}
                    </td>
                    <td className="px-3 py-1.5 text-right">{p.count > 1 ? `${formatArs(p.perInstallment)} c/u` : ""}</td>
                    <td className="px-3 py-1.5 text-right font-medium">{formatArs(p.total)}</td>
                    <td className="w-28 px-3 py-1.5 text-right">
                      {p.interestFree ? (
                        <span className="text-xs font-medium text-deal-ink">Sin interés</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          +{Math.round((p.total / (detail.price.list ?? p.total) - 1) * 1000) / 10}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {detail.notes.map((n) => (
        <p key={n} className="text-xs text-muted-foreground">
          {n}
        </p>
      ))}
      <p className="text-xs text-muted-foreground">
        Planes generales de la tienda; algunos bancos tienen promociones propias que no figuran acá.
      </p>
    </div>
  );
}

function YesNo({ value }: { value: boolean | null }) {
  if (value === null) return <HelpCircle className="size-4 shrink-0 text-muted-foreground" aria-label="Sin confirmar" />;
  return value ? (
    <Check className="size-4 shrink-0 text-deal-ink" aria-label="Sí" />
  ) : (
    <X className="size-4 shrink-0 text-destructive" aria-label="No" />
  );
}

function Shipping({ detail }: { detail: OfferDetail }) {
  const { shipping, trust } = detail;
  return (
    <div className="space-y-3 text-sm">
      <ul className="space-y-1.5">
        <li className="flex items-center gap-2">
          <YesNo value={shipping.nationwide} /> Envíos a todo el país
        </li>
        <li className="flex items-center gap-2">
          <YesNo value={shipping.pickup} /> Retiro en persona
        </li>
      </ul>
      {shipping.carriers.length > 0 && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Truck className="size-4" /> {shipping.carriers.join(", ")}
        </p>
      )}
      {trust.address && <p className="text-muted-foreground">Local: {trust.address}</p>}
      {[...new Set([...shipping.notes, ...trust.shipping])]
        // "Envíos a todo el país" ya está en la lista de arriba.
        .filter((n) => !(shipping.nationwide !== null && /^env[ií]os a todo el pa[ií]s$/i.test(n)))
        .map((n) => (
        <p key={n} className="text-xs text-muted-foreground">
          {n}
        </p>
      ))}
    </div>
  );
}

function Trust({ detail }: { detail: OfferDetail }) {
  const { trust, paymentRisk } = detail;
  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-medium">Confianza {trust.trustLevel}</span>
          <span className="tabular text-muted-foreground">{trust.trustScore}/100</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full", trust.trustScore >= 80 ? "bg-deal" : trust.trustScore >= 60 ? "bg-pick" : "bg-destructive")}
            style={{ width: `${trust.trustScore}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Heurística propia con señales que verificamos en el sitio de la tienda; no es una calificación oficial.
        </p>
      </div>

      <ul className="space-y-1.5">
        {trust.signals.map((s) => (
          <li key={s.key} className="flex items-start gap-2">
            <YesNo value={s.value} />
            <span>
              {s.label}
              {s.detail && <span className="text-muted-foreground"> · {s.detail}</span>}
            </span>
          </li>
        ))}
      </ul>

      {trust.legalName && <p className="text-xs text-muted-foreground">Razón social: {trust.legalName}</p>}

      <div className="space-y-2">
        <h4 className="font-medium">Riesgo según cómo pagues</h4>
        {paymentRisk.map((r) => (
          <div key={r.method} className="rounded-lg border p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{r.method}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  r.risk === "alto" ? "bg-destructive/10 text-destructive" : "bg-deal-soft text-deal-ink",
                )}
              >
                Riesgo {r.risk}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>
          </div>
        ))}
        {trust.paymentMethods.length > 0 && (
          <p className="text-xs text-muted-foreground">Esta tienda acepta: {trust.paymentMethods.join(", ")}.</p>
        )}
      </div>
    </div>
  );
}
