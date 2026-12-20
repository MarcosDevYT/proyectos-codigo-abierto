import { CircleAlert, CircleCheck, CircleSlash, CirclePause } from "lucide-react";
import { useStores } from "@/hooks/queries";
import { storeName } from "@/lib/format";
import { StoreLogo } from "./offer-bits";
import type { StoreStatus } from "@/lib/types";

/** Qué tiendas respondieron, cuántos resultados trajo cada una y cuáles no se consultan. */
export function StoreStatusBar({ stores, tookMs }: { stores: StoreStatus[]; tookMs?: number }) {
  const { data } = useStores();
  const consulted = new Set(stores.map((s) => s.store));
  const skipped = data?.stores.filter((s) => !s.supported && !consulted.has(s.id)) ?? [];

  return (
    // En celular, una sola fila con scroll lateral (8 tiendas apiladas ocupan media pantalla).
    <div className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 text-xs no-scrollbar md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
      {stores.map((s) => (
        <span
          key={s.store}
          title={s.paused?.reason ?? s.error ?? `${s.count} resultados en ${(s.ms / 1000).toFixed(1)} s`}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2.5 py-1 font-medium"
        >
          {s.ok ? (
            <CircleCheck className="size-3.5 text-deal-ink" />
          ) : s.paused ? (
            <CirclePause className="size-3.5 text-amber-600 dark:text-amber-300" />
          ) : (
            <CircleAlert className="size-3.5 text-destructive" />
          )}
          <StoreLogo store={s.store} className="size-4 rounded" />
          {storeName(s.store)}
          <span className="text-muted-foreground tabular">{s.ok ? s.count : s.paused ? "en pausa" : "error"}</span>
        </span>
      ))}
      {skipped.map((s) => (
        <span
          key={s.id}
          title={s.blockedReason}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-border px-2.5 py-1 text-muted-foreground"
        >
          <CircleSlash className="size-3.5" />
          {s.name}
        </span>
      ))}
      {/* Con caché tarda ~0 s: ese número no le dice nada al usuario. */}
      {tookMs !== undefined && tookMs >= 100 && <span className="text-muted-foreground tabular">· {(tookMs / 1000).toFixed(1)} s</span>}
    </div>
  );
}
