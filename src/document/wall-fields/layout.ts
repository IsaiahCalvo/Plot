import { DETAIL_TITLE_PT, type DetailItem } from "../detail-layout.ts";
import { boldWidthIn, wrapRegularText } from "../print-text.ts";
import type { WallColumn } from "./columns.ts";
import { WALL_FIELD_COLUMNS } from "./sheets.ts";

/**
 * A G Sheet's items in Viewport inches, in the detail Sheets' own vocabulary
 * (detail-layout.ts) so the desk and the Issue paint them the same way:
 * four equal columns split by thin rules, each a bold title over its
 * drawing, the drawing scaled to fit (scale None, as Schneider prints them).
 */

const PAD_IN = 0.35;
const lineIn = (pt: number) => (pt / 72) * 1.3;

export function wallFieldItems(columns: readonly WallColumn[], w: number, h: number): DetailItem[] {
  const items: DetailItem[] = [];
  const colW = w / WALL_FIELD_COLUMNS;
  for (let col = 1; col < WALL_FIELD_COLUMNS; col += 1) items.push({ kind: "rule", x1: col * colW, y1: PAD_IN, x2: col * colW, y2: h - PAD_IN });
  columns.forEach((c, index) => {
    const left = index * colW + PAD_IN;
    const inner = colW - PAD_IN * 2;
    let y = PAD_IN;
    const lines = boldWidthIn(c.title, DETAIL_TITLE_PT) <= inner ? [c.title] : wrapRegularText(c.title, inner * 0.92, DETAIL_TITLE_PT);
    for (const line of lines) {
      y += lineIn(DETAIL_TITLE_PT);
      items.push({ kind: "text", x: left + inner / 2, y, text: line, sizePt: DETAIL_TITLE_PT, bold: true, anchor: "middle" });
    }
    y += 0.25;
    const box = c.column.box;
    const scale = Math.min(inner / box.w, Math.max(0.5, h - PAD_IN - y) / box.h, 2.2);
    items.push({ kind: "generated", x: left + (inner - box.w * scale) / 2, y, scale, column: c.column, typicalId: c.id });
  });
  return items;
}

/** Which column of the Sheet an x in Viewport inches falls in. */
export function wallColumnAt(columns: readonly WallColumn[], w: number, x: number): WallColumn | null {
  return columns[Math.floor(x / (w / WALL_FIELD_COLUMNS))] ?? null;
}
