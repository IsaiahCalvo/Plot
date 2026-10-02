import type { Abbreviation } from "./front-matter.ts";
import type { CableType } from "./cable-types.ts";
import type { Labeling, LegendSymbol, TypicalIndexRow } from "./front-data.ts";
import { clip, heading, lineIn, rule, table, text, wrap, type Column, type FrontItem } from "./front-layout-kit.ts";

/**
 * The Legend, after SE-011's Legend Page (SEC-A02): three columns, each under a
 * bold heading with a rule. Symbols on the left, Abbreviations and Device
 * Labeling in the middle, Cable Types and the Typical index on the right. Only
 * what the set uses prints; an empty part shows a hint on screen and nothing
 * on paper.
 */

export type LegendInput = {
  readonly symbols: readonly LegendSymbol[];
  readonly abbreviations: readonly Abbreviation[];
  readonly labeling: Labeling | null;
  readonly cables: readonly CableType[];
  readonly typicals: readonly TypicalIndexRow[];
};

const HEAD_PT = 26;
const BODY_PT = 16;

function symbolsColumn(out: FrontItem[], rows: readonly LegendSymbol[], x: number, w: number, h: number): void {
  let y = heading(out, x, 0.2, w, "Symbols", HEAD_PT);
  if (rows.length === 0) {
    out.push({ kind: "hint", x, y: y + 0.3, text: "Place Devices on a plan. Each kind you place gets a row here.", sizePt: 18 });
    return;
  }
  const rowH = Math.max(0.3, Math.min(0.7, (h - y - 0.2) / rows.length));
  const size = Math.min(0.5, rowH * 0.8);
  const body = Math.min(BODY_PT + 2, Math.max(9, rowH * 28));
  for (const row of rows) {
    const mid = y + rowH / 2;
    out.push({ kind: "figure", figure: row.figure, cx: x + 0.35, cy: mid, size });
    if (row.code) out.push(text(x + 0.85, mid + (body / 72) * 0.35, row.code, body, true));
    out.push(text(x + 2.1, mid + (body / 72) * 0.35, clip(row.name, w - 2.2, body), body));
    y += rowH;
  }
}

function abbreviationsBlock(out: FrontItem[], list: readonly Abbreviation[], x: number, y0: number, w: number, maxY: number): number {
  let y = heading(out, x, y0, w, "Abbreviations", HEAD_PT);
  if (list.length === 0) {
    out.push({ kind: "hint", x, y: y + 0.3, text: "Codes your set uses list here.", sizePt: 18 });
    return y + 0.6;
  }
  // Two lists side by side when one would run past the room left.
  const rowH = lineIn(BODY_PT, 1.45);
  const fit = Math.max(1, Math.floor((maxY - y) / rowH));
  const twoUp = list.length > fit;
  const colW = twoUp ? w / 2 : w;
  const perCol = twoUp ? Math.ceil(list.length / 2) : list.length;
  list.forEach((item, index) => {
    const col = twoUp && index >= perCol ? 1 : 0;
    const row = col ? index - perCol : index;
    const left = x + col * colW;
    const base = y + row * rowH + BODY_PT / 72;
    out.push(text(left, base, item.code, BODY_PT, true));
    out.push(text(left + 1.25, base, clip(item.meaning, colW - 1.35, BODY_PT), BODY_PT));
  });
  return y + perCol * rowH + 0.4;
}

function labelingBlock(out: FrontItem[], labeling: Labeling, x: number, y0: number, w: number): void {
  let y = heading(out, x, y0, w, "Device Labeling", HEAD_PT);
  const r = 0.62;
  const cx = x + r + 0.1;
  const cy = y + r + 0.1;
  out.push({ kind: "circle", cx, cy, r });
  const [xx, yy, zz] = ["XX", "YY", "ZZ"];
  out.push(text(cx, cy - (labeling.bubble ? 0.12 : -0.06), labeling.pattern, 11, false, "middle"));
  if (labeling.bubble) {
    out.push(rule(cx - r, cy, cx + r, cy), rule(cx, cy, cx, cy + r));
    out.push(text(cx - r * 0.45, cy + 0.3, "AA", 11, false, "middle"), text(cx + r * 0.45, cy + 0.3, "BB", 11, false, "middle"));
  }
  const tx = cx + r + 0.4;
  const tw = x + w - tx;
  const lines: { value: string; bold?: boolean; gap?: number }[] = [{ value: "Point Name", bold: true }, { value: `${xx} is the device type:` }];
  const types = labeling.types;
  const after: typeof lines = [];
  if (labeling.floor) after.push({ value: `${yy} is the floor number.` });
  after.push({ value: `${zz} is the device number, counted per type.` });
  if (labeling.bubble) {
    lines.push({ value: "Device Typical Reference", bold: true, gap: 0.15 }, { value: "BB is the wiring and install detail for the device." });
    lines.push({ value: "Cable Type Reference", bold: true, gap: 0.15 }, { value: "AA is the cable the device takes." });
  }
  const print = (list: typeof lines): void => {
    for (const line of list) {
      y += line.gap ?? 0;
      for (const piece of wrap(line.value, tw, BODY_PT, line.bold)) {
        y += lineIn(BODY_PT, 1.4);
        out.push(text(tx, y, piece, BODY_PT, line.bold));
      }
    }
  };
  const tail = labeling.bubble ? lines.splice(2) : [];
  print(lines);
  // The device types in a code column, as SE-011 sets them.
  for (const type of types) {
    y += lineIn(BODY_PT, 1.4);
    out.push(text(tx + 0.2, y, type.code, BODY_PT, true), text(tx + 1.2, y, clip(type.meaning, tw - 1.3, BODY_PT), BODY_PT));
  }
  print(after);
  print(tail);
}

const CABLE_COLUMNS: readonly [string, number][] = [["Type", 0.08], ["Description", 0.18], ["Applications", 0.29], ["Installation", 0.15], ["Manufacturer", 0.13], ["Part No.", 0.17]];

function cablesBlock(out: FrontItem[], cables: readonly CableType[], typicals: readonly TypicalIndexRow[], x: number, w: number, h: number): void {
  const size = w > 11 ? 14 : 11;
  const rowH = lineIn(size, 2);
  let y = 0.2;
  if (cables.length === 0) {
    // No heading on paper over an empty table; the hint shows on screen only.
    out.push({ kind: "hint", x, y: y + 0.4, text: "Give a Device a cable or a Typical. Its cable codes list here.", sizePt: 18 });
    y += 0.9;
  } else {
    y = heading(out, x, y, w, "Cable Types", HEAD_PT);
    const columns: Column[] = CABLE_COLUMNS.map(([label, share]) => ({ label, w: w * share, align: label === "Type" ? "middle" : "start" }));
    const rows = cables.map((type) => [type.code, type.description, type.application, type.installation, type.maker, type.partNumber]);
    y = table(out, { x, y, columns, rows, sizePt: size, rowH });
    out.push(text(x, y + 0.3, "Equivalent cable may be used with prior approval.", size));
    y += 0.8;
  }
  if (typicals.length === 0 || y > h - 1.5) return;
  y = heading(out, x, y, w, "Typicals", HEAD_PT);
  const columns: Column[] = [{ label: "Typical", w: w * 0.14, align: "middle" }, { label: "Description", w: w * 0.7 }, { label: "Sheet", w: w * 0.16, align: "middle" }];
  const fit = Math.max(1, Math.floor((h - y - rowH) / rowH));
  const shown = typicals.slice(0, fit).map((row) => [row.code, row.title, row.sheet]);
  table(out, { x, y, columns, rows: shown, sizePt: size, rowH });
}

/** The Legend inside a box `w` wide and `h` tall, starting at `x0`. */
export function legendItems(input: LegendInput, x0: number, w: number, h: number): FrontItem[] {
  const out: FrontItem[] = [];
  const gap = 0.6;
  const narrow = w < 26;
  const c1 = narrow ? w * 0.27 : w * 0.28;
  const c2 = narrow ? w * 0.3 : w * 0.28;
  const c3 = w - c1 - c2 - gap * 2;
  symbolsColumn(out, input.symbols, x0, c1, h);
  const x2 = x0 + c1 + gap;
  const below = abbreviationsBlock(out, input.abbreviations, x2, 0.2, c2, input.labeling ? h * 0.6 : h - 0.2);
  if (input.labeling) labelingBlock(out, input.labeling, x2, Math.max(below, 0.2), c2);
  cablesBlock(out, input.cables, input.typicals, x2 + c2 + gap, c3, h);
  return out;
}
