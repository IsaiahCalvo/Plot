import { textWidth, wrap, type Prim } from "../typical-gen/geometry.ts";

/**
 * Small drawing helpers for the panel sheets, in sheet inches (y down). Line
 * weights are points; text sizes are points. Arial, as Schneider's Section H.
 */

export const FACE = "arial" as const;
export const PT = { title: 18, head: 11, body: 8.5, small: 7.5, part: 9 } as const;
export const W = { thin: 0.35, box: 0.75, frame: 1.2 } as const;
/** Schedule grid weights as Schneider's schedules measure: 0.72 pt inner rules, 1.2 pt outer box. */
export const GRID = { inner: 0.72, outer: 1.2 } as const;

export class Ink {
  readonly prims: Prim[] = [];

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

  /** A word centred in a box, wrapped to its width; returns nothing. */
  boxWords(x: number, y: number, w: number, h: number, lines: readonly string[], size: number = PT.part): void {
    const lead = (size / 72) * 1.2;
    const out = lines.flatMap((s) => wrap(s, size, Math.max(0.3, w - 0.1), { font: FACE }));
    const top = y + h / 2 - (lead * out.length) / 2 + lead * 0.8;
    out.forEach((s, i) => this.text(x + w / 2, top + i * lead, s, size, { anchor: "middle" }));
  }
}

export const widthOf = (s: string, size: number, bold = false): number => textWidth(s, size, { font: FACE, bold });

export interface Table {
  readonly title: string;
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
  /** A line under the table, Schneider's footnote. */
  readonly foot?: string;
}

export const ROW_IN = 0.24;

/** Column widths that fit the words, then stretched to `width` when given. */
export function columnWidths(table: Table, width?: number): number[] {
  const pad = 0.16;
  const ws = table.head.map((h, i) => Math.max(widthOf(h, PT.body, true), ...table.rows.map((r) => widthOf(r[i] ?? "", PT.body))) + pad);
  const total = ws.reduce((s, w) => s + w, 0);
  return width && total < width ? ws.map((w) => (w * width) / total) : ws;
}

/** Height a table takes: title, header and rows. */
export function tableHeight(rows: number, foot = false): number {
  return 0.32 + ROW_IN * (rows + 1) + (foot ? 0.3 : 0);
}

/** A ruled table with a bold title over it; returns the y under it. */
export function drawTable(ink: Ink, x: number, y: number, table: Table, widths: readonly number[]): number {
  ink.text(x, y + 0.2, table.title, PT.head, { bold: true });
  let top = y + 0.32;
  const total = widths.reduce((s, w) => s + w, 0);
  const row = (cells: readonly string[], bold: boolean): void => {
    let cx = x;
    cells.forEach((cell, i) => {
      const w = widths[i] ?? 1;
      ink.text(cx + w / 2, top + ROW_IN * 0.68, cell, PT.body, { anchor: "middle", bold });
      cx += w;
    });
    ink.rect(x, top, total, ROW_IN, GRID.inner);
    top += ROW_IN;
  };
  row(table.head, true);
  table.rows.forEach((cells) => row(cells, false));
  let cx = x;
  for (const w of widths.slice(0, -1)) {
    cx += w;
    ink.line(cx, y + 0.32, cx, top, GRID.inner);
  }
  ink.rect(x, y + 0.32, total, top - y - 0.32, GRID.outer);
  if (table.foot) top = ink.para(x, top + 0.04, table.foot, Math.max(total, 4), PT.small) + 0.08;
  return top;
}
