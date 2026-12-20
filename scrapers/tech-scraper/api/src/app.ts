import { Hono } from "hono";
import { cors } from "hono/cors";
import { config } from "./config";
import type { StoreId } from "./core/types";
import { CompareError, compareByUrl } from "./services/compare";
import { deleteSearch, getSearch, listSearches, offerHistory } from "./services/history";
import { refreshById } from "./services/scheduler";
import { allPauses, guarded, resumeStore, StorePausedError } from "./services/store-guard";
import { metricsFor } from "./services/store-metrics";
import { sanitizeOffer } from "./core/normalize";
import { hostStats } from "./core/limiter";
import { trackedCompare, trackedSearch } from "./services/tracked";
import { adapterForUrl, adapters } from "./stores";
import { paymentRisk, storeProfiles } from "./stores/profiles";

export const app = new Hono();

app.use(
  "/*",
  cors({
    origin: (origin) => {
      if (config.allowedOrigins.length === 0) return origin || "*";
      return config.allowedOrigins.includes(origin) ? origin : null;
    },
    allowHeaders: ["Content-Type", "x-api-key"],
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
  }),
);

app.use("*", async (c, next) => {
  const started = Date.now();
  await next();
  // Los pings del keep-alive cada 10 minutos sólo ensucian el log.
  if (c.req.path !== "/health") {
    console.info(`[${c.req.method}] ${c.req.path} ${c.res.status} ${Date.now() - started}ms`);
  }
});

const PUBLIC_PATHS = new Set(["/", "/health"]);

app.use("*", async (c, next) => {
  if (!config.apiKey || c.req.method === "OPTIONS" || PUBLIC_PATHS.has(c.req.path)) return next();
  const provided = c.req.header("x-api-key") ?? c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
  if (provided !== config.apiKey) return c.json({ error: "Unauthorized" }, 401);
  return next();
});

app.get("/", (c) =>
  c.json({
    name: "tech-scraper-api",
    endpoints: [
      "GET /health",
      "GET /stores",
      "GET /stores/health",
      "POST /stores/:id/resume",
      "GET /search?q=",
      "GET /offers/detail?url=",
      "POST /compare { url }",
      "GET /compare?url=(&poll=1)",
      "GET /history",
      "GET /history/:id",
      "POST /history/:id/refresh",
      "DELETE /history/:id",
      "GET /offers/history?id=",
    ],
  }),
);

app.get("/health", (c) => c.json({ ok: true, uptime: Math.round(process.uptime()) }));

app.get("/stores", (c) => {
  const pauses = allPauses();
  return c.json({
    stores: Object.values(storeProfiles).map((s) => ({ ...s, paused: pauses[s.id] ?? null })),
    paymentRisk,
  });
});

app.get("/search", async (c) => {
  const q = c.req.query("q")?.trim();
  if (!q || q.length < 2) return c.json({ error: "Falta el parámetro q (mínimo 2 caracteres)" }, 400);
  if (q.length > 120) return c.json({ error: "La búsqueda es demasiado larga" }, 400);

  const known = new Set(adapters.map((a) => a.id));
  const stores = c.req
    .query("stores")
    ?.split(",")
    .map((s) => s.trim())
    .filter((s): s is StoreId => known.has(s as StoreId));
  const minRelevanceRaw = Number(c.req.query("minRelevance"));
  const minRelevance = Number.isFinite(minRelevanceRaw) && minRelevanceRaw > 0 ? Math.min(minRelevanceRaw, 1) : undefined;

  return c.json(await trackedSearch(q, { stores, minRelevance }, "user"));
});

/**
 * Salud de cada tienda en la última hora: pedidos, tasa de éxito, latencia,
 * último error y pausa. Lo que sale de la caché no cuenta (no tocó la tienda).
 */
app.get("/stores/health", (c) => {
  const pauses = allPauses();
  const stores = Object.values(storeProfiles).map((s) => {
    const metrics = metricsFor(s.id);
    const paused = pauses[s.id] ?? null;
    return {
      id: s.id,
      name: s.name,
      supported: s.supported,
      ...metrics,
      // La pausa manda sobre el resto: aunque la última hora haya ido bien, hoy no se consulta.
      status: paused ? ("paused" as const) : metrics.status,
      paused,
    };
  });
  return c.json({ stores, hosts: hostStats(), windowMinutes: 60 });
});

/** Levanta a mano la pausa automática de una tienda (con API_KEY si está activa). */
app.post("/stores/:id/resume", (c) => {
  const id = c.req.param("id") as StoreId;
  if (!storeProfiles[id]) return c.json({ error: "Tienda desconocida" }, 404);
  return c.json({ ok: true, wasPaused: resumeStore(id) });
});

app.get("/offers/detail", async (c) => {
  const url = c.req.query("url");
  if (!url) return c.json({ error: "Falta el parámetro url" }, 400);

  const adapter = adapterForUrl(url);
  if (!adapter) {
    return c.json({ error: "Tienda no soportada", supported: adapters.map((a) => a.domains[0]) }, 422);
  }

  try {
    const detail = sanitizeOffer(await guarded(adapter.id, () => adapter.detail(url)));
    return c.json({ ...detail, trust: storeProfiles[adapter.id], paymentRisk });
  } catch (error) {
    if (error instanceof StorePausedError) return c.json({ error: `${adapter.name}: ${error.message}` }, 503);
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[detail] ${message}`);
    return c.json({ error: "No se pudo leer el producto", detail: message }, 502);
  }
});

/**
 * `poll` = el front vuelve a pedir mientras `ai.pending` es true. No se
 * registra en el historial (sería una ejecución nueva por cada consulta).
 */
async function handleCompare(url: string | undefined, poll = false) {
  if (!url) return { status: 400 as const, body: { error: "Falta la url del producto" } };
  try {
    return { status: 200 as const, body: poll ? await compareByUrl(url) : await trackedCompare(url, "user") };
  } catch (error) {
    if (error instanceof CompareError) return { status: error.status, body: { error: error.message } };
    throw error;
  }
}

app.post("/compare", async (c) => {
  const body = await c.req.json<{ url?: string }>().catch(() => ({}) as { url?: string });
  const { status, body: payload } = await handleCompare(body.url);
  return c.json(payload, status);
});

app.get("/compare", async (c) => {
  const { status, body } = await handleCompare(c.req.query("url"), c.req.query("poll") === "1");
  return c.json(body, status);
});

// ── Historial ─────────────────────────────────────────────

const parseId = (raw: string) => {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
};

app.get("/history", async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 20, 1), 100);
  return c.json({ searches: await listSearches(limit) });
});

app.get("/history/:id", async (c) => {
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "id inválido" }, 400);
  const search = await getSearch(id);
  return search ? c.json(search) : c.json({ error: "No existe esa búsqueda" }, 404);
});

app.post("/history/:id/refresh", async (c) => {
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "id inválido" }, 400);
  try {
    const result = await refreshById(id);
    return result ? c.json(result) : c.json({ error: "No existe esa búsqueda" }, 404);
  } catch (error) {
    if (error instanceof CompareError) return c.json({ error: error.message }, error.status);
    throw error;
  }
});

app.delete("/history/:id", async (c) => {
  const id = parseId(c.req.param("id"));
  if (!id) return c.json({ error: "id inválido" }, 400);
  return (await deleteSearch(id)) ? c.json({ ok: true }) : c.json({ error: "No existe esa búsqueda" }, 404);
});

/** Precio de una oferta en el tiempo. El id es el de las ofertas: "compragamer:18426". */
app.get("/offers/history", async (c) => {
  const id = c.req.query("id");
  if (!id || !/^[a-z0-9]+:[\w.-]+$/i.test(id)) return c.json({ error: "Falta el parámetro id (ej. compragamer:18426)" }, 400);
  return c.json({ id, snapshots: await offerHistory(id) });
});

app.notFound((c) => c.json({ error: "Not found", path: c.req.path }, 404));

app.onError((err, c) => {
  console.error(`Error no manejado en ${c.req.path}:`, err);
  return c.json({ error: "Internal Server Error" }, 500);
});
