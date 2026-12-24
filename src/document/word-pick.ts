import type { Point } from "./geom.ts";
import type { PlanTextBox } from "./plan-text.ts";

/**
 * Text Select's rule: which words of the plan a drag takes. A plan's words are labels spread over the
 * page, not lines of a page of prose, so the drag's box says it: every run it touches, and in a run
 * only the letters under it. Pure: the drag and the plan's word boxes in, the pieces out, in reading order.
 */
export type WordPiece = { readonly text: string; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

export function wordsUnder(a: Point, b: Point, words: readonly PlanTextBox[]): WordPiece[] {
  const [x0, x1] = [Math.min(a.xIn, b.xIn), Math.max(a.xIn, b.xIn)];
  const [y0, y1] = [Math.min(a.yIn, b.yIn), Math.max(a.yIn, b.yIn)];
  const out: WordPiece[] = [];
  for (const word of words) {
    const n = word.text.length;
    if (word.own || n === 0 || word.x1 < x0 || word.x0 > x1 || word.y1 < y0 || word.y0 > y1) continue;
    // A run set up the page is taken whole: its box does not say which end it starts at.
    if (n > 1 && word.y1 - word.y0 > (word.x1 - word.x0) * 1.5) {
      out.push({ text: word.text, x0: word.x0, y0: word.y0, x1: word.x1, y1: word.y1 });
      continue;
    }
    const each = (word.x1 - word.x0) / n;
    const from = Math.max(0, Math.round((x0 - word.x0) / each));
    const to = Math.min(n, Math.round((x1 - word.x0) / each));
    const text = word.text.slice(from, to);
    if (!text.trim()) continue;
    out.push({ text, x0: word.x0 + from * each, y0: word.y0, x1: word.x0 + to * each, y1: word.y1 });
  }
  return inReadingOrder(out);
}

/** The whole word under a point, for a double-click. */
export function wordAt(p: Point, words: readonly PlanTextBox[]): WordPiece | null {
  for (const word of words) {
    if (word.own || p.xIn < word.x0 || p.xIn > word.x1 || p.yIn < word.y0 || p.yIn > word.y1) continue;
    const n = word.text.length;
    if (n === 0) continue;
    if (n > 1 && word.y1 - word.y0 > (word.x1 - word.x0) * 1.5) return { ...word };
    const each = (word.x1 - word.x0) / n;
    const at = Math.min(n - 1, Math.floor((p.xIn - word.x0) / each));
    if (word.text[at] === " ") return null;
    const from = word.text.lastIndexOf(" ", at) + 1;
    const next = word.text.indexOf(" ", at);
    const to = next < 0 ? n : next;
    return { text: word.text.slice(from, to), x0: word.x0 + from * each, y0: word.y0, x1: word.x0 + to * each, y1: word.y1 };
  }
  return null;
}

const sameLine = (a: WordPiece, b: WordPiece): boolean => Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2) < Math.min(a.y1 - a.y0, b.y1 - b.y0) / 2;

function lines(pieces: readonly WordPiece[]): WordPiece[][] {
  const rows: WordPiece[][] = [];
  for (const piece of [...pieces].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1))) {
    const row = rows.at(-1);
    if (row && sameLine(row[0]!, piece)) row.push(piece);
    else rows.push([piece]);
  }
  return rows.map((row) => row.sort((a, b) => a.x0 - b.x0));
}

const inReadingOrder = (pieces: readonly WordPiece[]): WordPiece[] => lines(pieces).flat();

/** What Copy puts on the clipboard: a line for each line of words. */
export const wordsText = (pieces: readonly WordPiece[]): string => lines(pieces).map((row) => row.map((piece) => piece.text.trim()).join(" ")).join("\n");

export type WordMark = "highlight" | "underline" | "squiggly" | "strikeout";

/** Survey's first colours for a mark on words (src/utils/pdfTextMarkup.js). */
export const WORD_MARK_PAINT: Readonly<Record<WordMark, { readonly color: string; readonly opacity: number }>> = {
  highlight: { color: "#f5c229", opacity: 0.4 },
  underline: { color: "#ef3029", opacity: 1 },
  squiggly: { color: "#15803d", opacity: 1 },
  strikeout: { color: "#3d63dc", opacity: 1 },
};

/** The line a mark draws on one piece: its points and how heavy it is, in inches. */
export function wordMarkLine(mark: WordMark, piece: WordPiece, heaviestIn: number): { points: Point[]; weightIn: number } {
  const up = piece.y1 - piece.y0 > (piece.x1 - piece.x0) * 1.5 && piece.text.length > 1;
  // Read across the words, whichever way they are set: `u` runs along them, `v` down through them.
  const [u0, u1, v0, v1] = up ? [piece.y0, piece.y1, piece.x0, piece.x1] : [piece.x0, piece.x1, piece.y0, piece.y1];
  const at = (u: number, v: number): Point => (up ? { xIn: v, yIn: u } : { xIn: u, yIn: v });
  const high = v1 - v0;
  const thin = Math.min(heaviestIn, Math.max(1 / 144, high * 0.08));
  if (mark === "highlight") {
    const weightIn = Math.min(heaviestIn, high * 1.15);
    const inset = Math.min(weightIn / 2, (u1 - u0) / 2.5);
    return { points: [at(u0 + inset, (v0 + v1) / 2), at(u1 - inset, (v0 + v1) / 2)], weightIn };
  }
  if (mark === "strikeout") return { points: [at(u0, (v0 + v1) / 2), at(u1, (v0 + v1) / 2)], weightIn: thin };
  if (mark === "underline") return { points: [at(u0, v1), at(u1, v1)], weightIn: thin };
  const step = Math.max(high * 0.14, 0.01);
  const count = Math.max(4, Math.round((u1 - u0) / step));
  const points = Array.from({ length: count + 1 }, (_, i) => at(u0 + ((u1 - u0) * i) / count, v1 + (i % 2 ? high * 0.08 : -high * 0.02)));
  return { points, weightIn: thin };
}
