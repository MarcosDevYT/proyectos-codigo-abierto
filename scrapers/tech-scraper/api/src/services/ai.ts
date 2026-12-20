/**
 * IA (NVIDIA NIM, API compatible con OpenAI) para decidir los casos que las
 * reglas del matcher dejan como "ambiguous".
 *
 * Se usa poco a propósito: una sola llamada por comparación, con todos los
 * ambiguos juntos. Si no hay key, tarda o responde cualquier cosa, el
 * matcher sigue con su criterio conservador (ambiguo = variante).
 */

import { config } from "../config";
import { parseRetryAfter } from "../core/http";

const ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
/**
 * Tiempo total que le damos a la IA (reintento incluido). Medido en
 * noviembre 2026: tarda entre 4 y 13 s. No bloquea al usuario: /compare
 * responde a los ~2,5 s con el criterio por reglas y la IA sigue en segundo
 * plano (ver services/compare.ts). Pasado este plazo se descarta.
 */
const DEADLINE_MS = config.aiTimeoutMs;
/** Menos candidatos = respuesta más corta y más rápida. */
const MAX_CANDIDATES = 10;
/** Por debajo de esto no vale la pena el reintento: no llegaría. */
const MIN_RETRY_WINDOW_MS = 4_000;
/** Ante un 429 de NVIDIA (límite de uso del plan gratis) dejamos de llamar un rato. */
const RATE_LIMIT_PAUSE_MS = 5 * 60_000;
let rateLimitedUntil = 0;

export type AiVerdict = "same" | "variant" | "different";

export interface AiOutcome {
  used: boolean;
  model: string;
  ms: number;
  verdicts: Map<string, AiVerdict>;
  error?: string;
}

const SYSTEM_PROMPT = `Sos un experto en hardware de PC que compara publicaciones de tiendas argentinas.
Para cada candidato decidí si es el MISMO producto que el original:
- "same": mismo fabricante, mismo modelo y misma versión; sólo cambia la redacción del título.
- "variant": mismo chip o modelo base pero otra versión, edición, sufijo o fabricante (ej. DUAL OC vs DUAL OC ADVANCED, 5600 vs 5600X).
- "different": otro producto.
Ante la duda entre "same" y "variant", elegí "variant".
Respondé SOLO un array JSON, sin texto extra: [{"i": <número>, "v": "same"|"variant"|"different"}]`;

export function aiEnabled(): boolean {
  return Boolean(config.nvidiaApiKey);
}

export async function resolveAmbiguous(
  sourceTitle: string,
  candidates: { id: string; title: string }[],
): Promise<AiOutcome> {
  const started = Date.now();
  const outcome: AiOutcome = { used: false, model: config.nvidiaModel, ms: 0, verdicts: new Map() };
  if (!config.nvidiaApiKey || candidates.length === 0) return outcome;
  if (Date.now() < rateLimitedUntil) {
    outcome.error = `IA en pausa por límite de uso de NVIDIA hasta las ${new Date(rateLimitedUntil).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" })}`;
    return outcome;
  }

  const batch = candidates.slice(0, MAX_CANDIDATES);
  const userPrompt = [
    `Original: ${sourceTitle}`,
    "Candidatos:",
    ...batch.map((c, i) => `${i}. ${c.title}`),
  ].join("\n");

  const body = JSON.stringify({
    model: config.nvidiaModel,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    // El modelo razona antes de responder y esos tokens cuentan acá; con 10
    // candidatos alcanza de sobra y un tope bajo acota cuánto puede tardar.
    max_tokens: 1500,
    temperature: 0.1,
    stream: false,
  });

  const deadline = started + DEADLINE_MS;
  const remaining = () => deadline - Date.now();

  try {
    let res: Response | null = null;
    // Un reintento: NVIDIA devuelve 503 transitorios ("content safety
    // screening is temporarily unavailable") que se resuelven en segundos.
    // Todo dentro del mismo plazo total.
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetch(ENDPOINT, {
        method: "POST",
        signal: AbortSignal.timeout(Math.max(remaining(), 1)),
        headers: {
          Authorization: `Bearer ${config.nvidiaApiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body,
      });
      outcome.used = true;
      if (res.status === 429) {
        const retryAfter = parseRetryAfter(res.headers.get("retry-after"));
        rateLimitedUntil = Date.now() + Math.max(retryAfter ?? RATE_LIMIT_PAUSE_MS, 60_000);
        console.warn(`[ai] NVIDIA respondió 429: IA en pausa ${Math.round((rateLimitedUntil - Date.now()) / 60_000)} min`);
        break;
      }
      if (res.status < 500) break;
      if (attempt === 0) {
        await Bun.sleep(1000);
        if (remaining() < MIN_RETRY_WINDOW_MS) break;
      }
    }
    if (!res || !res.ok) throw new Error(`HTTP ${res?.status}: ${(await res?.text())?.slice(0, 200)}`);

    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content ?? "";
    for (const item of parseVerdicts(content)) {
      const candidate = batch[item.i];
      if (candidate) outcome.verdicts.set(candidate.id, item.v);
    }
    if (outcome.verdicts.size === 0) throw new Error("respuesta sin veredictos válidos");
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    outcome.error = timedOut
      ? `La IA no respondió en ${Math.round(DEADLINE_MS / 1000)} s`
      : error instanceof Error
        ? error.message
        : String(error);
    console.warn(`[ai] ${outcome.error}`);
  } finally {
    outcome.ms = Date.now() - started;
  }
  return outcome;
}

/** Saca el array JSON aunque el modelo lo envuelva en texto o en ```json. */
function parseVerdicts(content: string): { i: number; v: AiVerdict }[] {
  const cleaned = content.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end <= start) return [];
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is { i: number; v: AiVerdict } =>
        typeof x?.i === "number" && ["same", "variant", "different"].includes(x?.v),
    );
  } catch {
    return [];
  }
}
