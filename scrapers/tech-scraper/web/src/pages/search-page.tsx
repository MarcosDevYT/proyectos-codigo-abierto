import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FilterX } from "lucide-react";
import { useSearch } from "@/hooks/queries";
import { computeHighlights, defaultFilters } from "@/lib/filters";
import type { RankedOffer, SearchResult } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { SearchBox } from "@/components/search-box";
import { Highlights } from "@/components/highlights";
import { OfferCard, OfferGrid } from "@/components/offer-card";
import { StoreStatusBar } from "@/components/store-status";
import { EmptyState, ErrorState, ScrapingLoader } from "@/components/loading";
import { OfferDetailDialog } from "@/components/offer-detail-dialog";
import { ResultsLayout, useFilteredOffers } from "@/components/results-layout";

const STEPS = [
  "Consultando 8 tiendas en paralelo…",
  "Recorriendo las categorías de Venex…",
  "Leyendo las fichas de Maximus…",
  "Filtrando y ordenando por precio…",
];

export function SearchPage() {
  const [params] = useSearchParams();
  const q = params.get("q")?.trim() || null;
  const { data, error, isFetching, refetch } = useSearch(q);
  const [selected, setSelected] = useState<RankedOffer | null>(null);

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="mx-auto max-w-4xl">
        <SearchBox key={q ?? ""} initial={q ?? ""} />
      </div>

      {!q ? (
        <EmptyState title="Buscá un producto o pegá un link">Por ejemplo “rtx 5060”, “ryzen 5 5600” o “monitor 27”.</EmptyState>
      ) : isFetching && !data ? (
        <ScrapingLoader steps={STEPS} />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : data ? (
        <Results data={data} onSelect={setSelected} />
      ) : null}

      <OfferDetailDialog offer={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function Results({ data, onSelect }: { data: SearchResult; onSelect: (o: RankedOffer) => void }) {
  const { filters, setFilters, facets, filtered } = useFilteredOffers(data.offers);
  const highlights = useMemo(() => computeHighlights(filtered), [filtered]);

  const header = (
    <>
      <h1 className="text-2xl font-black tracking-tight md:text-3xl xl:text-4xl">
        <span className="tabular">{filtered.length}</span>
        {filtered.length !== data.total && <span className="text-muted-foreground"> de {data.total}</span>} resultado
        {data.total === 1 ? "" : "s"} para <span className="text-deal-ink">“{data.query}”</span>
      </h1>
      <StoreStatusBar stores={data.stores} tookMs={data.tookMs} />
    </>
  );

  return (
    <ResultsLayout filters={filters} setFilters={setFilters} facets={facets} header={header}>
      {data.total === 0 ? (
        <EmptyState title="No encontramos productos que coincidan">
          Probá con el modelo exacto (ej. “rtx 5060”, “ryzen 5 5600”) o pegá el link de un producto.
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState title="Ningún resultado con estos filtros">
          <Button variant="outline" size="sm" className="mt-2" onClick={() => setFilters({ ...defaultFilters(), excludedStores: [] })}>
            <FilterX />
            Limpiar filtros
          </Button>
        </EmptyState>
      ) : (
        <>
          <Highlights highlights={highlights} onSelect={onSelect} />
          <section className="space-y-4">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Todos los resultados</h2>
            <OfferGrid>
              {filtered.map((offer, i) => (
                <OfferCard key={offer.id} offer={offer} onSelect={onSelect} index={i} />
              ))}
            </OfferGrid>
          </section>
        </>
      )}
    </ResultsLayout>
  );
}
