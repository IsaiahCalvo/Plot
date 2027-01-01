import { linePieces } from "./line-breaks.ts";
import { calloutFollowing } from "./callout-bend.ts";
import { BOLD, REGULAR } from "./paper-fonts/unicode/widths.ts";
import type { CalloutGeom } from "./shapes.ts";

/** Two base-36 digits a letter, read once into a table by code point. */
function unpacked(rows: Readonly<Record<number, string>>): ReadonlyMap<number, number> {
  return new Map(Object.entries(rows).flatMap(([first, digits]) =>
    Array.from({ length: digits.length / 2 }, (_, i) => [Number(first) + i, Number.parseInt(digits.slice(i * 2, i * 2 + 2), 36)] as const)));
}
/** A letter past ASCII in Liberation Sans (Arial's widths), per 1000 em. The minus sign prints as a hyphen (pdf-write.ts). */
function sansUnits(code: number, bold: boolean): number | undefined {
  if (code === 0x2212) return 333;
  sansWidths ??= { bold: unpacked(BOLD), regular: unpacked(REGULAR) };
  return (bold ? sansWidths.bold : sansWidths.regular).get(code);
}
let sansWidths: { readonly bold: ReadonlyMap<number, number>; readonly regular: ReadonlyMap<number, number> } | null = null;

/**
 * Line breaking for printed Text boxes and Callouts. The screen sets them in
 * bold 9.82 pt (13.09 paper px) Arial, which has Helvetica's widths, with
 * pre-wrap and overflow-wrap:anywhere (src/styles/draw.css `.shape-text`), so
 * explicit line breaks stay, lines wrap at spaces, and a word longer than the
 * box breaks mid-word. The PDF uses Helvetica-Bold (Helvetica for a plan note
 * set regular, UI audit 22); these are its standard
 * advance widths per 1000 em for ASCII 32 to 126.
 */
const HELVETICA_BOLD_WIDTHS = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/**
 * A Text box saved with no size, canvas points: 4.5 pt on 11x17, the floor for text on a drawing (CSM200 212.1D).
 * It was 13 CSS px (9.75 pt, 4.47 pt on 11x17) until 2026-11-10; draw.css `.shape-text` sets the same size.
 */
export const SHAPE_TEXT_PT = 9.82;
export const SHAPE_TEXT_LINE_IN = (SHAPE_TEXT_PT * 1.25) / 72;
export const SHAPE_TEXT_PAD_X_IN = 5 / 96;
export const SHAPE_TEXT_PAD_Y_IN = 4 / 96;
export const SHAPE_TEXT_COLOR = "#16324f";

/**
 * Letters the page fonts print as themselves: ASCII, Latin-1 and the few signs pdf-write.ts maps (Ω, curly quotes,
 * dashes). Every other letter prints in a Unicode face (pdf-unicode.ts).
 */
const PAGE_FONT_SIGNS = new Set([0x03a9, 0x2126, 0x03bc, 0x2026, 0x2018, 0x2019, 0x2013, 0x2014, 0x2212, 0x201c, 0x201d, 0x201e, 0x2028, 0x2029]);

/**
 * How wide a letter the page fonts lack prints, per 1000 em, as the Unicode faces draw it (pdf-unicode.ts), or null
 * for a letter the page fonts print. Measured on the bundled faces: Noto Sans JP sets kanji, kana and full-width forms
 * 1000 wide and half-width kana 500; Noto Emoji sets an emoji 1270 wide. Droid Sans
 * Fallback sets Chinese and Korean 1000 wide too. Joiners, variation selectors, skin tones and
 * accents that sit on the letter before take no room. Counted as a Latin letter (556), a Japanese Location ran past
 * its column into the next in the Issue PDF's Camera Schedule (Plot #733). Accented Latin, Greek, Cyrillic, Hebrew and
 * Thai have each letter's own width: counted as 556, a Greek line broke early or ran out of its Text box.
 */
export function unicodeFaceUnits(code: number, bold = false): number | null {
  if (code < 0x100 || PAGE_FONT_SIGNS.has(code)) return null;
  const own = sansUnits(code, bold);
  if (own !== undefined) return own;
  if (code === 0x200d || (code >= 0xfe00 && code <= 0xfe0f) || (code >= 0x1f3fb && code <= 0x1f3ff) || code === 0x20e3 || (code >= 0xe0020 && code <= 0xe007f)) return 0;
  if ((code >= 0x0300 && code <= 0x036f) || (code >= 0x3099 && code <= 0x309a)) return 0;
  // Vowel points and tone marks of Hebrew, Arabic, Hindi and Thai, and the marks that only say which way words run.
  if (/[\p{Mn}\p{Default_Ignorable_Code_Point}]/u.test(String.fromCodePoint(code))) return 0;
  // A mean over room and device words, joined as they print.
  if ((code >= 0x0600 && code <= 0x08ff) || (code >= 0xfb50 && code <= 0xfdff) || (code >= 0xfe70 && code <= 0xfefc)) return 460;
  if (code >= 0x0900 && code <= 0x097f) return 520;
  if (code >= 0xff61 && code <= 0xffdc) return 500;
  if (/\p{Emoji_Presentation}/u.test(String.fromCodePoint(code))) return 1270;
  // ≤, ≥, ≠ and the other math signs, which Noto Sans Math sets as wide as a digit; √ and ∞ are wider.
  if (code >= 0x2200 && code <= 0x22ff) return code === 0x221a ? 680 : code === 0x221e ? 930 : 573;
  // Arrows, circled numbers, boxes and shapes take a full square, most dingbats a little less.
  if ((code >= 0x2190 && code <= 0x21ff) || (code >= 0x2460 && code <= 0x26ff)) return 1000;
  if ((code >= 0x2300 && code <= 0x23ff) || (code >= 0x2700 && code <= 0x27bf)) return 900;
  if (EMOJI.test(String.fromCodePoint(code))) return 1270;
  if (
    (code >= 0x1100 && code <= 0x115f) || (code >= 0x2e80 && code <= 0xa4cf) || (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) || (code >= 0xfe30 && code <= 0xfe4f) || (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) || (code >= 0x20000 && code <= 0x3fffd)
  ) return 1000;
  return 556;
}

const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/u;

/** A word's width in inches: Latin letters from `latin` (scaled by `latinScale`), every other letter as its Unicode face sets it. */
function widthIn(text: string, sizePt: number, latin: readonly number[], latinScale = 1): number {
  const bold = latin === HELVETICA_BOLD_WIDTHS;
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    const wide = unicodeFaceUnits(code, bold);
    units += wide ?? (latin[code - 32] ?? sansUnits(code, bold) ?? 556) * latinScale;
  }
  return (units / 1000) * (sizePt / 72);
}

export function boldWidthIn(text: string, sizePt: number): number {
  return widthIn(text, sizePt, HELVETICA_BOLD_WIDTHS);
}

/**
 * A Text box's line cut at its tabs, each piece with where it starts from the line's own start: a tab goes to the next
 * stop, one every eight spaces, and never less than half a space, as the browser sets it (Blink `TabWidth`). Cells
 * copied from Excel have a tab between them: printed as one space, their columns no longer stood under each other.
 */
export function tabPieces(line: string, sizePt: number, regular = false): { readonly text: string; readonly atIn: number }[] {
  const widthOf = regular ? regularWidthIn : boldWidthIn;
  if (!line.includes("\t")) return [{ text: line, atIn: 0 }];
  const space = widthOf(" ", sizePt);
  let at = 0;
  return line.split("\t").map((text, index) => {
    if (index) {
      const left = space * 8 - (at % (space * 8));
      at += left < space / 2 ? left + space * 8 : left;
    }
    const piece = { text, atIn: at };
    at += widthOf(text, sizePt);
    return piece;
  });
}

/** A Text box's line in inches, its tabs counted as far as they go. */
export function lineWidthIn(line: string, sizePt: number, regular = false): number {
  const last = tabPieces(line, sizePt, regular).at(-1)!;
  return last.atIn + (regular ? regularWidthIn : boldWidthIn)(last.text, sizePt);
}

type Width = (text: string, sizePt: number) => number;

function breakWord(word: string, maxIn: number, sizePt: number, widthOf: Width): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const ch of word) {
    if (current && widthOf(current + ch, sizePt) > maxIn) {
      pieces.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) {
    pieces.push(current);
  }
  return pieces;
}

export function wrapShapeText(text: string, maxIn: number, sizePt = SHAPE_TEXT_PT, regular = false): string[] {
  const widthOf: Width = (words, size) => lineWidthIn(words, size, regular);
  const lines: string[] = [];
  for (const paragraph of text.replaceAll("\r\n", "\n").split("\n")) {
    let line = "";
    for (const word of linePieces(paragraph)) {
      const candidate = line + word;
      if (!line || widthOf(candidate.trimEnd(), sizePt) <= maxIn) {
        line = candidate;
        if (widthOf(line.trimEnd(), sizePt) > maxIn) {
          const pieces = breakWord(line, maxIn, sizePt, widthOf);
          lines.push(...pieces.slice(0, -1));
          line = pieces[pieces.length - 1] ?? "";
        }
        continue;
      }
      lines.push(line.trimEnd());
      line = word;
      if (widthOf(line.trimEnd(), sizePt) > maxIn) {
        const pieces = breakWord(line, maxIn, sizePt, widthOf);
        lines.push(...pieces.slice(0, -1));
        line = pieces[pieces.length - 1] ?? "";
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** Helvetica advance widths per 1000 em, ASCII 32 to 126. */
const HELVETICA_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

export function regularWidthIn(text: string, sizePt: number): number {
  return widthIn(text, sizePt, HELVETICA_WIDTHS);
}

/**
 * A word in the narrow face (Helvetica at `scale` of its width, pdf-write.ts). Only its Latin letters narrow: a
 * Japanese letter or an emoji prints in its own Unicode face at full width.
 */
export function narrowWidthIn(text: string, sizePt: number, scale: number): number {
  return widthIn(text, sizePt, HELVETICA_WIDTHS, scale);
}

/** Words wrapped to `maxIn` in regular Helvetica, at spaces only, for the title block's long lines. */
export function wrapRegularText(text: string, maxIn: number, sizePt: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && regularWidthIn(candidate, sizePt) > maxIn) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
}

/**
 * The height a Text box or Callout needs for its words at its width: the
 * padding plus one line pitch per wrapped line. Type is paper-sized (9.75 pt,
 * the same on the desk and in the PDF), so the box grows to fit its words
 * instead of cutting them. A box drawn taller than its words keeps its height.
 */
export function shapeTextHeightIn(text: string, widthIn: number, sizePt = SHAPE_TEXT_PT, regular = false): number {
  const lines = wrapShapeText(text, Math.max(0, widthIn - SHAPE_TEXT_PAD_X_IN * 2), sizePt, regular);
  const count = Math.max(1, lines.length);
  return Math.round((SHAPE_TEXT_PAD_Y_IN * 2 + count * shapeLineIn(sizePt)) * 10000) / 10000;
}

/** One line's pitch at a type size: 1.25 of it, as the 9.75 pt Text box. */
export function shapeLineIn(sizePt = SHAPE_TEXT_PT): number {
  return (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
}

function isCallout(geom: object): geom is CalloutGeom {
  return (geom as { readonly kind?: string }).kind === "callout";
}

/** A text geometry grown, never shrunk, to hold its words. A Callout's own bend follows its box. */
export function fitTextGeom<G extends { readonly text: string; readonly widthIn: number; readonly heightIn: number; readonly sizePt?: number; readonly weight?: "regular" }>(geom: G): G {
  // One-line Text in a face of its own (Detach's words, a turned or typeface line) never wraps: measured in the bold
  // print face, a regular line read as two lines and its box doubled in height each time the job was opened.
  if ((geom as { readonly face?: string }).face) return geom;
  const need = shapeTextHeightIn(geom.text, geom.widthIn, geom.sizePt, geom.weight === "regular");
  if (need <= geom.heightIn + 1e-6) return geom;
  const grown = { ...geom, heightIn: need };
  return isCallout(geom) ? (calloutFollowing(geom, grown as unknown as CalloutGeom) as unknown as G) : grown;
}

type Wrapped = { readonly text: string; readonly widthIn: number; readonly heightIn: number; readonly sizePt?: number; readonly weight?: "regular" };

/** Whether a box is just as tall as its wrapped words: Plot set that height, not him, so it may follow the words down again. */
export function textHugsWords(geom: Wrapped): boolean {
  if ((geom as { readonly face?: string }).face) return false;
  return Math.abs(geom.heightIn - shapeTextHeightIn(geom.text, geom.widthIn, geom.sizePt, geom.weight === "regular")) < 1e-3;
}

/** The narrowest box that holds the longest word on one line at this size, so no word breaks mid-word. */
export function widestWordBoxIn(text: string, sizePt = SHAPE_TEXT_PT, regular = false): number {
  const widthOf = regular ? regularWidthIn : boldWidthIn;
  const widest = Math.max(0, ...text.split(/\s+/).map((word) => widthOf(word, sizePt)));
  return Math.round((widest + SHAPE_TEXT_PAD_X_IN * 2 + 0.005) * 10000) / 10000;
}
