/**
 * Panel de filtros. En escritorio va como barra lateral fija; en el celular
 * se abre como hoja desde abajo (FiltersSheet). Mismo contenido en los dos.
 */

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { activeCount, brandLabel, CATEGORY_LABELS, defaultFilters, saveExcludedStores, SORT_LABELS, type FacetOption, type Filters, type SortKey } from "@/lib/filters";
import { formatArs, storeName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StoreId } from "@/lib/types";
import { StoreLogo } from "./offer-bits";

interface Facets {
  brands: FacetOption[];
  categories: FacetOption[];
  stores: FacetOption<StoreId>[];
  priceRange: { min: number; max: number } | null;
}

interface PanelProps {
  filters: Filters;
  onChange: (next: Filters) => void;
  facets: Facets;
}

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-border/70 pb-5 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={hint}
      className="flex w-full items-center justify-between gap-3 rounded-xl py-1.5 text-left text-sm transition hover:text-foreground"
    >
      <span className={cn(checked ? "text-foreground" : "text-muted-foreground")}>{label}</span>
      <span
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200",
          checked ? "bg-primary" : "bg-input",
        )}
      >
        <span
          className={cn(
            "absolute top-1 left-1 size-4 rounded-full bg-white shadow transition-transform duration-200 dark:bg-black",
            checked && "translate-x-5 dark:bg-black",
          )}
        />
      </span>
    </button>
  );
}

/** Input de precio: muestra miles con punto, guarda el número. */
function PriceInput({ value, placeholder, onChange, label }: { value: number | null; placeholder: string; onChange: (v: number | null) => void; label: string }) {
  const [text, setText] = useState(value === null ? "" : value.toLocaleString("es-AR"));
  return (
    <label className="flex-1 space-y-1">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="flex items-center rounded-full border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring/50">
        <span className="text-sm text-muted-foreground">$</span>
        <input
          inputMode="numeric"
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "");
            setText(digits ? Number(digits).toLocaleString("es-AR") : "");
            onChange(digits ? Number(digits) : null);
          }}
          className="h-9 w-full min-w-0 bg-transparent px-1.5 text-sm tabular outline-none placeholder:text-muted-foreground/70"
        />
      </span>
    </label>
  );
}

export function FiltersPanel({ filters, onChange, facets }: PanelProps) {
  const [showAllBrands, setShowAllBrands] = useState(false);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  const toggleStore = (store: StoreId) => {
    const excluded = filters.excludedStores.includes(store)
      ? filters.excludedStores.filter((s) => s !== store)
      : [...filters.excludedStores, store];
    saveExcludedStores(excluded);
    set({ excludedStores: excluded });
  };
  const toggleCategory = (category: string) =>
    set({
      categories: filters.categories.includes(category)
        ? filters.categories.filter((c) => c !== category)
        : [...filters.categories, category],
    });
  const toggleBrand = (brand: string) =>
    set({ brands: filters.brands.includes(brand) ? filters.brands.filter((b) => b !== brand) : [...filters.brands, brand] });

  const brands = showAllBrands ? facets.brands : facets.brands.slice(0, 10);
  const reset = () => {
    saveExcludedStores([]);
    onChange({ ...defaultFilters(), excludedStores: [], sort: filters.sort });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold tracking-tight">Filtros</h2>
        {activeCount(filters) > 0 && (
          <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
            <RotateCcw className="size-3.5" />
            Limpiar
          </button>
        )}
      </div>

      <Section title="Precio">
        <div className="flex gap-2">
          <PriceInput
            label="Desde"
            value={filters.priceMin}
            placeholder={facets.priceRange ? formatArs(facets.priceRange.min).replace("$", "").trim() : "0"}
            onChange={(v) => set({ priceMin: v })}
          />
          <PriceInput
            label="Hasta"
            value={filters.priceMax}
            placeholder={facets.priceRange ? formatArs(facets.priceRange.max).replace("$", "").trim() : "—"}
            onChange={(v) => set({ priceMax: v })}
          />
        </div>
      </Section>

      <Section title="Tiendas" action={<span className="text-[11px] text-muted-foreground">tocá para excluir</span>}>
        <ul className="space-y-1">
          {facets.stores.map(({ value, count }) => {
            const included = !filters.excludedStores.includes(value);
            return (
              <li key={value}>
                <button
                  type="button"
                  aria-pressed={included}
                  onClick={() => toggleStore(value)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-2xl px-2 py-1.5 text-sm transition",
                    included ? "hover:bg-muted" : "opacity-45 hover:opacity-70",
                  )}
                >
                  <StoreLogo store={value} className="size-6 rounded-lg" />
                  <span className={cn("flex-1 truncate text-left", !included && "line-through")}>{storeName(value)}</span>
                  <span className="text-xs text-muted-foreground tabular">{count}</span>
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border transition",
                      included ? "border-primary bg-primary text-black" : "border-input",
                    )}
                  >
                    {included ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3 text-muted-foreground" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Section>

      {facets.categories.length > 1 && (
        <Section title="Categoría">
          <div className="flex flex-wrap gap-1.5">
            {facets.categories.map(({ value, count }) => {
              const active = filters.categories.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    active
                      ? "border-primary bg-primary text-black shadow-md shadow-primary/20"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {CATEGORY_LABELS[value] ?? value}
                  <span className={cn("tabular", active ? "text-black/60" : "text-muted-foreground/70")}>{count}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {facets.brands.length > 1 && (
        <Section title="Marca">
          <div className="flex flex-wrap gap-1.5">
            {brands.map(({ value, count }) => {
              const active = filters.brands.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleBrand(value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    active
                      ? "border-primary bg-primary text-black shadow-md shadow-primary/20"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {brandLabel(value)}
                  <span className={cn("tabular", active ? "text-black/60" : "text-muted-foreground/70")}>{count}</span>
                </button>
              );
            })}
          </div>
          {facets.brands.length > 10 && (
            <button type="button" onClick={() => setShowAllBrands((v) => !v)} className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {showAllBrands ? "Ver menos" : `Ver las ${facets.brands.length}`}
            </button>
          )}
        </Section>
      )}

      <Section title="Mostrar">
        <div className="space-y-0.5">
          <Toggle label="Sólo con stock" checked={filters.onlyInStock} onChange={(v) => set({ onlyInStock: v })} />
          <Toggle label="Con cuotas sin interés" checked={filters.onlyInterestFree} onChange={(v) => set({ onlyInterestFree: v })} />
          <Toggle label="Ocultar usados y outlet" checked={filters.hideUsed} onChange={(v) => set({ hideUsed: v })} />
          <Toggle
            label="Ocultar combos y PCs armadas"
            checked={filters.hideBundles}
            onChange={(v) => set({ hideBundles: v })}
            hint="Kits, combos, PCs y notebooks que incluyen el producto"
          />
        </div>
      </Section>
    </div>
  );
}

/** Botón + hoja de filtros para pantallas chicas. */
export function FiltersSheet(props: PanelProps) {
  const count = activeCount(props.filters);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="lg:hidden">
          <SlidersHorizontal />
          Filtros
          {count > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-black tabular">{count}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="top-auto bottom-0 max-h-[88dvh] max-w-full translate-y-0 overflow-y-auto rounded-b-none sm:max-w-full data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100">
        <DialogTitle className="sr-only">Filtros</DialogTitle>
        <DialogDescription className="sr-only">Filtrá los resultados por precio, tienda, marca y disponibilidad.</DialogDescription>
        <FiltersPanel {...props} />
      </DialogContent>
    </Dialog>
  );
}

export function SortSelect({ value, onChange }: { value: SortKey; onChange: (v: SortKey) => void }) {
  return (
    <label className="relative inline-flex items-center gap-2 text-sm">
      <span className="hidden text-muted-foreground lg:inline">Ordenar</span>
      {/* appearance-none + chevron propio: la flecha nativa se comía el texto en celular. */}
      <ChevronDown className="pointer-events-none absolute right-3.5 size-4 text-muted-foreground" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="h-10 w-full cursor-pointer appearance-none rounded-full border border-input bg-card pl-4 pr-10 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50 md:w-auto"
      >
        {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
          <option key={k} value={k}>
            {SORT_LABELS[k]}
          </option>
        ))}
      </select>
    </label>
  );
}
