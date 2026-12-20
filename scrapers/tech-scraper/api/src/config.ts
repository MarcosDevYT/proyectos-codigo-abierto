/** Variables de entorno, leídas una sola vez. Bun carga `.env` solo. */

const list = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

export const config = {
  port: Number(process.env.PORT ?? 8080),
  /** Orígenes permitidos para CORS. Vacío = todos (sólo para desarrollo). */
  allowedOrigins: list(process.env.ALLOWED_ORIGINS),
  /** Si está definida, todas las rutas salvo las públicas piden x-api-key. */
  apiKey: process.env.API_KEY || null,
  /** La define Render. Activa el keep-alive contra el propio servicio. */
  selfUrl: process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || null,
  /** libsql://... de Turso. Vacío = archivo SQLite local en data/. */
  databaseUrl: process.env.DATABASE_URL || null,
  databaseAuthToken: process.env.DATABASE_AUTH_TOKEN || null,
  /** Cada cuántas horas el cron vuelve a correr las búsquedas guardadas. 0 = apagado. */
  refreshIntervalHours: Number(process.env.REFRESH_INTERVAL_HOURS ?? 6),
  /** Búsquedas que nadie pidió en estos días dejan de refrescarse solas. */
  refreshMaxIdleDays: Number(process.env.REFRESH_MAX_IDLE_DAYS ?? 14),
  nvidiaApiKey: process.env.NVIDIA_API_KEY || null,
  nvidiaModel: process.env.NVIDIA_MODEL || "minimaxai/minimax-m3.1-flash",
  /** Tiempo total que se le da a la IA en /compare (ms). Corre en segundo plano. */
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 20_000,
};
