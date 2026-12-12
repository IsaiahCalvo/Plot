import { textWidth, wrap, type DrawingHit, type Prim } from "../typical-gen/geometry.ts";
import { SCHEDULE_TABLE_TOP_IN11, SCHEDULE_TITLE_BASELINE_IN11, SCHEDULE_TITLE_PT11 } from "../schedule-title.ts";
import { PANEL, TYPE } from "../paper-tokens.ts";

/**
 * Small drawing helpers for the panel sheets, in inches on the 11x17 sheet
 * (y down): a panel page is laid out at 11x17 size and placed on the canvas at
 * `PAGE_DRAWING_SCALE` (2026-10-04, 11x17 is the layout size). Line weights
 * and text sizes are points on 11x17, Schneider's numbers as measured. Arial,
 * as Schneider's Section H.
 */

export const FACE = "arial" as const;
/** Arial's cap height as a share of its size: a capital's top sits this far above its baseline. */
export const CAP = 0.72;

/** What a board's spot shows (Show on, ux-architecture slice 3): its panel, and every Device of each door landing on it. */
export function boardShows(build: { readonly panel: { readonly device: { readonly id: string } }; readonly landings: readonly { readonly board: unknown; readonly door: { readonly members: readonly { readonly id: string }[] } }[] }, board: unknown): string[] {
  return [build.panel.device.id, ...build.landings.filter((landing) => landing.board === board).flatMap((landing) => landing.door.members.map((member) => member.id))];
}
/** Schneider's H sheets on 11x17: title and headings 9.96 pt, tables 8.24, key notes 6.96, part words 8.04 (tokens.json). */
export const PT = { title: PANEL.title, head: TYPE.legendHeading, body: TYPE.tableGH, small: TYPE.keyNote, part: PANEL.partsKey } as const;
export const W = { thin: 0.35, box: 0.75, frame: 1.2 } as const;
/** Schedule grid weights as Schneider's schedules measure: uniform 0.75 pt rules. */
export const GRID = { inner: 0.75, outer: 0.75 } as const;

export class Ink {
  readonly prims: Prim[] = [];
  /** Where a double-click on the desk opens a Device: a board, a door's row. Never printed. */
  readonly hits: DrawingHit[] = [];

  hit(x: number, y: number, w: number, h: number, ref: string, label: string, shows?: readonly string[]): void {
    this.hits.push({ x, y, w, h, ref, label, ...(shows ? { shows } : {}) });
  }

  line(x1: number, y1: number, x2: number, y2: number, w: number = W.thin, dash?: number[]): void {
    this.prims.push({ t: "line", x1, y1, x2, y2, w, ...(dash ? { dash } : {}) });
  }

  rect(x: number, y: number, w: number, h: number, sw: number = W.box, extra: { dash?: number[]; fill?: string } = {}): void {
    this.prims.push({ t: "rect", x, y, w, h, sw, ...extra });
  }

  text(x: number, y: number, s: string, size: number = PT.body, extra: { anchor?: "start" | "middle" | "end"; bold?: boolean; italic?: boolean; rot?: number; halo?: boolean } = {}): void {
    this.prims.push({ t: "text", x, y, s, size, font: FACE, ...extra });
  }

  /** A key number in a circle, Schneider's balloon. */
  balloon(cx: number, cy: number, n: number | string, size: number = PT.body): void {
    const r = (size / 72) * 0.85;
    this.prims.push({ t: "circle", cx, cy, r, sw: W.thin, fill: "#ffffff" });
    this.text(cx, cy + (0.33 * size) / 72, String(n), size, { anchor: "middle" });
  }

  /** 45° hatch inside a box, every `gap` inches, as "Space Reserve for Batteries". */
  hatch(x: number, y: number, w: number, h: number, gap = 0.12): void {
    for (let d = gap; d < w + h; d += gap) {
      const x1 = x + Math.max(0, d - h);
      const y1 = y + Math.min(h, d);
      const x2 = x + Math.min(w, d);
      const y2 = y + Math.max(0, d - w);
      this.line(x1, y1, x2, y2, 0.25);
    }
  }

  /** Words wrapped to `maxW`, returns the y under the last line. */
  para(x: number, y: number, s: string, maxW: number, size: number = PT.body, extra: { bold?: boolean } = {}): number {
    const lines = wrap(s, size, maxW, { font: FACE, bold: extra.bold });
    for (const line of lines) {
      y += (size / 72) * 1.3;
      this.text(x, y, line, size, extra);
    }
    return y;
  }

  /**
   * Words centered across `w`, wrapped to it, the caps of the first line at
   * `y` and no higher, so they never reach up into what sits above them;
   * returns the y under the last line.
   */
  wordsUnder(x: number, y: number, w: number, lines: readonly string[], size: number = PT.part): number {
    const lead = (size / 72) * 1.2;
    const out = lines.flatMap((s) => wrap(s, size, Math.max(0.3, w - 0.1), { font: FACE }));
    const first = y + (size / 72) * CAP;
    out.forEach((s, i) => this.text(x + w / 2, first + i * lead, s, size, { anchor: "middle" }));
    return first + (out.length - 1) * lead + (size / 72) * 0.25;
  }

  /** Words centered in a box, wrapped to its width; returns the y under the last line. */
  boxWords(x: number, y: number, w: number, h: number, lines: readonly string[], size: number = PT.part): number {
    const lead = (size / 72) * 1.2;
    const out = lines.flatMap((s) => wrap(s, size, Math.max(0.3, w - 0.1), { font: FACE }));
    const top = y + h / 2 - (lead * out.length) / 2 + lead * 0.8;
    out.forEach((s, i) => this.text(x + w / 2, top + i * lead, s, size, { anchor: "middle" }));
    return top + (out.length - 1) * lead + (size / 72) * 0.25;
  }
}

export const widthOf = (s: string, size: number, bold = false): number => textWidth(s, size, { font: FACE, bold });

export interface Table {
  readonly title: string;
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
  /** A line under the table, Schneider's footnote. */
  readonly foot?: string;
  /** Per row, the Device a double-click on it opens ("device:<id>") and the words its hint says. */
  readonly rowRefs?: readonly ({ readonly ref: string; readonly label: string; readonly shows?: readonly string[] } | null)[];
  /** With no row refs, the table a double-click on it opens ("table:<schedule kind>"). */
  readonly tableRef?: string;
  /** What each printed cell is in the table's grid, so a double-click types in it or says where it comes from. */
  readonly cells?: TableCells;
}

/**
 * A printed table's cells, mapped to its grid (Isaiah, 2026-11-16: a double-click on G01 slid the Enclosure
 * table up from below; he wanted to type where he clicked). Never printed.
 */
export interface TableCells {
  /** The grid the rows are ("enclosure", "board", "termination"); blank when no grid holds them (Power Budget). */
  readonly kind: string;
  /** Per printed column, the grid column's key (tables/*.ts); blank for a column the grid has none for. */
  readonly keys: readonly string[];
  /** Per row, the grid row's key; a row with a row ref is keyed by its Device. */
  readonly rows?: readonly string[];
  /** Per row, the Devices behind it, when the row has no row ref. */
  readonly devices?: readonly (readonly string[])[];
  /** Where the words come from, for a table no grid holds. */
  readonly why?: string;
}

/** One printed row's cells, in the drawing's inches: the desk finds the cell under a double-click from these. */
export interface DrawnCells {
  readonly kind: string;
  readonly key: string;
  readonly devices: readonly string[];
  readonly keys: readonly string[];
  readonly heads: readonly string[];
  readonly texts: readonly string[];
  readonly lefts: readonly number[];
  readonly widths: readonly number[];
  readonly typePt: number;
  readonly why?: string;
  /** The row's place in its grid, when the drawing has no key for it (the Enclosure Schedule prints the grid's rows in order). */
  readonly row?: number;
  /** True when the row has no spot of its own (a door row has one), so the desk draws one. */
  readonly spot: boolean;
}

/** A row's cells riding the drawing's hits, under a ref the desk's other hits never read. */
export type CellHit = DrawingHit & { readonly cells: DrawnCells };

export const isCellHit = (hit: DrawingHit): hit is CellHit => "cells" in hit && hit.ref.startsWith("cells:");

/** Schneider's schedule rows measure 11.25 pt; Plot's 8.5 pt words need 11.5 pt. */
export const ROW_IN = 0.16;
const HEAD_LINE_IN = 0.125;

/** A header wrapped to its column, as Schneider stacks "Power / Supply / Board Name". */
function headLines(head: string, width: number): string[] {
  return wrap(head, PT.body, Math.max(0.3, width - 0.08), { font: FACE, bold: true });
}

/** Column widths that fit the words (a header only by its longest word), then stretched to `width` when given. */
export function columnWidths(table: Table, width?: number): number[] {
  const pad = 0.16;
  const word = (h: string) => Math.max(...h.split(/\s+/).map((w) => widthOf(w, PT.body, true)));
  const ws = table.head.map((h, i) => Math.max(word(h), ...table.rows.map((r) => widthOf(r[i] ?? "", PT.body))) + pad);
  const total = ws.reduce((s, w) => s + w, 0);
  return width && total < width ? ws.map((w) => (w * width) / total) : ws;
}

/** Height a table takes: title, a three-line header and rows. */
export function tableHeight(rows: number, foot = false): number {
  return TABLE_TITLE_STRIP_IN + HEAD_LINE_IN * 3 + 0.06 + ROW_IN * rows + (foot ? 0.3 : 0);
}

/** A table's title baseline under its `y`, and the strip the title takes before the header row. */
export const TABLE_TITLE_BASELINE_IN = 0.14;
const TABLE_TITLE_STRIP_IN = TABLE_TITLE_BASELINE_IN + (SCHEDULE_TABLE_TOP_IN11 - SCHEDULE_TITLE_BASELINE_IN11);

/** A ruled table with a bold title over it at every schedule's title size (schedule-title.ts), uniform 0.75 pt rules as Schneider's; returns the y under it. */
export function drawTable(ink: Ink, x: number, y: number, table: Table, widths: readonly number[]): number {
  ink.text(x, y + TABLE_TITLE_BASELINE_IN, table.title, SCHEDULE_TITLE_PT11, { bold: true });
  const start = y + TABLE_TITLE_STRIP_IN;
  let top = start;
  const total = widths.reduce((s, w) => s + w, 0);
  const heads = table.head.map((h, i) => headLines(h, widths[i] ?? 1));
  const headH = Math.max(...heads.map((l) => l.length)) * HEAD_LINE_IN + 0.06;
  let cx = x;
  heads.forEach((lines, i) => {
    const w = widths[i] ?? 1;
    const y0 = top + headH / 2 - (lines.length * HEAD_LINE_IN) / 2 + HEAD_LINE_IN * 0.78;
    lines.forEach((line, k) => ink.text(cx + w / 2, y0 + k * HEAD_LINE_IN, line, PT.body, { anchor: "middle", bold: true }));
    cx += w;
  });
  ink.rect(x, top, total, headH, GRID.inner);
  top += headH;
  table.rows.forEach((_, index) => {
    const hit = table.rowRefs?.[index];
    if (hit) ink.hit(x, top + index * ROW_IN, total, ROW_IN, hit.ref, hit.label, hit.shows);
  });
  if (table.cells) cellHits(ink, x, top, table, widths);
  for (const cells of table.rows) {
    cx = x;
    cells.forEach((cell, i) => {
      const w = widths[i] ?? 1;
      ink.text(cx + w / 2, top + ROW_IN * 0.72, cell, PT.body, { anchor: "middle" });
      cx += w;
    });
    ink.rect(x, top, total, ROW_IN, GRID.inner);
    top += ROW_IN;
  }
  cx = x;
  for (const w of widths.slice(0, -1)) {
    cx += w;
    ink.line(cx, start, cx, top, GRID.inner);
  }
  if (table.tableRef && !table.rowRefs) ink.hit(x, y, total, top - y, table.tableRef, table.title);
  if (table.foot) top = ink.para(x, top + 0.04, table.foot, Math.max(total, 4), PT.small) + 0.08;
  return top;
}

/** A hit per printed row with its cells (`TableCells`), over the table's own hit. */
function cellHits(ink: Ink, x: number, top: number, table: Table, widths: readonly number[]): void {
  const cells = table.cells!;
  const total = widths.reduce((s, w) => s + w, 0);
  const lefts = widths.map((_, i) => x + widths.slice(0, i).reduce((s, w) => s + w, 0));
  table.rows.forEach((row, index) => {
    const ref = table.rowRefs?.[index];
    const own = ref?.ref.startsWith("device:") ? ref.ref.slice("device:".length) : "";
    const key = cells.rows?.[index] ?? own;
    const devices = own ? [own] : [...(cells.devices?.[index] ?? [])];
    const drawn: DrawnCells = { kind: cells.kind, key, devices, keys: cells.keys, heads: table.head, texts: row, lefts, widths, typePt: PT.body, spot: !ref, ...(cells.why ? { why: cells.why } : {}) };
    const hit: CellHit = { x, y: top + index * ROW_IN, w: total, h: ROW_IN, ref: `cells:${cells.kind}`, label: row.find((cell) => cell.trim()) ?? table.title, cells: drawn };
    ink.hits.push(hit);
  });
}
