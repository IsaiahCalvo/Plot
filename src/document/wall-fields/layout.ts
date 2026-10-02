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
  // One scale for the Sheet, the smallest any column needs, so words read the same size across it.
  const room = (c: WallColumn) => {
    const inner = colW - PAD_IN * 2;
    const titleH = (boldWidthIn(c.title, DETAIL_TITLE_PT) <= inner ? 1 : 2) * lineIn(DETAIL_TITLE_PT) + 0.25;
    // At most 1.3x: body words print near 6.5 pt, as Schneider's 6 to 7 pt wall labels, not larger on a light sheet.
    return Math.min(inner / c.column.box.w, Math.max(0.5, h - 2 * PAD_IN - titleH) / c.column.box.h, 1.3);
  };
  const shared = Math.min(...columns.map(room));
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
    const scale = shared;
    items.push({ kind: "generated", x: left + (inner - box.w * scale) / 2, y, scale, column: c.column, typicalId: c.id });
  });
  return items;
}

/** Which column of the Sheet an x in Viewport inches falls in. */
export function wallColumnAt(columns: readonly WallColumn[], w: number, x: number): WallColumn | null {
  return columns[Math.floor(x / (w / WALL_FIELD_COLUMNS))] ?? null;
}
