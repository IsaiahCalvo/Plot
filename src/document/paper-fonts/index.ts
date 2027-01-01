import { PAPER_FONTS, type PaperFont, type PaperFontData } from "./types.ts";

/**
 * The faces a generated typical prints in: Carlito (Calibri's metric twin),
 * Liberation Sans (Arial's) and DejaVu Sans (Verdana's stand-in, fitted per run),
 * the same advance widths the generator measured.
 * Each is a small WinAnsi cut (scripts/typical-gen/paper-fonts.py), loaded
 * only when a set prints or paints a generated typical.
 */

export { PAPER_FONTS, type PaperFont, type PaperFontData } from "./types.ts";

/** The code the ohm sign takes in an embedded face (unused in WinAnsi). */
export const OHM_CODE = 0x81;

const LOADERS: { readonly [K in PaperFont]: () => Promise<{ default: PaperFontData }> } = {
  carlito: () => import("./carlito.ts"),
  "carlito-bold": () => import("./carlito-bold.ts"),
  "carlito-italic": () => import("./carlito-italic.ts"),
  liberation: () => import("./liberation.ts"),
  "liberation-bold": () => import("./liberation-bold.ts"),
  "liberation-italic": () => import("./liberation-italic.ts"),
  "liberation-bold-italic": () => import("./liberation-bold-italic.ts"),
  dejavu: () => import("./dejavu.ts"),
  "dejavu-bold": () => import("./dejavu-bold.ts"),
  "dejavu-italic": () => import("./dejavu-italic.ts"),
  "dejavu-bold-italic": () => import("./dejavu-bold-italic.ts"),
  "liberation-narrow": () => import("./liberation-narrow.ts"),
};

const loaded = new Map<PaperFont, Promise<PaperFontData>>();

export function loadPaperFont(font: PaperFont): Promise<PaperFontData> {
  let hit = loaded.get(font);
  if (!hit) {
    hit = LOADERS[font]().then(
      (module) => module.default,
      (error: unknown) => {
        // A failure is not kept: the next print asks again.
        loaded.delete(font);
        throw error;
      },
    );
    loaded.set(font, hit);
  }
  return hit;
}

/** The PDF resource name a face goes by on every page. */
export function paperFontResource(font: PaperFont): string {
  return `PF${PAPER_FONTS.indexOf(font)}`;
}

/** The same face for a halo run, its words reading as nothing (pdf-paper-fonts.ts). */
export function paperHaloResource(font: PaperFont): string {
  return `PH${PAPER_FONTS.indexOf(font)}`;
}

/** The face for a typical-gen text style. Carlito has no bold italic: bold stands in, as the metrics do. */
export function paperFontFor(face: "calibri" | "arial" | "verdana", bold: boolean, italic: boolean): PaperFont {
  if (face === "calibri") return bold ? "carlito-bold" : italic ? "carlito-italic" : "carlito";
  // Verdana (550 Madison) prints in DejaVu Sans, as the screen draws it; print-typical-gen.ts fits each run to his width.
  if (face === "verdana") return bold && italic ? "dejavu-bold-italic" : bold ? "dejavu-bold" : italic ? "dejavu-italic" : "dejavu";
  if (bold && italic) return "liberation-bold-italic";
  return bold ? "liberation-bold" : italic ? "liberation-italic" : "liberation";
}

/** Liberation Sans of the same weight, for an Ω Carlito cannot print. */
export function ohmFallback(font: PaperFont): PaperFont {
  if (!font.startsWith("carlito")) return font;
  return font === "carlito-bold" ? "liberation-bold" : font === "carlito-italic" ? "liberation-italic" : "liberation";
}

const CP1252_HIGH: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98,
  0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
  0x03a9: OHM_CODE, 0x2126: OHM_CODE,
  // The minus sign the panel terminals print (12V− (AUX)) has no WinAnsi code; the en dash is the same stroke.
  0x2212: 0x96,
};

/** One character's code in an embedded face, or "?" when the face has none. */
export function paperCode(ch: string): number {
  const u = ch.codePointAt(0) ?? 63;
  if (u >= 0x20 && u <= 0x7e) return u;
  if (u >= 0xa0 && u <= 0xff) return u;
  return CP1252_HIGH[u] ?? 63;
}

/** A PDF string literal body for text in an embedded face: escapes and octal codes. */
export function paperString(text: string): string {
  let out = "";
  for (const ch of text.replace(/[\t\n\r]+/g, " ")) {
    const code = paperCode(ch);
    if (code === 0x28 || code === 0x29 || code === 0x5c) out += `\\${String.fromCharCode(code)}`;
    else if (code < 0x20 || code > 0x7e) out += `\\${code.toString(8).padStart(3, "0")}`;
    else out += String.fromCharCode(code);
  }
  return out;
}

export function isOhm(ch: string): boolean {
  return ch === "Ω" || ch === "Ω";
}
