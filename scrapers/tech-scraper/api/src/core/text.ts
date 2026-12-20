/**
 * Utilidades de texto: precios en formato argentino, normalización y
 * relevancia de un título contra la búsqueda.
 */

/** "$ 1.234.567,89" → 1234567.89. Devuelve null si no hay número. */
export function parseArs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = raw.replace(/\s/g, "").match(/\d[\d.]*(,\d+)?/);
  if (!match) return null;
  const value = Number(match[0].replace(/\./g, "").replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokens(text: string): string[] {
  return normalize(text).split(" ").filter(Boolean);
}

/**
 * Tokens para comparar modelos: separa "rtx4060" en "rtx 4060", pero deja
 * juntos "ddr5", "i5" o "b550", donde letras y número son un solo nombre.
 */
function modelTokens(text: string): string[] {
  return normalize(text)
    .replace(/\b([a-z]{2,})(\d{3,})/g, "$1 $2")
    .split(" ")
    .filter(Boolean);
}

/** Sufijos de modelo: "5600" matchea "5600x" o "4060ti" (con menos peso). */
const MODEL_SUFFIX = /^(x|xt|x3d|g|gt|ge|f|k|kf|ks|t|ti|s|h|hx|u|a|super)$/;

/** Variantes que, separadas del número, cambian el modelo ("4060 Ti", "6750 XT"). */
const VARIANT_WORDS = new Set(["ti", "super", "xt", "xtx", "x3d", "gre"]);

/** Palabras que delatan un combo/kit/PC armada en vez del componente suelto. */
const BUNDLE_WORDS = /\b(kit|combo|pc|notebook|computadora|equipo)\b/;

/** 1 = exacto, 0.75 = mismo número con sufijo de modelo, 0 = no matchea. */
function numberCredit(token: string, titleToken: string | undefined): number {
  if (!titleToken) return 0;
  if (titleToken === token) return 1;
  if (titleToken.startsWith(token) && MODEL_SUFFIX.test(titleToken.slice(token.length))) return 0.75;
  return 0;
}

/**
 * Qué tan bien un título responde a la búsqueda, de 0 a 1.
 *
 * Los tokens con dígitos ("4060", "5600x", "27") distinguen un modelo de
 * otro, así que son obligatorios y se comparan token a token: "5600" no
 * matchea "5600MHz" y "ryzen 5" no matchea una memoria "DDR5". Un número
 * corto ("5", "27") tiene que aparecer pegado a la palabra que lo precede en
 * la búsqueda ("ryzen 5", "monitor 27"). Las búsquedas de las tiendas son
 * laxas (buscar "ryzen 5" en Venex trae Ryzen 3) y esto filtra ese ruido.
 *
 * Kits, combos y PCs armadas valen la mitad salvo que se los busque: quien
 * busca "rtx 4060" quiere la placa suelta.
 */
export function relevance(query: string, title: string): number {
  const q = modelTokens(query);
  if (q.length === 0) return 0;
  const t = modelTokens(title);

  let credit = 0;
  for (let i = 0; i < q.length; i++) {
    const token = q[i]!;

    if (!/\d/.test(token)) {
      if (t.includes(token) || (token.length >= 4 && t.some((w) => w.startsWith(token)))) credit++;
      continue;
    }

    let best = 0;
    const prev = q[i - 1];
    const shortNumber = /^\d{1,2}$/.test(token);
    for (let j = 0; j < t.length; j++) {
      let c = numberCredit(token, t[j]);
      if (c === 0) continue;
      if (shortNumber && prev) {
        // "ryzen 5": pegado a la palabra anterior vale entero; suelto en otro
        // lugar del título ("Monitor Samsung 27"") vale menos.
        const prevWord = t[j - 1];
        const adjacent = prevWord === prev || (prev.length >= 4 && !!prevWord?.startsWith(prev));
        if (!adjacent) c *= 0.6;
      }
      // "4060" no es "4060 Ti": misma familia, otra placa.
      const next = t[j + 1];
      if (next && VARIANT_WORDS.has(next) && !q.includes(next)) c *= 0.75;
      best = Math.max(best, c);
    }
    if (best === 0) return 0;
    credit += best;
  }

  let score = credit / q.length;
  if (isBundle(title) && !BUNDLE_WORDS.test(normalize(query))) score *= 0.5;
  return score;
}

/** Componentes que, después de un "+", indican un combo ("Mother X + Procesador Y"). */
const BUNDLED_COMPONENT = /\+\s*(kit\s+)?(mother|motherboard|procesador|micro|placa|memoria|ram|ssd|disco|fuente|gabinete|monitor|teclado|mouse|auricular)/i;

/** "AM4 + Wraith Stealth Cooler" es un procesador con su cooler, no un combo. */
export function isBundle(title: string): boolean {
  return BUNDLE_WORDS.test(normalize(title)) || BUNDLED_COMPONENT.test(title);
}

/** Usados, outlet o reacondicionados: se muestran, pero no compiten por destacados. */
export function isUsed(title: string): boolean {
  return /\b(usado|reacondicionado|refurbished|open ?box|outlet)\b/i.test(title);
}

export function discountPct(current: number | null, previous: number | null): number | null {
  if (!current || !previous || previous <= current) return null;
  return Math.round((1 - current / previous) * 100);
}

export function absoluteUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

export function cleanText(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}
