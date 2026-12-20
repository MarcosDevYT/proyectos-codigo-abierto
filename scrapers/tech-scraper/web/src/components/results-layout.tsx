import { useMemo, useState, type ReactNode } from "react";
import { applyFilters, defaultFilters, facets as buildFacets, type Filters } from "@/lib/filters";
import type { RankedOffer } from "@/lib/types";
import { FiltersPanel, FiltersSheet, SortSelect } from "./filters-panel";

/** Estado de filtros de una pantalla de resultados. */
export function useFilteredOffers<T extends RankedOffer>(offers: T[]) {
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const facets = useMemo(() => buildFacets(offers), [offers]);
  const filtered = useMemo(() => applyFilters(offers, filters), [offers, filters]);
  return { filters, setFilters, facets, filtered };
}

interface Props {
  filters: Filters;
  setFilters: (f: Filters) => void;
  facets: ReturnType<typeof buildFacets>;
  /** Título + estado de tiendas, a la izquierda de los controles. */
  header: ReactNode;
  children: ReactNode;
}

/**
 * Resultados a todo el ancho: barra de filtros fija a la izquierda en
 * escritorio, botón + hoja en celular, y el contenido ocupando el resto.
 */
export function ResultsLayout({ filters, setFilters, facets, header, children }: Props) {
  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18.5rem_minmax(0,1fr)] xl:gap-8">
      {/* Estática: va con el flujo de la página, a su altura natural y sin
          scroll propio (antes era sticky con alto máximo y barra interna). */}
      <aside className="hidden self-start lg:block">
        <div className="rounded-3xl border border-border bg-card p-5">
          <FiltersPanel filters={filters} onChange={setFilters} facets={facets} />
        </div>
      </aside>

      <div className="min-w-0 space-y-6">
        {/* En celular se apila: título, estado de tiendas y abajo los controles a todo el ancho. */}
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">{header}</div>
          <div className="flex items-center gap-2 [&>*]:flex-1 md:[&>*]:flex-none">
            <FiltersSheet filters={filters} onChange={setFilters} facets={facets} />
            <SortSelect value={filters.sort} onChange={(sort) => setFilters({ ...filters, sort })} />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
