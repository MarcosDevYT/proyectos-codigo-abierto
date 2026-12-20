/**
 * ¿Es el mismo producto? Clasificación por reglas.
 *
 * - same: mismo producto (mismo fabricante y versión), sólo cambia cómo lo
 *   escribe cada tienda.
 * - variant: mismo chip/modelo base pero otra versión o fabricante (ASUS DUAL
 *   contra MSI Ventus, 5600 contra 5600X). Sirve como alternativa.
 * - different: otro producto.
 * - ambiguous: las reglas no alcanzan; lo decide la IA si está disponible y,
 *   si no, cuenta como variant (nunca prometemos "mismo producto" sin certeza).
 */

import { normalize } from "../core/text";
import type { Specs } from "./specs";

export type Verdict = "same" | "variant" | "different" | "ambiguous";

export interface MatchResult {
  verdict: Verdict;
  /** Por qué: se muestra en el front y ayuda a depurar. */
  reason: string;
}

function jaccard(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 1;
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

const cleanCode = (code: string | null) => (code ? normalize(code).replace(/ /g, "") : null);

/** Palabras de línea que no cambian el producto en placas de video. */
const GPU_NOISE = new Set(["8g", "16g", "12g", "edicion", "version", "v2", "lhr"]);

export function classify(
  source: { specs: Specs; partNumber: string | null },
  candidate: { specs: Specs; partNumber: string | null },
): MatchResult {
  const a = source.specs;
  const b = candidate.specs;

  // Va primero: un combo puede compartir el SKU de la placa que incluye.
  if (a.bundle !== b.bundle) {
    return { verdict: "different", reason: b.bundle ? "Es un combo, PC armada o notebook" : "No es un combo" };
  }

  const pnA = cleanCode(source.partNumber);
  const pnB = cleanCode(candidate.partNumber);
  if (pnA && pnB && pnA.length >= 6 && pnA === pnB) return { verdict: "same", reason: "Mismo código de fabricante" };

  if (a.category !== b.category) return { verdict: "different", reason: "Otra categoría" };

  switch (a.category) {
    case "gpu": {
      if (a.model !== b.model) return { verdict: "different", reason: `Otro chip (${b.model ?? "?"})` };
      if (a.memoryGb && b.memoryGb && a.memoryGb !== b.memoryGb) {
        return { verdict: "different", reason: `Otra memoria (${b.memoryGb} GB)` };
      }
      if (!a.manufacturer || !b.manufacturer || a.manufacturer !== b.manufacturer) {
        return { verdict: "variant", reason: `Mismo chip, otro fabricante (${b.manufacturer ?? "?"})` };
      }
      const la = a.lineTokens.filter((t) => !GPU_NOISE.has(t));
      const lb = b.lineTokens.filter((t) => !GPU_NOISE.has(t));
      const sim = jaccard(la, lb);
      if (sim >= 0.99) return { verdict: "same", reason: "Mismo fabricante, chip y línea" };
      if (sim < 0.34) return { verdict: "variant", reason: "Mismo fabricante y chip, otra línea" };
      return { verdict: "ambiguous", reason: `Mismo fabricante y chip; línea parecida (${la.join(" ")} / ${lb.join(" ")})` };
    }

    case "cpu": {
      if (a.model === b.model) return { verdict: "same", reason: "Mismo procesador" };
      if (a.modelBase === b.modelBase) return { verdict: "variant", reason: `Variante del mismo modelo (${b.model})` };
      return { verdict: "different", reason: `Otro procesador (${b.model ?? "?"})` };
    }

    case "monitor": {
      const sharedCode = a.codes.some((c) => b.codes.includes(c));
      if (sharedCode) return { verdict: "same", reason: "Mismo código de modelo" };
      if (a.manufacturer !== b.manufacturer) return { verdict: "different", reason: "Otro fabricante" };
      if (a.sizeInches && b.sizeInches && Math.abs(a.sizeInches - b.sizeInches) >= 1) {
        return { verdict: "different", reason: `Otro tamaño (${b.sizeInches}")` };
      }
      if (a.refreshHz && b.refreshHz && a.refreshHz !== b.refreshHz) {
        return { verdict: "variant", reason: `Mismo tamaño, otra frecuencia (${b.refreshHz} Hz)` };
      }
      return { verdict: "ambiguous", reason: "Mismo fabricante y tamaño, sin código en común" };
    }

    default: {
      if (a.codes.length && b.codes.length) {
        return a.codes.some((c) => b.codes.includes(c))
          ? { verdict: "same", reason: "Mismo código de modelo" }
          : { verdict: "different", reason: "Otro código de modelo" };
      }
      if (a.manufacturer && b.manufacturer && a.manufacturer !== b.manufacturer) {
        return { verdict: "different", reason: "Otro fabricante" };
      }
      const sim = jaccard(a.lineTokens, b.lineTokens);
      if (sim >= 0.8) return { verdict: "same", reason: "Títulos casi iguales" };
      if (sim < 0.3) return { verdict: "different", reason: "Títulos distintos" };
      return { verdict: "ambiguous", reason: "Títulos parecidos" };
    }
  }
}
