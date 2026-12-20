import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExternalLink, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCompare } from "@/hooks/queries";
import { computeHighlights } from "@/lib/filters";
import type { CompareResult, Match, RankedOffer } from "@/lib/types";
import { SearchBox } from "@/components/search-box";
import { Highlights, SavingsBanner } from "@/components/highlights";
import { OfferCard, OfferGrid } from "@/components/offer-card";
import { StoreStatusBar } from "@/components/store-status";
import { EmptyState, ErrorState, ScrapingLoader } from "@/components/loading";
import { OfferDetailDialog } from "@/components/offer-detail-dialog";
import { PriceBlock, PriceChangeBadge, ProductImage, StockLabel, StoreName, TrustBadge } from "@/components/offer-bits";
import { ResultsLayout, useFilteredOffers } from "@/components/results-layout";

const STEPS = [
  "Leyendo el producto…",
  "Buscando el mismo modelo en 8 tiendas…",
  "Comparando fabricante, chip y versión…",
  "Ordenando por precio…",
];

export function ComparePage() {
  const [params] = useSearchParams();
  const url = params.get("url")?.trim() || null;
  const { data, error, isFetching, refetch } = useCompare(url);
  const [selected, setSelected] = useState<RankedOffer | null>(null);

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="mx-auto max-w-4xl">
        <SearchBox key={url ?? ""} initial={url ?? ""} />
      </div>

      {!url ? (
        <EmptyState title="Pegá el link de un producto">Lo buscamos en todas las tiendas y te mostramos dónde está más barato.</EmptyState>
      ) : isFetching && !data ? (
        <ScrapingLoader steps={STEPS} />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : data ? (
        <CompareView data={data} onSelect={setSelected} />
      ) : null}

      <OfferDetailDialog offer={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function CompareView({ data, onSelect }: { data: CompareResult; onSelect: (o: RankedOffer) => void }) {
  const { source } = data;
  const sourceAsOffer = useMemo<RankedOffer>(() => ({ ...source, relevance: 1 }), [source]);
  const all = useMemo<Match[]>(() => [...data.same, ...data.variants], [data.same, data.variants]);
  const { filters, setFilters, facets, filtered } = useFilteredOffers(all);
  const same = useMemo(() => filtered.filter((m) => m.verdict === "same"), [filtered]);
  const variants = useMemo(() => filtered.filter((m) => m.verdict === "variant"), [filtered]);

  // Destacados y ahorro sobre lo filtrado: el original también compite.
  const highlights = useMemo(() => computeHighlights([sourceAsOffer, ...same]), [sourceAsOffer, same]);
  const best = highlights.bestPrice;
  const savings =
    best && best.id !== source.id && best.bestPrice && source.bestPrice && best.bestPrice < source.bestPrice
      ? { amount: Math.round(source.bestPrice - best.bestPrice), pct: Math.round((1 - best.bestPrice / source.bestPrice) * 100) }
      : null;
  const sourceIsBest = best?.id === source.id;

  const header = (
    <>
      <p className="text-[11px] font-bold uppercase tracking-widest text-deal-ink">Comparación</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <StoreStatusBar stores={data.stores} tookMs={data.tookMs} />
        <AiNote ai={data.ai} />
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      <section className="relative flex animate-rise-in flex-col gap-5 overflow-hidden rounded-3xl border border-border bg-card p-4 sm:flex-row sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -left-20 -top-28 size-72 rounded-full bg-secondary/20 blur-3xl" />
        <ProductImage src={source.image} alt={source.title} className="relative aspect-square w-full shrink-0 sm:w-36 lg:w-44" />
        <div className="relative flex min-w-0 flex-1 flex-col gap-3">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">El producto que pegaste</p>
          <div className="flex flex-wrap items-center gap-2">
            <StoreName store={source.store} />
            <TrustBadge score={source.trustScore} />
            <PriceChangeBadge change={source.priceChange} />
          </div>
          <h1 className="text-xl font-black leading-tight tracking-tight md:text-2xl xl:text-3xl">{source.title}</h1>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1.5">
              <PriceBlock offer={source} size="lg" />
              <StockLabel inStock={source.inStock} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onSelect(sourceAsOffer)}>
                Ver detalle
              </Button>
              <Button variant="ghost" asChild>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  Abrir <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <ResultsLayout filters={filters} setFilters={setFilters} facets={facets} header={header}>
        {savings && <SavingsBanner {...savings} />}
        {sourceIsBest && same.length > 0 && (
          <div className="rounded-3xl border border-border bg-card px-5 py-4 text-sm">
            El link que pegaste ya es el precio más bajo para este producto entre las tiendas que consultamos.
          </div>
        )}

        <Highlights highlights={highlights} onSelect={onSelect} />

        <section className="space-y-4">
          <h2 className="text-xl font-black tracking-tight md:text-2xl">
            Mismo producto en otras publicaciones <span className="text-muted-foreground tabular">({same.length})</span>
          </h2>
          {same.length ? (
            <OfferGrid>
              {same.map((m, i) => (
                <OfferCard key={m.id} offer={m} onSelect={onSelect} showReason index={i} />
              ))}
            </OfferGrid>
          ) : (
            <EmptyState title="No lo encontramos exacto en otra tienda">
              {variants.length ? "Abajo hay alternativas con el mismo chip o modelo base." : "Probá buscando el modelo por texto."}
            </EmptyState>
          )}
        </section>

        {variants.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-black tracking-tight md:text-2xl">
                Alternativas <span className="text-muted-foreground tabular">({variants.length})</span>
              </h2>
              <p className="text-sm text-muted-foreground">Mismo chip o modelo base, pero otra versión, edición o fabricante.</p>
            </div>
            <OfferGrid>
              {variants.map((m, i) => (
                <OfferCard key={m.id} offer={m} onSelect={onSelect} showReason index={i} />
              ))}
            </OfferGrid>
          </section>
        )}
      </ResultsLayout>
    </div>
  );
}

function AiNote({ ai }: { ai: CompareResult["ai"] }) {
  if (!ai.enabled) return null;
  if (ai.pending) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-pick-soft px-3 py-1 text-xs font-medium text-pick-ink" aria-live="polite">
        <Loader2 className="size-3.5 animate-spin" />
        La IA está revisando {ai.ambiguous} caso{ai.ambiguous === 1 ? "" : "s"} dudoso{ai.ambiguous === 1 ? "" : "s"}…
      </span>
    );
  }
  if (ai.error) {
    return (
      <span className="text-xs text-muted-foreground" title={ai.error}>
        IA no disponible: los casos dudosos se muestran como alternativas.
      </span>
    );
  }
  if (!ai.decided) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-pick-soft px-3 py-1 text-xs font-medium text-pick-ink">
      <Sparkles className="size-3.5" />
      La IA resolvió {ai.decided} caso{ai.decided === 1 ? "" : "s"} dudoso{ai.decided === 1 ? "" : "s"}
    </span>
  );
}
