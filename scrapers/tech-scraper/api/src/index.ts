import { app } from "./app";
import { config } from "./config";
import { ensureSchema } from "./db";
import { startKeepAlive } from "./services/keep-alive";
import { startScheduler } from "./services/scheduler";
import { loadPauses } from "./services/store-guard";

// Si la base no está accesible al arrancar, el servicio sigue igual: las
// búsquedas funcionan y el historial se reintenta en cada pedido.
await ensureSchema().catch((error) => console.error("[db] no se pudo preparar el esquema:", error));
// Las pausas por tienda sobreviven a los reinicios de Render.
await loadPauses().catch((error) => console.error("[guard] no se pudieron cargar las pausas:", error));

startKeepAlive();
startScheduler();

console.info(`tech-scraper-api escuchando en http://localhost:${config.port}`);

export default {
  port: config.port,
  fetch: app.fetch,
  // Una búsqueda en frío puede tardar más que el default de Bun (10s).
  idleTimeout: 60,
};
