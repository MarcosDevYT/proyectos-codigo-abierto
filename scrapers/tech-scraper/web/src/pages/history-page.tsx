import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowDownRight, ArrowUpRight, ChevronDown, Link2, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDeleteHistory, useHistory, useHistoryDetail, useRefreshHistory } from "@/hooks/queries";
import { formatArs, storeName, timeAgo } from "@/lib/format";
import { StoreLogo } from "@/components/offer-bits";
import { cn } from "@/lib/utils";
import type { SearchSummary } from "@/lib/types";
import { EmptyState, ErrorState } from "@/components/loading";
import { PriceChart } from "@/components/price-chart";
import { Skeleton } from "@/components/ui/skeleton";

export function HistoryPage() {
  const { data, error, isLoading, refetch } = useHistory(50);

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="space-y-2 pt-2 md:pt-6">
        <p className="text-[11px] font-bold uppercase tracking-widest text-deal-ink">Seguimiento de precios</p>
        <h1 className="text-4xl font-black tracking-tighter md:text-6xl">Historial</h1>
        <p className="max-w-2xl text-muted-foreground md:text-lg">
          Tus búsquedas y comparaciones. Se vuelven a consultar solas cada pocas horas para seguir el precio.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-3xl" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !data?.searches.length ? (
        <EmptyState title="Todavía no hay consultas">
          <Link to="/" className="underline underline-offset-4">
            Hacé tu primera búsqueda
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-px overflow-hidden rounded-3xl border border-border bg-border xl:grid-cols-2">
          {data.searches.map((s) => (
            <HistoryRow key={s.id} item={s} />
          ))}
        </div>
      )}
    </div>
  );
}

function linkFor(item: SearchSummary) {
  return item.kind === "compare" ? `/comparar?url=${encodeURIComponent(item.input)}` : `/buscar?q=${encodeURIComponent(item.input)}`;
}

function Trend({ current, previous }: { current: number | null; previous: number | null }) {
  if (!current || !previous || current === previous) return null;
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  const down = pct < 0;
  const Icon = down ? ArrowDownRight : ArrowUpRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold tabular", down ? "text-drop" : "text-rise")}>
      <Icon className="size-3" />
      {down ? "" : "+"}
      {pct}%
    </span>
  );
}

/** Fila del historial. `compact` es la versión de la home: sin acciones ni gráfico. */
export function HistoryRow({ item, compact }: { item: SearchSummary; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const refresh = useRefreshHistory();
  const remove = useDeleteHistory();
  const Icon = item.kind === "compare" ? Link2 : Search;
  const label = item.kind === "compare" ? (item.title ?? item.input) : item.input;

  return (
    <div className="bg-card px-4 py-4 transition-colors hover:bg-muted/40 sm:px-5">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-4" />
        </span>
        <Link to={linkFor(item)} className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium hover:underline">{label}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.kind === "compare" ? "Comparación" : "Búsqueda"} · {timeAgo(item.lastRunAt ?? item.lastRequestedAt)}
            {!compact && ` · ${item.runCount} consulta${item.runCount === 1 ? "" : "s"}`}
          </p>
        </Link>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular">{formatArs(item.lastBestPrice)}</p>
          <p className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
            <Trend current={item.lastBestPrice} previous={item.previousBestPrice} />
            {item.lastBestStore && (
              <span className="inline-flex items-center gap-1">
                <StoreLogo store={item.lastBestStore} className="size-3.5 rounded" />
                {storeName(item.lastBestStore)}
              </span>
            )}
          </p>
        </div>
        {!compact && (
          <div className="flex shrink-0 items-center">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Volver a consultar"
              disabled={refresh.isPending}
              onClick={() =>
                refresh.mutate(item.id, {
                  onSuccess: () => toast.success("Precios actualizados"),
                  onError: (e) => toast.error("No se pudo actualizar", { description: e.message }),
                })
              }
            >
              {refresh.isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Borrar del historial"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(item.id, {
                  onSuccess: () => toast.success("Borrado del historial"),
                  onError: (e) => toast.error("No se pudo borrar", { description: e.message }),
                })
              }
            >
              <Trash2 className="size-4" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Ver evolución" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              <ChevronDown className={cn("size-4 transition", open && "rotate-180")} />
            </Button>
          </div>
        )}
      </div>
      {open && <RunsChart id={item.id} lowest={item.lowestBestPrice} />}
    </div>
  );
}

function RunsChart({ id, lowest }: { id: number; lowest: number | null }) {
  const { data, isLoading } = useHistoryDetail(id);
  if (isLoading || !data) return <Skeleton className="mt-3 h-32 w-full" />;

  const points = [...data.runs]
    .reverse()
    .filter((r) => r.bestPrice !== null)
    .map((r) => ({ date: r.ranAt, value: r.bestPrice! }));

  return (
    <div className="mt-3 space-y-2 rounded-lg bg-muted/40 p-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Mejor precio en cada consulta</span>
        {lowest && <span className="tabular">Más bajo visto: {formatArs(lowest)}</span>}
      </div>
      <PriceChart points={points} height={100} />
    </div>
  );
}
