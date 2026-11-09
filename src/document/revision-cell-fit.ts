import { REVISION_WIDTH_IN } from "../sheet/title-block-layout.ts";
import { PX, TB_CSS, widthIn, type TextStyle } from "./print-title-block-css.ts";

/**
 * A revision row is one line tall. A long description ("Design, Locker Room Wireless Locks
 * Add-On") wrapped and printed over the row below (look pass, Nov 9: Kent Place, Manchester).
 * A cell's words now shrink to stay on their line, down to 60%, and past that are cut with "…".
 */
const FLOOR = 0.6;

/** The width a revision cell's words have, in inches (print-title-block-parts.ts lays out the same box). */
export function revisionCellWidthIn(col: number): number {
  const w = REVISION_WIDTH_IN - PX;
  return TB_CSS.tableCols[col]! * w - 2 * TB_CSS.tablePad.x - (col < 3 ? PX : 0);
}

export function revisionCellFit(text: string, col: number): { readonly text: string; readonly style: TextStyle; readonly scale: number } {
  // 6% spare: the screen's font runs a little wider than the PDF's measure, and cut the last letters.
  const room = revisionCellWidthIn(col) * 0.94;
  const full = widthIn(text, TB_CSS.table);
  if (full <= room) return { text, style: TB_CSS.table, scale: 1 };
  const scale = Math.max(FLOOR, Math.floor((room / full) * 100) / 100);
  const style = { ...TB_CSS.table, sizePt: Math.round(TB_CSS.table.sizePt * scale * 100) / 100 };
  if (widthIn(text, style) <= room) return { text, style, scale };
  let cut = text;
  while (cut.length > 1 && widthIn(`${cut.trimEnd()}…`, style) > room) cut = cut.slice(0, -1);
  return { text: `${cut.trimEnd()}…`, style, scale };
}

/** Inline CSS for the desk's cell: the size the PDF prints, on one line. */
export function revisionCellCss(text: string, col: number): string {
  const fit = revisionCellFit(text, col);
  return fit.scale === 1 ? "" : `font-size:${fit.style.sizePt}pt`;
}
