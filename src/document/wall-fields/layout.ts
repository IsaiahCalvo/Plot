import { type DetailItem } from "../detail-layout.ts";
import { canvasPt, PAGE_DRAWING_SCALE, titleBaselineIn, TYPE, WALL } from "../paper-tokens.ts";
import { boldWidthIn, wrapRegularText } from "../print-text.ts";
import { TEXT, textWidth, type Prim } from "../typical-gen/geometry.ts";
import { shortBarLabel } from "../typical-gen/net-rack.ts";
import type { WallColumn } from "./columns.ts";

/**
 * A G Sheet's items in Viewport inches, in the detail Sheets' own vocabulary
 * (detail-layout.ts) so the desk and the Issue paint them the same way: one
 * closet's wall layout and rack elevation side by side, split by a thin
 * rule, each a bold title over its drawing. Each column at its own scale, as
 * large as the height and width allow, so the body words print near 9 pt
 * on Arch D (Schneider's 6 to 7 pt on 11 x 17) and the tables under the
 * wall read like the detail Sheets' tables.
 */

const PAD_IN = 0.35;
const lineIn = (pt: number) => (pt / 72) * 1.3;
/** Body words at Schneider's wall-layout labels, 6 pt on 11x17, never larger: a light closet does not print in poster type. */
export const WALL_MAX_SCALE = canvasPt(TYPE.partLabel) / TEXT.body;
/** Schneider's wall-layout titles, 8.04 pt bold on 11x17. */
export const WALL_TITLE_PT = canvasPt(WALL.title);

export type WallSlot = { readonly x: number; readonly w: number };

function titleLines(title: string, inner: number): string[] {
  return boldWidthIn(title, WALL_TITLE_PT) <= inner ? [title] : wrapRegularText(title, inner * 0.92, WALL_TITLE_PT);
}

/** Where a column's drawing starts: 0.25 in under its last title line, the titles on the band (UI audit 5). */
function drawingTop(lines: number): number {
  return titleBaselineIn(WALL.title) + (lines - 1) * lineIn(WALL_TITLE_PT) + 0.25;
}

/**
 * Each column's scale and slot across the Sheet, left to right. Each column
 * is as large as the Sheet's height lets it be, up to WALL_MAX_SCALE, so a
 * short rack prints at full size beside a tall wall (UI audit 22: G02's rack
 * shrank to the wall's height, its unit numbers to 3.4 pt). Schneider draws
 * walls and racks at their own scales too (5.14 and 5.63 pt per inch). When
 * the columns are too wide together, all shrink by the same share.
 */
export function wallFieldSlots(columns: readonly WallColumn[], w: number, h: number): { scale: number; scales: number[]; slots: WallSlot[] } {
  return slotsOf(laidColumns(columns, w, h), w, h);
}

function slotsOf(columns: readonly WallColumn[], w: number, h: number): { scale: number; scales: number[]; slots: WallSlot[] } {
  if (columns.length === 0) return { scale: 1, scales: [], slots: [] };
  const even = w / columns.length - PAD_IN * 2;
  const tall = (c: WallColumn) => Math.max(0.5, h - PAD_IN - drawingTop(titleLines(c.title, even).length)) / c.column.box.h;
  const own = columns.map((c) => Math.min(WALL_MAX_SCALE, tall(c)));
  const wide = (w - PAD_IN * 2 * columns.length) / columns.reduce((s, c, k) => s + c.column.box.w * own[k]!, 0);
  const scales = own.map((s) => s * Math.min(1, wide));
  const scale = Math.min(...scales);
  // Each column as wide as its drawing, the spare width shared out evenly.
  const natural = columns.map((c, k) => c.column.box.w * scales[k]! + PAD_IN * 2);
  const spare = Math.max(0, w - natural.reduce((s, v) => s + v, 0)) / columns.length;
  let x = 0;
  const slots = natural.map((n) => {
    const slot = { x, w: n + spare };
    x += slot.w;
    return slot;
  });
  return { scale, scales, slots };
}

/** A column grows by at least this share before its tables move beside the drawing: a hair more is no reason to change how a Sheet reads. */
const BESIDE_GAIN = 1.03;

/**
 * The columns as this Sheet prints them: each with its tables under the drawing, or beside it where that
 * prints the Sheet's smallest words larger (`WallColumn.beside`). An unsurveyed wall alone on its Sheet
 * runs its tables across. Every reader of a G Sheet lays it out through here, so they all see one choice.
 */
export function laidColumns(columns: readonly WallColumn[], w: number, h: number): readonly WallColumn[] {
  if (!columns.some((c) => c.beside)) return columns;
  const turned = (c: WallColumn): WallColumn => ({ ...c, column: c.beside! });
  if (columns.length === 1 && columns[0]!.kind === "existing") return [turned(columns[0]!)];
  const able = columns.map((c, k) => (c.beside && c.kind !== "existing" ? k : -1)).filter((k) => k >= 0);
  let best = columns;
  let bestScore = score(slotsOf(columns, w, h).scales);
  // Every mix of under and beside: a Sheet holds three columns at most.
  for (let mask = 1; mask < 1 << able.length; mask += 1) {
    const mix = columns.map((c, k) => (able.includes(k) && mask & (1 << able.indexOf(k)) ? turned(c) : c));
    const got = score(slotsOf(mix, w, h).scales);
    if (got.least > bestScore.least * BESIDE_GAIN || (got.least >= bestScore.least && got.sum > bestScore.sum * BESIDE_GAIN)) {
      best = mix;
      bestScore = got;
    }
  }
  return best;
}

function score(scales: readonly number[]): { least: number; sum: number } {
  return { least: Math.min(...scales), sum: scales.reduce((s, v) => s + v, 0) };
}

const smallMemo = new WeakMap<object, number>();

/** The smallest text size a column draws, in its own units. */
function smallestWords(column: WallColumn["column"]): number {
  let small = smallMemo.get(column);
  if (small === undefined) {
    small = TEXT.body;
    for (const p of column.drawing.prims) if (p.t === "text" && p.s.trim() && p.size < small) small = p.size;
    smallMemo.set(column, small);
  }
  return small;
}

/** No word on a wall or rack Sheet prints smaller than this, in points on 11x17 (`plot job check`, text height). */
export const WALL_MIN_TEXT_PT = 4.5;

/** A text size in a column's own units, as points on 11x17 at a scale. */
export function printedPt(size: number, scale: number): number {
  return (size / TEXT.body) * TYPE.partLabel * (scale / WALL_MAX_SCALE);
}

/**
 * The column with its line weights set so they print at the weights the drawing names, in
 * points on 11x17, whatever scale the Sheet gives it: plywood stays 0.25 pt and an
 * enclosure 0.72 pt when the wall grows to fill a light closet's Sheet (11x17 sizes, 2026-10-04).
 */
export function printedWeights(column: WallColumn["column"], scale: number): WallColumn["column"] {
  const k = PAGE_DRAWING_SCALE / scale;
  if (!(k > 0)) return column;
  // The floor under every word: where a crowded Sheet shrinks a column, its smallest words stop at 4.5 pt.
  // A rack's unit numbers are 5 pt where the labels are 6 pt, so they went under first (Kent Place G02, 4.43 pt).
  const floor = (WALL_MIN_TEXT_PT * TEXT.body * WALL_MAX_SCALE) / (TYPE.partLabel * scale);
  const low = printedPt(smallestWords(column), scale) < WALL_MIN_TEXT_PT;
  if (Math.abs(k - 1) < 1e-9 && !low) return column;
  const prims = column.drawing.prims.map((p) => {
    if (p.t === "text") return low && p.size < floor ? raised(p, floor) : p;
    const q = { ...p } as Record<string, unknown>;
    for (const key of ["w", "sw"] as const) if (typeof q[key] === "number" && key in p && (key === "sw" || p.t !== "rect")) q[key] = (q[key] as number) * k;
    if (Array.isArray(q.dash)) q.dash = (q.dash as number[]).map((d) => d * k);
    return q as typeof p;
  });
  return { ...column, drawing: { ...column.drawing, prims }, hash: `${column.hash}:w${k.toFixed(4)}${low ? `:t${floor.toFixed(4)}` : ""}` };
}

/**
 * A word brought up to the 4.5 pt floor. A rack bar's words were shrunk to fit beside its key bubble, so grown
 * again they ran under it ("PP-1, Patch Panel..." lost its P on Watchung Hills G02, look pass 11): the bar then
 * says its tag alone, as a bar too narrow for its words does, and the key names the product.
 */
function raised(p: Extract<Prim, { t: "text" }>, floor: number): Prim {
  if (p.tag?.startsWith("itemLabel:") && p.anchor === "middle") {
    const short = shortBarLabel(p.s);
    const room = textWidth(p.s, p.size);
    if (short && textWidth(p.s, floor) > room * 1.02 && textWidth(short, floor) <= room * 1.02) return { ...p, s: short, size: floor };
  }
  return { ...p, size: floor };
}

export function wallFieldItems(all: readonly WallColumn[], w: number, h: number): DetailItem[] {
  const items: DetailItem[] = [];
  const columns = laidColumns(all, w, h);
  const { scales, slots } = slotsOf(columns, w, h);
  for (const slot of slots.slice(1)) items.push({ kind: "rule", x1: slot.x, y1: PAD_IN, x2: slot.x, y2: h - PAD_IN });
  columns.forEach((c, index) => {
    const slot = slots[index]!;
    const left = slot.x + PAD_IN;
    const inner = slot.w - PAD_IN * 2;
    // The first title line sits on the one title band every page shares (UI audit 4); the drawing starts under it (UI audit 5).
    const lines = titleLines(c.title, inner);
    lines.forEach((line, k) => items.push({ kind: "text", x: left + inner / 2, y: titleBaselineIn(WALL.title) + k * lineIn(WALL_TITLE_PT), text: line, sizePt: WALL_TITLE_PT, bold: true, anchor: "middle" }));
    const y = drawingTop(lines.length);
    const box = c.column.box;
    const scale = scales[index]!;
    items.push({ kind: "generated", x: left + (inner - box.w * scale) / 2, y, scale, column: printedWeights(c.column, scale), typicalId: c.id });
  });
  return items;
}

/** Which column of the Sheet an x in Viewport inches falls in. */
export function wallColumnAt(columns: readonly WallColumn[], w: number, h: number, x: number): WallColumn | null {
  const { slots } = wallFieldSlots(columns, w, h);
  return columns[slots.findIndex((s) => x >= s.x && x < s.x + s.w)] ?? null;
}
