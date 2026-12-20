/**
 * Gráfico de precio en el tiempo, en SVG a mano: son pocos puntos y no vale
 * sumar una librería de charts al bundle por esto.
 */

import { formatArs, shortDate } from "@/lib/format";

export interface Point {
  date: string;
  value: number;
}

export function PriceChart({ points, height = 120 }: { points: Point[]; height?: number }) {
  if (points.length < 2) {
    return (
      <p className="text-xs text-muted-foreground">
        Todavía no hay historial: se arma con cada búsqueda y con las re-búsquedas automáticas.
      </p>
    );
  }

  const width = 480;
  const pad = { top: 10, right: 8, bottom: 20, left: 8 };
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || max * 0.05 || 1;
  const x = (i: number) => pad.left + (i / (points.length - 1)) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + (1 - (v - min) / span) * (height - pad.top - pad.bottom);

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${height - pad.bottom} L${x(0)},${height - pad.bottom} Z`;
  const last = points[points.length - 1]!;
  const first = points[0]!;
  const down = last.value <= first.value;

  return (
    <figure className="space-y-1">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Evolución del precio">
        <path d={area} className={down ? "fill-deal-ink/10" : "fill-rise/10"} />
        <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" className={down ? "stroke-deal-ink" : "stroke-rise"} />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={2.5} className={down ? "fill-deal-ink" : "fill-rise"}>
            <title>{`${shortDate(p.date)}: ${formatArs(p.value)}`}</title>
          </circle>
        ))}
        <text x={pad.left} y={height - 4} className="fill-muted-foreground text-[10px]">
          {shortDate(first.date)}
        </text>
        <text x={width - pad.right} y={height - 4} textAnchor="end" className="fill-muted-foreground text-[10px]">
          {shortDate(last.date)}
        </text>
      </svg>
      <figcaption className="flex justify-between text-xs text-muted-foreground tabular">
        <span>Mín. {formatArs(min)}</span>
        <span>Máx. {formatArs(max)}</span>
      </figcaption>
    </figure>
  );
}
