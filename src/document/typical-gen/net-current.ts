import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * The rack's current table (wall-fields-and-racks-decisions.md, rule 9; 550
 * Madison SEC-G06's power table): each item that draws power, its amps at
 * 120 VAC, and the total on the UPS. Amps are the makers' published maximum
 * input; a PoE switch's figure is with its full PoE budget in use.
 */
export function rackCurrent(spec: TypicalSpec, x: number, y: number): { prims: Prim[]; bottom: number } {
  const rows = spec.parts.filter((p) => p.amps !== undefined && p.kind !== "ups");
  const out: Prim[] = [];
  const w1 = pt(190);
  const w2 = pt(70);
  const row = pt(9);
  const line = (yy: number): Prim => ({ t: "line", x1: x, y1: yy, x2: x + w1 + w2, y2: yy, w: WEIGHT.thin, tag: "tableRule" });
  out.push({ t: "text", x, y, s: "Rack Power (120 VAC)", size: TEXT.body, bold: true, tag: "currentTitle" });
  let cy = y + pt(5);
  out.push(line(cy));
  const cell = (s: string, yy: number, right = false, bold = false): Prim => ({ t: "text", x: right ? x + w1 + w2 - pt(3) : x + pt(3), y: yy, s, size: TEXT.body, anchor: right ? "end" : "start", ...(bold ? { bold: true } : {}), tag: "currentCell" });
  out.push(cell("Equipment", cy + pt(6.5), false, true), cell("Max. Amps", cy + pt(6.5), true, true));
  cy += row;
  out.push(line(cy));
  let total = 0;
  for (const p of rows) {
    const n = p.rackU ? "" : "";
    out.push(cell(`${p.label}${n}`, cy + pt(6.5)), cell(p.amps!.toFixed(2), cy + pt(6.5), true));
    total += p.amps!;
    cy += row;
  }
  out.push(line(cy));
  out.push(cell("Total on the UPS", cy + pt(6.5), false, true), cell(`${total.toFixed(2)} A`, cy + pt(6.5), true, true));
  cy += row;
  out.push(line(cy));
  out.push({ t: "line", x1: x, y1: y + pt(5), x2: x, y2: cy, w: WEIGHT.thin, tag: "tableRule" }, { t: "line", x1: x + w1, y1: y + pt(5), x2: x + w1, y2: cy, w: WEIGHT.thin, tag: "tableRule" }, { t: "line", x1: x + w1 + w2, y1: y + pt(5), x2: x + w1 + w2, y2: cy, w: WEIGHT.thin, tag: "tableRule" });
  return { prims: out, bottom: cy };
}
