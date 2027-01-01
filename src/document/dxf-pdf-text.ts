import type { PDFDocument, PDFFont, PDFPage } from "pdf-lib";
import type { DxfText } from "./dxf-geom.ts";
import { unicodeWords, type WordRun } from "./pdf-unicode.ts";

/**
 * A DXF plan's words as PDF text operators in Helvetica, black. DXF gives a
 * text's capital height; Helvetica's capitals are 0.718 of its size, and its
 * descent 0.207.
 */

const CAP = 0.718;
const DESCENT = 0.207;
/** Words smaller than this on the page (points) can't be read at any zoom; they are left out. */
const MIN_SIZE_PT = 0.25;

const num = (v: number): string => {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? "0" : String(r);
};

/** How the words are drawn: Helvetica, and for a letter it lacks (Ω, Cyrillic, Chinese) the face that has it. */
export type DxfPen = {
  readonly runsOf: (line: string) => readonly WordRun[];
  readonly font: PDFFont;
  /** The name the page calls a font by. */
  readonly keyOf: (font: PDFFont) => string;
};

/** A pen for these words. The other faces are read only when a word needs one, and a letter no face has prints as "?". */
export async function dxfPen(pdf: PDFDocument, page: PDFPage, font: PDFFont, texts: readonly DxfText[]): Promise<DxfPen> {
  const has = new Set(font.getCharacterSet());
  const lacks = (words: string): boolean => Array.from(words).some((letter) => !has.has(letter.codePointAt(0)!));
  const asked = (line: string): WordRun[] => [{ text: Array.from(line, (letter) => (lacks(letter) ? "?" : letter)).join("") }];
  // With no internet the faces may not load: the plan still comes in, with "?" for those letters.
  const runsOf = await unicodeWords(pdf, texts.flatMap((text) => text.lines), lacks).catch(() => asked);
  const keys = new Map<PDFFont, string>();
  return {
    runsOf,
    font,
    keyOf(one) {
      const key = keys.get(one) ?? page.node.newFontDictionary(one.name, one.ref).toString();
      keys.set(one, key);
      return key;
    },
  };
}

/** Chinese and Japanese break between any two letters. */
const PIECES = /\s+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu;

/** Break a line into lines no wider than `width` points, at spaces. */
function wrapLine(line: string, width: number, measure: (s: string) => number): string[] {
  if (!(width > 0) || measure(line) <= width) return [line];
  const out: string[] = [];
  let current = "";
  for (const piece of line.match(PIECES) ?? []) {
    if (current.trim() && piece.trim() && measure(current + piece) > width) {
      out.push(current.trimEnd());
      current = piece;
    } else current += piece;
  }
  if (current.trim()) out.push(current.trimEnd());
  return out;
}

/**
 * Text operators for every word. `at` turns drawing units into page points; `k`
 * is page points per drawing unit.
 */
export function dxfPdfText(texts: readonly DxfText[], pen: DxfPen, at: (x: number, y: number) => [number, number], k: number): string {
  const out: string[] = [];
  for (const text of texts) {
    let wf = text.widthFactor;
    const wide = (words: string, size: number): number => pen.runsOf(words).reduce((sum, run) => sum + (run.font ?? pen.font).widthOfTextAtSize(run.text, size), 0) * wf;
    let base = (text.height * k) / CAP;
    const natural = text.fit ? wide(text.lines[0]!, base) : 0;
    if (text.fit && natural > 0) {
      const stretch = (text.fit.across * k) / natural;
      if (text.fit.tall) base *= stretch;
      else wf *= stretch;
    }
    if (!Number.isFinite(base) || !Number.isFinite(wf)) continue;
    const lines = text.lines.flatMap((line, i) => {
      const size = base * (text.sizes?.[i] ?? 1);
      return wrapLine(line, text.wrap * k, (words) => wide(words, size)).map((words) => ({ words, size, cap: size * CAP }));
    });
    const drops = lines.map((line, i) => (i === 0 ? 0 : text.spacing * line.cap));
    const tall = lines[0]!.cap + drops.reduce((sum, drop) => sum + drop, 0);
    // The first baseline, measured up from the anchor in the text's own frame.
    const top = lines[0]!.cap;
    let y = text.v === "top" ? -top : text.v === "middle" ? tall / 2 - top : text.v === "bottom" ? tall - top + (lines.length === 1 ? DESCENT * lines[0]!.size : 0) : 0;
    const [ax, ay] = at(text.at.x, text.at.y);
    const [c, s] = [Math.cos(text.rotation), Math.sin(text.rotation)];
    lines.forEach(({ words, size }, i) => {
      y -= drops[i]!;
      if (!words.trim() || size < MIN_SIZE_PT) return;
      const w = wide(words, size);
      let x = text.h === "left" ? 0 : text.h === "center" ? -w / 2 : -w;
      for (const run of pen.runsOf(words)) {
        const font = run.font ?? pen.font;
        const ink = run.ink?.(size).trimEnd() ?? `${font.encodeText(run.text).toString()} Tj`;
        out.push(`BT ${pen.keyOf(font)} ${num(size)} Tf ${num(wf * c)} ${num(wf * s)} ${num(-s)} ${num(c)} ${num(ax + x * c - y * s)} ${num(ay + x * s + y * c)} Tm ${ink} ET`);
        x += font.widthOfTextAtSize(run.text, size) * wf;
      }
    });
  }
  return out.length > 0 ? `0 0 0 rg\n${out.join("\n")}` : "";
}
