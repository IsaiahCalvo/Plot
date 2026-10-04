import { type DetailItem } from "../detail-layout.ts";
import { canvasPt, TYPE } from "../paper-tokens.ts";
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
const WALL_TITLE_PT = canvasPt(8.04);

export type WallSlot = { readonly x: number; readonly w: number };

function titleLines(title: string, inner: number): string[] {
  return boldWidthIn(title, WALL_TITLE_PT) <= inner ? [title] : wrapRegularText(title, inner * 0.92, WALL_TITLE_PT);
}

/** The shared scale and each column's slot across the Sheet, left to right. */
export function wallFieldSlots(columns: readonly WallColumn[], w: number, h: number): { scale: number; slots: WallSlot[] } {
  if (columns.length === 0) return { scale: 1, slots: [] };
  const even = w / columns.length - PAD_IN * 2;
  const tall = (c: WallColumn) => Math.max(0.5, h - 2 * PAD_IN - titleLines(c.title, even).length * lineIn(WALL_TITLE_PT) - 0.25) / c.column.box.h;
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

export function wallFieldItems(columns: readonly WallColumn[], w: number, h: number): DetailItem[] {
  const items: DetailItem[] = [];
  const { scale, slots } = wallFieldSlots(columns, w, h);
  for (const slot of slots.slice(1)) items.push({ kind: "rule", x1: slot.x, y1: PAD_IN, x2: slot.x, y2: h - PAD_IN });
  columns.forEach((c, index) => {
    const slot = slots[index]!;
    const left = slot.x + PAD_IN;
    const inner = slot.w - PAD_IN * 2;
    let y = PAD_IN;
    for (const line of titleLines(c.title, inner)) {
      y += lineIn(WALL_TITLE_PT);
      items.push({ kind: "text", x: left + inner / 2, y, text: line, sizePt: WALL_TITLE_PT, bold: true, anchor: "middle" });
    }
    y += 0.25;
    const box = c.column.box;
    items.push({ kind: "generated", x: left + (inner - box.w * scale) / 2, y, scale, column: c.column, typicalId: c.id });
  });
  return items;
}

/** Which column of the Sheet an x in Viewport inches falls in. */
export function wallColumnAt(columns: readonly WallColumn[], w: number, h: number, x: number): WallColumn | null {
  const { slots } = wallFieldSlots(columns, w, h);
  return columns[slots.findIndex((s) => x >= s.x && x < s.x + s.w)] ?? null;
}
