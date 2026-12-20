import { config } from "../config";

/**
 * Keep-alive para el plan free de Render, que duerme el servicio tras 15
 * minutos sin tráfico. Un ping cada 10 minutos a /health lo mantiene
 * despierto (y deja listo el cron de re-búsquedas que viene después).
 */
export function startKeepAlive() {
  if (!config.selfUrl) {
    console.info("[keep-alive] sin RENDER_EXTERNAL_URL: omitido (modo local)");
    return;
  }

  const pingUrl = `${config.selfUrl.replace(/\/+$/, "")}/health`;
  console.info(`[keep-alive] ping a ${pingUrl} cada 10 minutos`);

  setInterval(
    async () => {
      try {
        const res = await fetch(pingUrl, { signal: AbortSignal.timeout(15_000) });
        if (!res.ok) console.warn(`[keep-alive] ping devolvió ${res.status}`);
      } catch (error) {
        console.warn(`[keep-alive] ping falló: ${error}`);
      }
    },
    10 * 60 * 1000,
  );
}
