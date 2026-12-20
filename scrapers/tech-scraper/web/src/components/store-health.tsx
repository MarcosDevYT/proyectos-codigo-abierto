/** Estado de una tienda en la última hora (GET /stores/health). */

import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";
import type { StoreHealth } from "@/lib/types";

const LABELS: Record<StoreHealth["status"], { text: string; dot: string; tone: string }> = {
  ok: { text: "Funcionando", dot: "bg-deal-ink", tone: "text-deal-ink" },
  degraded: { text: "Con errores", dot: "bg-amber-500", tone: "text-amber-700 dark:text-amber-300" },
  down: { text: "Sin respuesta", dot: "bg-destructive", tone: "text-destructive" },
  paused: { text: "En pausa", dot: "bg-amber-500", tone: "text-amber-700 dark:text-amber-300" },
  idle: { text: "Sin consultas recientes", dot: "bg-muted-foreground/50", tone: "text-muted-foreground" },
};

function detail(h: StoreHealth): string | null {
  if (h.status === "paused") return h.paused?.reason ?? null;
  if (h.status === "idle") return h.lastSuccessAt ? `Última respuesta ${timeAgo(h.lastSuccessAt)}` : null;
  const parts: string[] = [];
  if (h.successRate !== null) parts.push(`${Math.round(h.successRate * 100)}% ok`);
  if (h.p50Ms !== null) parts.push(`${(h.p50Ms / 1000).toFixed(1)} s`);
  return parts.join(" · ") || null;
}

export function StoreHealthLine({ health, className }: { health: StoreHealth | undefined; className?: string }) {
  if (!health) return null;
  const { text, dot, tone } = LABELS[health.status];
  const extra = detail(health);
  const title = [
    `${health.requests} pedidos en la última hora (${health.ok} ok, ${health.errors} con error, ${health.skipped} omitidos por pausa)`,
    health.p95Ms !== null ? `El 95% respondió en menos de ${(health.p95Ms / 1000).toFixed(1)} s` : null,
    health.lastError ? `Último error ${timeAgo(health.lastError.at)}: ${health.lastError.message}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <span title={title} className={cn("inline-flex min-w-0 items-center gap-1.5 text-xs font-medium", tone, className)}>
      <span className={cn("size-2 shrink-0 rounded-full", dot, health.status === "ok" && "animate-pulse")} />
      <span className="shrink-0">{text}</span>
      {extra && <span className="truncate font-normal text-muted-foreground">· {extra}</span>}
    </span>
  );
}
