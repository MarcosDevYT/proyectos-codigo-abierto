import { useEffect, useState } from "react";
import { Loader2, SearchX, TriangleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

/**
 * Las búsquedas leen las tiendas en vivo: tardan de 2 a 15 segundos. Rotar el
 * mensaje y mostrar una barra de avance cuenta qué está pasando.
 */
export function ScrapingLoader({ steps }: { steps: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => Math.min(i + 1, steps.length - 1)), 2800);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-3 text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium">
          <Loader2 className="size-4 animate-spin text-deal-ink" />
          {steps[index]}
        </span>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-linear-to-r from-secondary to-primary transition-all duration-[2600ms] ease-out"
            style={{ width: `${Math.round(((index + 1) / steps.length) * 92)}%` }}
          />
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="hidden h-56 rounded-3xl xl:block" />
      </div>
      <div className="@container">
        <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-5 @[96rem]:grid-cols-6 md:gap-4">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-80 rounded-3xl" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto flex max-w-2xl animate-rise-in flex-col items-center gap-3 rounded-3xl border border-destructive/40 bg-destructive/5 p-8 text-center">
      <TriangleAlert className="size-7 text-destructive" />
      <p className="font-semibold">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex animate-rise-in flex-col items-center gap-2 rounded-3xl border border-dashed border-border p-10 text-center">
      <SearchX className="size-7 text-muted-foreground" />
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
