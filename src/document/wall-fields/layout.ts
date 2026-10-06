import { type DetailItem } from "../detail-layout.ts";
import { canvasPt, PAGE_DRAWING_SCALE, titleBaselineIn, TYPE, WALL } from "../paper-tokens.ts";
import { boldWidthIn, wrapRegularText } from "../print-text.ts";
import { TEXT } from "../typical-gen/geometry.ts";
import type { WallColumn } from "./columns.ts";

/**
 * A G Sheet's items in Viewport inches, in the detail Sheets' own vocabulary
 * (detail-layout.ts) so the desk and the Issue paint them the same way: one
 * closet's wall layout and rack elevation side by side, split by a thin
 * rule, each a bold title over its drawing. One scale for the Sheet, as
 * large as the height and width allow, so the body words print near 9 pt
 * on Arch D (Schneider's 6 to 7 pt on 11 x 17) and the tables under the
 * wall read like the detail Sheets' tables.
 */

const PAD_IN = 0.35;
const lineIn = (pt: number) => (pt / 72) * 1.3;
/** Body words at Schneider's wall-layout labels, 6 pt on 11x17, never larger: a light closet does not print in poster type. */
export const WALL_MAX_SCALE = canvasPt(TYPE.partLabel) / TEXT.body;
/** Schneider's wall-layout titles, 8.04 pt bold on 11x17. */
const WALL_TITLE_PT = canvasPt(WALL.title);

export type WallSlot = { readonly x: number; readonly w: number };

function titleLines(title: string, inner: number): string[] {
  return boldWidthIn(title, WALL_TITLE_PT) <= inner ? [title] : wrapRegularText(title, inner * 0.92, WALL_TITLE_PT);
}

/** Where a column's drawing starts: 0.25 in under its last title line, the titles on the band (UI audit 5). */
function drawingTop(lines: number): number {
  return titleBaselineIn(WALL.title) + (lines - 1) * lineIn(WALL_TITLE_PT) + 0.25;
}

/** The shared scale and each column's slot across the Sheet, left to right. */
export function wallFieldSlots(columns: readonly WallColumn[], w: number, h: number): { scale: number; slots: WallSlot[] } {
  if (columns.length === 0) return { scale: 1, slots: [] };
  const even = w / columns.length - PAD_IN * 2;
  const tall = (c: WallColumn) => Math.max(0.5, h - PAD_IN - drawingTop(titleLines(c.title, even).length)) / c.column.box.h;
  const wide = (w - PAD_IN * 2 * columns.length) / columns.reduce((s, c) => s + c.column.box.w, 0);
  const scale = Math.min(WALL_MAX_SCALE, wide, ...columns.map(tall));
  // Each column as wide as its drawing, the spare width shared out evenly.
  const natural = columns.map((c) => c.column.box.w * scale + PAD_IN * 2);
  const spare = Math.max(0, w - natural.reduce((s, v) => s + v, 0)) / columns.length;
  let x = 0;
  const slots = natural.map((n) => {
    const slot = { x, w: n + spare };
    x += slot.w;
    return slot;
  });
  return { scale, slots };
}

/**
 * The column with its line weights set so they print at the weights the drawing names, in
 * points on 11x17, whatever scale the Sheet gives it: plywood stays 0.25 pt and an
 * enclosure 0.72 pt when the wall grows to fill a light closet's Sheet (11x17 sizes, 2026-10-04).
 */
export function printedWeights(column: WallColumn["column"], scale: number): WallColumn["column"] {
  const k = PAGE_DRAWING_SCALE / scale;
  if (!(k > 0) || Math.abs(k - 1) < 1e-9) return column;
  const prims = column.drawing.prims.map((p) => {
    if (p.t === "text") return p;
    const q = { ...p } as Record<string, unknown>;
    for (const key of ["w", "sw"] as const) if (typeof q[key] === "number" && key in p && (key === "sw" || p.t !== "rect")) q[key] = (q[key] as number) * k;
    if (Array.isArray(q.dash)) q.dash = (q.dash as number[]).map((d) => d * k);
    return q as typeof p;
  });
  return { ...column, drawing: { ...column.drawing, prims }, hash: `${column.hash}:w${k.toFixed(4)}` };
}

export function wallFieldItems(columns: readonly WallColumn[], w: number, h: number): DetailItem[] {
  const items: DetailItem[] = [];
  const { scale, slots } = wallFieldSlots(columns, w, h);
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
    items.push({ kind: "generated", x: left + (inner - box.w * scale) / 2, y, scale, column: printedWeights(c.column, scale), typicalId: c.id });
  });
  return items;
}

/** Which column of the Sheet an x in Viewport inches falls in. */
export function wallColumnAt(columns: readonly WallColumn[], w: number, h: number, x: number): WallColumn | null {
  const { slots } = wallFieldSlots(columns, w, h);
  return columns[slots.findIndex((s) => x >= s.x && x < s.x + s.w)] ?? null;
}
