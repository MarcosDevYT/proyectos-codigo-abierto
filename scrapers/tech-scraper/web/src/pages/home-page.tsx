import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useHistory, useStores, useStoresHealth } from "@/hooks/queries";
import { StoreHealthLine } from "@/components/store-health";
import { SearchBox } from "@/components/search-box";
import { StoreLogo, TrustBadge } from "@/components/offer-bits";
import { HistoryRow } from "./history-page";
import { LightRays } from "@/components/light-rays";
import { useTheme } from "@/components/theme-provider";

const EXAMPLES = ["rtx 5060", "ryzen 5 5600", "rx 9060 xt", "monitor 27", "i5 12400f", "ssd 1tb"];

const STATS = [
  { value: "8", label: "tiendas en vivo" },
  { value: "IA", label: "detecta el mismo modelo" },
  { value: "24 h", label: "historial de precios" },
  { value: "0", label: "cuentas ni registros" },
];

export function HomePage() {
  const { data: history } = useHistory(6);
  const { data: stores } = useStores();
  const { data: healthData } = useStoresHealth();
  const health = new Map((healthData?.stores ?? []).map((h) => [h.id, h]));
  const isDark = useTheme().resolvedTheme === "dark";

  return (
    <div className="space-y-16 md:space-y-24">
      {/* ── Hero ──
          Sube por debajo del header (transparente arriba) para que los rayos
          arranquen desde el borde superior de la ventana. */}
      <section className="relative isolate -mx-4 -mt-20 overflow-hidden px-4 pb-6 pt-28 md:-mx-6 md:-mt-24 md:px-6 md:pt-40 lg:-mx-12 lg:px-12 2xl:-mx-16 2xl:px-16">
        <div aria-hidden className="absolute inset-0 -z-10">
          <LightRays
            raysOrigin="top-center"
            raysColor="#62f22b"
            raysSpeed={1}
            lightSpread={0.55}
            rayLength={2.4}
            glow={isDark ? 0.6 : 0.45}
            haze={0.25}
            followMouse
            mouseInfluence={0.1}
            rayDensity={1}
            raySharpness={0.35}
            atmosphere={0.25}
            intensity={isDark ? 1 : 0.9}
            fadeDistance={1}
            saturation={1}
            cursorShadow
            clickPulse
            intro
            lightMode={!isDark}
            opacity={isDark ? 1 : 0.85}
            maxDevicePixelRatio={1.5}
          />
          {/* Funde los rayos con el fondo de la página. */}
          <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-background" />
        </div>

        <div className="mx-auto flex max-w-6xl flex-col items-center text-center">
          <span className="mb-6 inline-flex animate-rise-in items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-1.5 text-xs font-bold uppercase tracking-widest backdrop-blur">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            Precios de hardware en Argentina
          </span>
          <h1 className="animate-rise-in text-balance text-5xl font-black leading-[0.95] tracking-tighter [animation-delay:60ms] sm:text-6xl md:text-7xl xl:text-8xl 2xl:text-[7.5rem]">
            Dejá de abrir{" "}
            <span className="bg-linear-to-r from-secondary to-primary bg-clip-text text-transparent">8 pestañas</span>.
          </h1>
          <p className="mt-6 max-w-2xl animate-rise-in text-balance text-lg font-medium text-muted-foreground [animation-delay:120ms] md:text-xl">
            Pegá el link de un producto o escribí el modelo. Te mostramos dónde está más barato, las cuotas y qué tan
            confiable es cada tienda.
          </p>
          <div className="mt-10 w-full max-w-3xl animate-rise-in [animation-delay:180ms]">
            <SearchBox size="lg" autoFocus />
          </div>
          <div className="stagger mt-5 flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((q, i) => (
              <Link
                key={q}
                to={`/buscar?q=${encodeURIComponent(q)}`}
                style={{ "--i": i + 4 } as CSSProperties}
                className="rounded-full border border-border bg-card/60 px-4 py-1.5 text-sm font-medium text-muted-foreground backdrop-blur transition hover:-translate-y-0.5 hover:border-primary hover:text-foreground"
              >
                {q}
              </Link>
            ))}
          </div>
        </div>

        {/* Franja de datos (gap-px sobre fondo de borde, como LiftFreelance) */}
        <div className="mx-auto mt-14 grid max-w-4xl animate-rise-in grid-cols-2 gap-px overflow-hidden rounded-3xl border border-border bg-border [animation-delay:240ms] sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col items-center gap-1 bg-background px-4 py-5 text-center">
              <span className="text-3xl font-black tracking-tighter md:text-4xl">{s.value}</span>
              <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Últimas consultas ── */}
      {history && history.searches.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-deal-ink">Tus búsquedas</p>
              <h2 className="text-3xl font-black tracking-tight md:text-4xl">Últimas consultas</h2>
            </div>
            <Link to="/historial" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
              Ver todo <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-border bg-border lg:grid-cols-2">
            {history.searches.map((s) => (
              <div key={s.id} className="bg-card">
                <HistoryRow item={s} compact />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Tiendas ── */}
      {stores && (
        <section className="space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-deal-ink">Dónde buscamos</p>
            <h2 className="text-3xl font-black tracking-tight md:text-4xl">Tiendas</h2>
          </div>
          <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {stores.stores.map((s, i) => (
              <a
                key={s.id}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ "--i": i } as CSSProperties}
                className="group flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/70 hover:shadow-xl hover:shadow-primary/10"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <StoreLogo store={s.id} className="size-11 rounded-2xl" />
                    <span className="truncate text-lg font-bold">{s.name}</span>
                  </span>
                  <ArrowUpRight className="size-5 shrink-0 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </div>
                <p className="line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">
                  {s.supported ? s.shipping.join(" · ") || "Consultada en cada búsqueda" : s.blockedReason}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3">
                  <TrustBadge score={s.trustScore} />
                  {/* Salud real en la última hora; si todavía no hay datos, la pausa o nada. */}
                  {health.get(s.id) ? (
                    <StoreHealthLine health={health.get(s.id)} className="justify-end" />
                  ) : s.supported && s.paused ? (
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300">{s.paused.reason}</span>
                  ) : null}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
