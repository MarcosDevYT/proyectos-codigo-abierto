/**
 * Cron de re-búsquedas.
 *
 * Cada 15 minutos busca las búsquedas guardadas que no corrieron en las
 * últimas REFRESH_INTERVAL_HOURS y que alguien pidió en los últimos
 * REFRESH_MAX_IDLE_DAYS, y las vuelve a correr de a una (con pausa entre
 * medio, para no castigar a las tiendas). Así se arma el historial de
 * precios aunque nadie esté mirando.
 *
 * En Render free el servicio sólo sigue vivo gracias al keep-alive.
 */

import { config } from "../config";
import { dueSearches, getSearchRef, type RunTrigger } from "./history";
import { trackedCompare, trackedSearch } from "./tracked";

const TICK_MS = 15 * 60 * 1000;
const FIRST_TICK_MS = 2 * 60 * 1000;
const PER_TICK = 10;
const PAUSE_BETWEEN_MS = 3_000;

let running = false;

export function startScheduler() {
  if (!(config.refreshIntervalHours > 0)) {
    console.info("[scheduler] apagado (REFRESH_INTERVAL_HOURS=0)");
    return;
  }
  console.info(`[scheduler] re-búsquedas cada ${config.refreshIntervalHours} h (revisa cada 15 min)`);
  setTimeout(tick, FIRST_TICK_MS);
  setInterval(tick, TICK_MS);
}

async function tick() {
  if (running) return;
  running = true;
  try {
    const due = await dueSearches(config.refreshIntervalHours, config.refreshMaxIdleDays, PER_TICK);
    for (const [i, item] of due.entries()) {
      if (i > 0) await Bun.sleep(PAUSE_BETWEEN_MS);
      await runSaved(item, "schedule").catch((error) =>
        console.warn(`[scheduler] falló #${item.id} (${item.input}): ${error instanceof Error ? error.message : error}`),
      );
    }
    if (due.length) console.info(`[scheduler] ${due.length} búsqueda(s) refrescada(s)`);
  } catch (error) {
    console.error("[scheduler] error:", error);
  } finally {
    running = false;
  }
}

/** Corre una búsqueda guardada. También lo usa POST /history/:id/refresh. */
export async function runSaved(item: { id: number; kind: "search" | "compare"; input: string }, trigger: RunTrigger) {
  return item.kind === "compare" ? trackedCompare(item.input, trigger) : trackedSearch(item.input, {}, trigger);
}

export async function refreshById(id: number) {
  const item = await getSearchRef(id);
  return item ? runSaved(item, "user") : null;
}
