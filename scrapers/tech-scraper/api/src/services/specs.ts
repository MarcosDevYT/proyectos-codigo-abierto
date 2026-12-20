/**
 * Extracción de specs desde el título de un producto.
 *
 * Cada tienda escribe distinto el mismo producto ("ASUS DUAL GeForce RTX
 * 5060 8GB GDDR7 OC" contra "ASUS NVIDIA GeForce RTX 5060 8GB Dual OC").
 * Para compararlos sacamos lo que identifica al producto: categoría,
 * fabricante, chip/modelo, memoria y las palabras de línea (DUAL, OC, EVO...).
 */

import { isBundle, normalize } from "../core/text";

export type Category = "gpu" | "cpu" | "monitor" | "other";

export interface Specs {
  category: Category;
  /** Fabricante del producto (ASUS, MSI...), no del chip. */
  manufacturer: string | null;
  /** Identidad del chip/modelo: "rtx 5060 ti", "ryzen 5 5600x", "i5 12400f". */
  model: string | null;
  /** Modelo sin sufijo, para encontrar variantes: "ryzen 5 5600", "rtx 5060". */
  modelBase: string | null;
  memoryGb: number | null;
  sizeInches: number | null;
  refreshHz: number | null;
  /** Códigos alfanuméricos largos (part numbers, "27gn750", "va27ehf"). */
  codes: string[];
  /** Palabras que distinguen la versión dentro del mismo modelo. */
  lineTokens: string[];
  /** Combo, kit, PC armada o notebook que incluye el componente. */
  bundle: boolean;
}

/** Alias → nombre canónico del fabricante. */
const MANUFACTURERS: Record<string, string> = {
  asus: "asus", rog: "asus", tuf: "asus",
  msi: "msi",
  gigabyte: "gigabyte", aorus: "gigabyte",
  zotac: "zotac", palit: "palit", pny: "pny", inno3d: "inno3d", galax: "galax", gainward: "gainward",
  sapphire: "sapphire", powercolor: "powercolor", xfx: "xfx", asrock: "asrock", biostar: "biostar",
  evga: "evga", colorful: "colorful", maxsun: "maxsun",
  samsung: "samsung", lg: "lg", aoc: "aoc", viewsonic: "viewsonic", philips: "philips", benq: "benq",
  dell: "dell", hp: "hp", lenovo: "lenovo", acer: "acer", gamemax: "gamemax", noblex: "noblex",
  redragon: "redragon", logitech: "logitech", hyperx: "hyperx", corsair: "corsair", razer: "razer",
  kingston: "kingston", fury: "kingston", adata: "adata", xpg: "adata", crucial: "crucial", patriot: "patriot",
  wd: "wd", western: "wd", seagate: "seagate", teamgroup: "teamgroup", team: "teamgroup",
  thermaltake: "thermaltake", nzxt: "nzxt", deepcool: "deepcool", sentey: "sentey", lyonn: "lyonn",
};

/** CPUs: el fabricante es el del chip. */
const CPU_VENDORS = new Set(["amd", "intel"]);

/** Palabras que no distinguen una versión de otra. */
const STOPWORDS = new Set([
  "placa", "de", "video", "geforce", "nvidia", "radeon", "amd", "intel", "gddr5", "gddr6", "gddr6x", "gddr7",
  "procesador", "micro", "cpu", "monitor", "gamer", "gaming", "con", "sin", "y", "para", "the", "edition",
  "graphics", "card", "pcie", "pci", "express", "x16", "gb", "bits", "bit", "hdmi", "dp", "displayport",
  "led", "pulgadas", "pulg", "full", "hd", "fhd", "core", "ryzen", "series", "serie", "nuevo", "new", "box",
  "the", "black", "negro", "white", "blanco", "rgb",
]);

const GPU_RE = /\b(rtx|gtx|rx)\s?(\d{3,4})\s?(ti|super|xtx|xt|gre)?\b/;
const ARC_RE = /\barc\s?([ab]\d{3})\b/;
// El sufijo va pegado al número: "5600x", no "5600 sin video".
const RYZEN_RE = /\bryzen\s?([3579])\s?(\d{4})([a-z][a-z0-9]{0,3})?\b/;
const INTEL_RE = /\b(i[3579])\s?(\d{4,5})([a-z]{0,2})\b/;
const ULTRA_RE = /\bultra\s?([579])\s?(\d{3})([a-z]{0,2})\b/;

/** Separa "rtx5060" en "rtx 5060" sin romper "ddr5" ni "i5". */
function prepare(title: string): string {
  return normalize(title).replace(/\b([a-z]{2,})(\d{3,})/g, "$1 $2");
}

export function extractSpecs(title: string): Specs {
  const text = prepare(title);
  const words = text.split(" ");

  const manufacturer = words.map((w) => MANUFACTURERS[w]).find(Boolean) ?? null;
  let category: Category = "other";
  let model: string | null = null;
  let modelBase: string | null = null;
  const modelWords = new Set<string>();

  const gpu = text.match(GPU_RE);
  const arc = text.match(ARC_RE);
  const ryzen = text.match(RYZEN_RE);
  const intel = text.match(ULTRA_RE) ?? text.match(INTEL_RE);

  if (gpu) {
    category = "gpu";
    modelBase = `${gpu[1]} ${gpu[2]}`;
    model = gpu[3] ? `${modelBase} ${gpu[3]}` : modelBase;
    [gpu[1], gpu[2], gpu[3]].forEach((w) => w && modelWords.add(w));
  } else if (arc) {
    category = "gpu";
    model = modelBase = `arc ${arc[1]}`;
    modelWords.add("arc").add(arc[1]!);
  } else if (ryzen) {
    category = "cpu";
    modelBase = `ryzen ${ryzen[1]} ${ryzen[2]}`;
    model = ryzen[3] ? `${modelBase}${ryzen[3]}` : modelBase;
    modelWords.add(ryzen[1]!).add(ryzen[2]!).add(`${ryzen[2]}${ryzen[3] ?? ""}`);
  } else if (intel) {
    category = "cpu";
    const family = intel[0].startsWith("ultra") ? `ultra ${intel[1]}` : intel[1]!;
    modelBase = `${family} ${intel[2]}`;
    model = `${modelBase}${intel[3] ?? ""}`;
    family.split(" ").forEach((w) => modelWords.add(w));
    modelWords.add(intel[2]!).add(`${intel[2]}${intel[3] ?? ""}`);
  } else if (/\bmonitor\b/.test(text)) {
    category = "monitor";
  }

  const sizeMatch = title.match(/(\d{2}(?:[.,]\d)?)\s?(?:"|''|”|pulgadas|pulg\b)/i);
  const hzMatch = text.match(/\b(\d{2,3})\s?hz\b/);
  const memMatch = text.match(/\b(\d{1,2})\s?gb\b/);

  // Códigos: tokens con letras y números de 4+ caracteres ("k552", "27gn750",
  // "ls27d300galxzb") que no sean el chip, medidas ni tipos de memoria.
  const isMeasure = (w: string) => /^\d+(gb|tb|mb|hz|mhz|ghz|w|mm|ms|nm|p|k)$/.test(w) || /^g?ddr\d/.test(w);
  const codes = words.filter(
    (w) => w.length >= 4 && /\d/.test(w) && /[a-z]/.test(w) && !isMeasure(w) && !modelWords.has(w),
  );

  const lineTokens = words.filter(
    (w) =>
      w.length > 1 &&
      !STOPWORDS.has(w) &&
      !modelWords.has(w) &&
      !MANUFACTURERS[w] &&
      !CPU_VENDORS.has(w) &&
      !/^\d+$/.test(w) &&
      !isMeasure(w),
  );

  return {
    category,
    manufacturer: category === "cpu" ? (words.find((w) => CPU_VENDORS.has(w)) ?? (ryzen ? "amd" : "intel")) : manufacturer,
    model,
    modelBase,
    memoryGb: category === "gpu" && memMatch ? Number(memMatch[1]) : null,
    sizeInches: sizeMatch ? Number(sizeMatch[1]!.replace(",", ".")) : null,
    refreshHz: hzMatch ? Number(hzMatch[1]) : null,
    codes: [...new Set(codes)],
    lineTokens: [...new Set(lineTokens)],
    bundle: isBundle(title),
  };
}

/**
 * La búsqueda que mandamos a las tiendas para encontrar el mismo producto.
 * Va amplia a propósito (sólo el chip): el matcher decide después qué es el
 * mismo producto y qué es una variante.
 */
export function searchQueryFor(specs: Specs, title: string): string {
  if (specs.category === "gpu" && specs.modelBase) return specs.modelBase;
  if (specs.category === "cpu" && specs.modelBase) return specs.modelBase;
  if (specs.category === "monitor") {
    const parts = ["monitor", specs.manufacturer, specs.sizeInches ? String(Math.round(specs.sizeInches)) : null];
    return parts.filter(Boolean).join(" ");
  }
  // Otros: tipo de producto (primera palabra distintiva, ej. "teclado") +
  // fabricante + código de modelo si hay; si no, las primeras palabras.
  const type = specs.lineTokens[0];
  const parts = specs.codes.length
    ? [type, specs.manufacturer, specs.codes[0]]
    : [specs.manufacturer, ...specs.lineTokens.slice(0, 3)];
  return parts.filter(Boolean).join(" ") || normalize(title).split(" ").slice(0, 4).join(" ");
}
