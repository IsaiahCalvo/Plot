import { canvasPt, titleBaselineIn, TYPE } from "./paper-tokens.ts";
import type { Abbreviation } from "./front-matter.ts";
import { cablePartText, type CableType } from "./cable-types.ts";
import type { Labeling, LegendSymbol, TypicalIndexRow } from "./front-data.ts";
import type { SymbolStyle } from "./plan-symbols.ts";
import { STATUS_LEGEND, STATUS_MARK, type DeviceStatus } from "./device-status.ts";
import { fitName, FRONT_PAD_IN, heading, lineIn, rule, text, widthOf, wrap, type Column, type FrontItem } from "./front-layout-kit.ts";

/**
 * The Legend, after SE-011's Legend Page (SEC-A02): three columns, each under a
 * bold heading with a rule. Symbols on the left, Abbreviations and Device
 * Labeling in the middle, Cable Types and the Typical index on the right. Only
 * what the set uses prints; an empty part shows a hint on screen and nothing
 * on paper.
 */

export type LegendInput = {
  readonly symbols: readonly LegendSymbol[];
  /** The job's symbol set (plan-symbols.ts). */
  readonly symbolStyle?: SymbolStyle;
  readonly abbreviations: readonly Abbreviation[];
  readonly labeling: Labeling | null;
  readonly cables: readonly CableType[];
  readonly typicals: readonly TypicalIndexRow[];
  /** The renovation statuses the job's Devices use, New left out: each gets its mark under the Symbols (device-status.ts). */
  readonly statuses?: readonly DeviceStatus[];
};

/** Schneider's legend on 11x17: column heads 9.96 pt bold, body 8.04 pt (tokens.json; canvas points). */
const HEAD_PT = canvasPt(TYPE.legendHeading);
/** Where each column's heading starts: its words on the one title band every page shares (UI audit 4; they sat 0.42 in lower). */
const TOP = titleBaselineIn(TYPE.legendHeading) - FRONT_PAD_IN - HEAD_PT / 72;
/** The Device Labeling box's own small bold headings. */
const SUB_PT = 16;
const BODY_PT = canvasPt(8.04);
/** The bubble's and leaders' weight: SE-011's 0.75 pt, scaled. */
const LEAD = 0.022;

function symbolsColumn(out: FrontItem[], rows: readonly LegendSymbol[], x: number, w: number, h: number, style: SymbolStyle = "edc", statuses: readonly DeviceStatus[] = []): void {
  let y = heading(out, x, TOP, w, "Symbols", HEAD_PT);
  // The status marks take their rows at the foot of the column, only for the statuses the job uses.
  const marks = statuses.filter((status) => status !== "new");
  h -= marks.length > 0 ? 0.4 + marks.length * 0.42 : 0;
  if (rows.length === 0) {
    out.push({ kind: "hint", x, y: y + 0.3, text: "Place Devices on a plan. Each kind you place gets a row here.", sizePt: 18 });
    return;
  }
  // SE-011's pitch is 0.21 in on ANSI B, 0.46 in here; a long list tightens to fit.
  const rowH = Math.max(0.3, Math.min(0.55, (h - y - 0.2) / rows.length));
  // SE-011's symbols stand about 80 percent of their row.
  const size = Math.min(0.62, rowH * 1.15);
  const body = Math.min(BODY_PT, Math.max(9, rowH * 36));
  for (const row of rows) {
    const mid = y + rowH / 2;
    out.push({ kind: "figure", figure: row.figure, style, cx: x + 0.35, cy: mid, size });
    // The name only: the codes live in Abbreviations, as on every Schneider Legend.
    out.push(text(x + 0.95, mid + (body / 72) * 0.35, fitName(row.name, w - 1.05, body), body));
    y += rowH;
  }
  if (marks.length > 0) statusRows(out, marks, x, y + 0.15, w, body);
}

/** One row per status mark: E and R in their ring, demolition's X, and what each means. */
function statusRows(out: FrontItem[], marks: readonly DeviceStatus[], x: number, y0: number, w: number, body: number): void {
  out.push(text(x, y0 + (body / 72), "Device Status", body, true));
  let y = y0 + 0.3;
  const r = 0.13;
  for (const status of marks) {
    const cx = x + 0.35;
    const cy = y + 0.21;
    if (status === "remove") {
      out.push({ kind: "rule", x1: cx - r, y1: cy - r, x2: cx + r, y2: cy + r, weight: 0.012 }, { kind: "rule", x1: cx - r, y1: cy + r, x2: cx + r, y2: cy - r, weight: 0.012 });
    } else {
      out.push({ kind: "circle", cx, cy, r }, text(cx, cy + (body / 72) * 0.35, STATUS_MARK[status], body, true, "middle"));
    }
    out.push(text(x + 0.95, cy + (body / 72) * 0.35, fitName(STATUS_LEGEND[status], w - 1.05, body), body));
    y += 0.42;
  }
}

function abbreviationsBlock(out: FrontItem[], list: readonly Abbreviation[], x: number, y0: number, w: number, maxY: number): number {
  let y = heading(out, x, y0, w, "Abbreviations", HEAD_PT);
  if (list.length === 0) {
    out.push({ kind: "hint", x, y: y + 0.3, text: "Codes your set uses list here.", sizePt: 18 });
    return y + 0.6;
  }
  // The meaning column clears the longest code, never closer than SE-011's 1.64 inches.
  const codeW = Math.max(1.64, Math.max(...list.map((item) => widthOf(item.code, BODY_PT, false))) + 0.3);
  // Two lists side by side when one would run past the room left.
  const rowH = lineIn(BODY_PT, 1.53);
  const fit = Math.max(1, Math.floor((maxY - y) / rowH));
  const twoUp = list.length > fit;
  const colW = twoUp ? w / 2 : w;
  const perCol = twoUp ? Math.ceil(list.length / 2) : list.length;
  list.forEach((item, index) => {
    const col = twoUp && index >= perCol ? 1 : 0;
    const row = col ? index - perCol : index;
    const left = x + col * colW;
    const base = y + row * rowH + BODY_PT / 72;
    out.push(text(left, base, item.code, BODY_PT));
    out.push(text(left + codeW, base, fitName(item.meaning, colW - codeW - 0.1, BODY_PT), BODY_PT));
  });
  return y + perCol * rowH + 0.4;
}

/** "XX refers to the device type:": the code bold, the rest plain, wrapped to `w`. */
function lead(out: FrontItem[], x: number, y: number, w: number, code: string, rest: string): number {
  const gap = widthOf(`${code} `, BODY_PT, true);
  const lines = wrap(rest, w - gap, BODY_PT);
  out.push(text(x, y, code, BODY_PT, true));
  lines.forEach((line, index) => out.push(text(index === 0 ? x + gap : x, y + index * lineIn(BODY_PT, 1.3), line, BODY_PT)));
  return y + (lines.length - 1) * lineIn(BODY_PT, 1.3);
}

/** A leader from the bubble to its heading: up or down, then across, with an open arrowhead on the bubble. */
function leader(out: FrontItem[], from: { x: number; y: number }, toY: number, toX: number): void {
  const up = toY < from.y;
  const head = 0.12;
  out.push(rule(from.x, from.y, from.x, toY, LEAD), rule(from.x, toY, toX, toY, LEAD));
  const tip = up ? -1 : 1;
  out.push(rule(from.x, from.y, from.x - head * 0.6, from.y + tip * head, LEAD), rule(from.x, from.y, from.x + head * 0.6, from.y + tip * head, LEAD));
}

/** SE-011's Device Labeling: the bubble on the left, each part's meaning to its right, tied by leaders. */
function labelingBlock(out: FrontItem[], labeling: Labeling, x: number, y0: number, w: number): void {
  let y = heading(out, x, y0, w, "Device Labeling", HEAD_PT);
  const r = 0.56;
  // The bubble sits flush with the heading, as SE-011's does.
  const cx = x + r + 0.02;
  const cy = y + 0.75 + r;
  out.push({ kind: "circle", cx, cy, r });
  out.push(text(cx, cy - (labeling.bubble ? 0.1 : -0.06), labeling.pattern, 11, false, "middle"));
  if (labeling.bubble) {
    out.push(rule(cx - r, cy, cx + r, cy, LEAD), rule(cx, cy, cx, cy + r, LEAD));
    out.push(text(cx - r * 0.45, cy + 0.27, "AA", 11, false, "middle"), text(cx + r * 0.45, cy + 0.27, "BB", 11, false, "middle"));
  }
  const tx = cx + r + 0.5;
  const tw = x + w - tx;
  const sub = (value: string): number => {
    y += lineIn(SUB_PT, 1.9);
    out.push(text(tx, y, value, SUB_PT, true));
    return y - (SUB_PT / 72) * 0.35;
  };
  leader(out, { x: cx, y: cy - r }, sub("Point Name"), tx - 0.12);
  y = lead(out, tx, y + lineIn(BODY_PT, 1.5), tw, "XX", "refers to the device type:");
  // The device types in two code columns when there are many, as SE-011 sets them.
  const types = labeling.types;
  const cols = types.length > 6 && tw > 6 ? 2 : 1;
  const per = Math.ceil(types.length / cols);
  const colW = tw / cols;
  types.forEach((type, index) => {
    const left = tx + Math.floor(index / per) * colW;
    const base = y + ((index % per) + 1) * lineIn(BODY_PT, 1.3);
    out.push(text(left, base, type.code, BODY_PT), text(left + 0.85, base, fitName(type.meaning, colW - 0.95, BODY_PT), BODY_PT));
  });
  y += per * lineIn(BODY_PT, 1.3);
  if (labeling.floor) y = lead(out, tx, y + lineIn(BODY_PT, 1.4), tw, "YY", "refers to the floor number.");
  y = lead(out, tx, y + lineIn(BODY_PT, 1.3), tw, "ZZ", "refers to the device number, counted per type.");
  if (!labeling.bubble) return;
  leader(out, { x: cx + r * 0.45, y: cy + r * 0.89 }, sub("Device Typical Reference"), tx - 0.12);
  y = lead(out, tx, y + lineIn(BODY_PT, 1.5), tw, "BB", "refers to the wiring and installation detail for the device type.");
  leader(out, { x: cx - r * 0.45, y: cy + r * 0.89 }, sub("Cable Type Reference"), tx - 0.12);
  lead(out, tx, y + lineIn(BODY_PT, 1.5), tw, "AA", "refers to the cable the device takes.");
}

/** Shares of the section width, from SE-011's column starts. */
const CABLE_COLUMNS: readonly [string, number][] = [["Type", 0.07], ["Description", 0.16], ["Applications", 0.313], ["Installation", 0.209], ["Manufacturer", 0.148], ["Part No.", 0.1]];

/**
 * SE-011's open table: underlined plain headers, no rules, cells wrapped to
 * their column, and a half-row gap where the code's family letter changes
 * (A1, A2, then C1). Returns the y under the last row.
 */
function openTable(out: FrontItem[], at: { x: number; y: number; columns: readonly Column[]; rows: readonly (readonly string[])[]; sizePt: number; maxY: number }): { y: number; shown: number } {
  const { x, columns, sizePt } = at;
  // SE-011's row pitch: 1.5 percent of the sheet's height.
  const step = lineIn(sizePt, 1.62);
  const inner = lineIn(sizePt, 1.3);
  const mid = (column: Column): boolean => column.align === "middle";
  let left = x;
  for (const column of columns) {
    const base = at.y + sizePt / 72;
    const wide = widthOf(column.label, sizePt, false);
    const start = mid(column) ? left + (column.w - wide) / 2 : left;
    out.push(text(start, base, column.label, sizePt), rule(start, base + 0.04, start + wide, base + 0.04, 0.012));
    left += column.w;
  }
  let y = at.y + step * 1.6;
  let shown = 0;
  for (const [index, row] of at.rows.entries()) {
    const family = (row[0] ?? "").replace(/[^A-Z]/g, "");
    if (index > 0 && family !== (at.rows[index - 1]![0] ?? "").replace(/[^A-Z]/g, "")) y += step * 0.5;
    // A wrapped line drops the comma it broke after ("22AWG – 1P," over "18AWG – 2C").
    const cells = columns.map((column, col) => wrap(row[col] ?? "", column.w - 0.12, sizePt).map((line, at, all) => (at < all.length - 1 ? line.replace(/,$/, "") : line)));
    const lines = Math.max(1, ...cells.map((cell) => cell.length));
    if (y + lines * step > at.maxY) break;
    left = x;
    cells.forEach((cell, col) => {
      // A shorter cell sits in the middle of a taller row, as Schneider's do.
      const top = y + ((lines - cell.length) * inner) / 2 + (sizePt / 72) * 0.8;
      const column = columns[col]!;
      cell.forEach((value, line) => out.push(mid(column) ? text(left + column.w / 2, top + line * inner, value, sizePt, false, "middle") : text(left, top + line * inner, value, sizePt)));
      left += columns[col]!.w;
    });
    // A wrapped cell's lines sit closer than its rows do.
    y += step + (lines - 1) * inner;
    shown += 1;
  }
  return { y, shown };
}

function cablesBlock(out: FrontItem[], cables: readonly CableType[], typicals: readonly TypicalIndexRow[], x: number, w: number, h: number): void {
  // Schneider's legend tables at the body size, 8.04 pt on 11x17; a narrow column never under 6.74 pt.
  const size = w > 11 ? BODY_PT : canvasPt(TYPE.tableI);
  let y = TOP;
  if (cables.length === 0) {
    // No heading on paper over an empty table; the hint shows on screen only.
    out.push({ kind: "hint", x, y: y + 0.4, text: "Give a Device a cable or a Typical. Its cable codes list here.", sizePt: 18 });
    y += 0.9;
  } else {
    y = heading(out, x, y, w, "Cable Types", HEAD_PT);
    // Type and Description centered, the rest from the left, as SE-011 sets them.
    // No part number: the gauge and conductors print instead ("18/4"), never a blank.
    const rows = cables.map((type) => [type.code, type.description, type.application, type.installation, type.maker, cablePartText(type)]);
    // A part number never breaks mid-number ("241300910 / 00"), and a part with its plenum note reads in two lines,
    // "CAROL 4ERS1S" over "(plenum: 4EPL1S)", not word by word (UI audit 2): Part No. widens to its longest phrase,
    // Applications gives the room, keeping at least 60 % of its own.
    const parts = rows.map((row) => row[5] ?? "");
    const longestWord = Math.max(0, ...parts.flatMap((part) => part.split(/\s+/).map((word) => widthOf(word, size, false))));
    const longestPhrase = Math.max(0, ...parts.flatMap((part) => part.split(/\s+(?=\()/).map((phrase) => widthOf(phrase, size, false))));
    const extra = (width: number) => Math.max(0, width + 0.16 - w * 0.1);
    const partExtra = Math.max(extra(longestWord), Math.min(extra(longestPhrase), w * 0.313 * 0.4));
    const columns: Column[] = CABLE_COLUMNS.map(([label, share]) => ({
      label,
      w: w * share + (label === "Part No." ? partExtra : label === "Applications" ? -partExtra : 0),
      align: label === "Type" || label === "Description" ? "middle" : "start",
    }));
    const done = openTable(out, { x, y, columns, rows, sizePt: size, maxY: h - 0.6 });
    y = done.y;
    const more = rows.length - done.shown;
    // Indented under the codes and a little clear of the last row, as SE-011 prints it.
    out.push(text(x + 0.15, y + 0.5, more > 0 ? `${more} more cable type${more === 1 ? "" : "s"} did not fit. Equivalent cable may be used with prior approval.` : "Equivalent cable may be used with prior approval.", size));
    y += 1.05;
  }
  if (typicals.length === 0 || y > h - 1.5) return;
  y = heading(out, x, y, w, "Typicals", HEAD_PT);
  const columns: Column[] = [{ label: "Typical", w: w * 0.14 }, { label: "Description", w: w * 0.7 }, { label: "Sheet", w: w * 0.16 }];
  const done = openTable(out, { x, y, columns, rows: typicals.map((row) => [row.code, row.title, row.sheet]), sizePt: size, maxY: h - 0.45 });
  const more = typicals.length - done.shown;
  if (more > 0) out.push(text(x, done.y + 0.3, `${more} more Typical${more === 1 ? "" : "s"} on the detail Sheets.`, size));
}

/** The Legend inside a box `w` wide and `h` tall, starting at `x0`. */
export function legendItems(input: LegendInput, x0: number, w: number, h: number): FrontItem[] {
  const out: FrontItem[] = [];
  const gap = 0.6;
  const narrow = w < 26;
  const c1 = narrow ? w * 0.27 : w * 0.28;
  const c2 = narrow ? w * 0.3 : w * 0.28;
  const c3 = w - c1 - c2 - gap * 2;
  symbolsColumn(out, input.symbols, x0, c1, h, input.symbolStyle, input.statuses);
  const x2 = x0 + c1 + gap;
  const below = abbreviationsBlock(out, input.abbreviations, x2, TOP, c2, input.labeling ? h * 0.6 : h - 0.2);
  if (input.labeling) labelingBlock(out, input.labeling, x2, Math.max(below, TOP), c2);
  cablesBlock(out, input.cables, input.typicals, x2 + c2 + gap, c3, h);
  return out;
}
