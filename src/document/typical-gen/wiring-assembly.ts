import { WEIGHT, pt, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { cableTick, dashedBox, dot } from "./symbols.ts";
import { tickSide, type WiringPlan } from "./wiring-layout.ts";
import { weightOf, type Bands, type Pen } from "./wiring.ts";
import type { CableSpec, ResistorAssembly, TermRef, TypicalSpec } from "./types.ts";

/**
 * Galaxy's GRI 6644-1 end-of-line resistor assembly (Galaxy SEC-L03 B3,
 * SEC-L05 D2), measured in points on its pages: the pair spliced onto the
 * assembly's Blue leads, a 1K in series on the left lead, the right lead
 * jogging 7.87 pt out and back so a second 1K can sit across both, all in a
 * 20.25 x 29.25 pt dashed box, out on two Black leads.
 */

type ColorText = (pen: Pen, x: number, yMid: number, s: string) => void;
type PinX = (t: TermRef) => number | undefined;

const SMALL = 3.96;

/** A zigzag of six teeth, 1.58 pt either side of the run, from a to b (vertical or horizontal). */
function zig(x0: number, y0: number, x1: number, y1: number): Prim {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const step = len / 6;
  const pts: [number, number][] = [[x0, y0]];
  for (let k = 0; k < 6; k++) {
    const s = (k + 0.5) * step;
    const side = k % 2 ? -1 : 1;
    pts.push([x0 + ux * s - uy * side * pt(1.58), y0 + uy * s + ux * side * pt(1.58)]);
  }
  pts.push([x1, y1]);
  return { t: "poly", pts, w: WEIGHT.thin, tag: "resistor" };
}

/** The assembly between its dots: left lead x `xl`, right lead `xr`, nets for each. */
export function drawAssembly(b: Bands, pen: Pen, asm: ResistorAssembly, xl: number, xr: number, nets: [string, string], colorText: ColorText) {
  const y = (v: number) => b.jbTop + pt(v);
  const dY = y(asm.dots);
  const bY = y(asm.box);
  const outs = Array.isArray(asm.out) ? asm.out.map(y) : [y(asm.out), y(asm.out)];
  const jog = xr + pt(7.87);
  pen.prims.push(dot(xl, dY), dot(xr, dY));
  for (const x of [xl, xr]) colorText(pen, x, (dY + bY) / 2, "Blue");
  pen.seg(nets[0], xl, dY, xl, bY + pt(7.87));
  pen.prims.push(zig(xl, bY + pt(7.87), xl, bY + pt(15.75)));
  pen.seg(nets[0], xl, bY + pt(15.75), xl, outs[0]!);
  pen.path(nets[1], [[xr, dY], [xr, bY + pt(2.25)], [jog, bY + pt(2.25)], [jog, bY + pt(27)], [xr, bY + pt(27)], [xr, outs[1]!]]);
  const ry = bY + pt(19.12);
  pen.prims.push({ t: "circle", cx: xl, cy: ry, r: pt(0.56), sw: WEIGHT.thin, fill: "#000" }, { t: "circle", cx: jog, cy: ry, r: pt(0.56), sw: WEIGHT.thin, fill: "#000" });
  pen.prims.push({ t: "line", x1: xl, y1: ry, x2: xl + pt(3.37), y2: ry, w: WEIGHT.thin, tag: "resistor" });
  pen.prims.push(zig(xl + pt(3.37), ry, xl + pt(11.25), ry));
  pen.prims.push({ t: "line", x1: xl + pt(11.25), y1: ry, x2: jog, y2: ry, w: WEIGHT.thin, tag: "resistor" });
  pen.resistors.push({ part: nets[0], x: xl, y: bY + pt(11.8) }, { part: nets[0], x: xl + pt(7.3), y: ry });
  const box = { x: xl - pt(3.38), y: bY, w: pt(20.25), h: pt(29.25) };
  pen.prims.push({ ...dashedBox(box.x, box.y, box.w, box.h), tag: "resistorAssembly" });
  pen.prims.push(
    { t: "text", x: box.x - pt(0.97), y: box.y + box.h, s: "Resistor Assembly", size: SMALL, rot: -90, anchor: "start", font: "calibri" },
    { t: "text", x: xl + pt(5.75), y: bY + pt(11.8), s: "1K", size: SMALL, rot: -90, anchor: "middle", font: "calibri" },
    { t: "text", x: xl + pt(7.31), y: ry + pt(5.78), s: "1K", size: SMALL, anchor: "middle", font: "calibri" },
    { t: "text", x: box.x + box.w + pt(3.48), y: box.y + box.h / 2, s: "GRI 6644-1", size: SMALL, rot: -90, anchor: "middle", font: "calibri" },
  );
  const out = Math.min(...outs);
  for (const x of [xl, xr]) colorText(pen, x, (bY + pt(29.25) + out) / 2, "Black");
  if (asm.outDots !== false) pen.prims.push(dot(xl, outs[0]!), dot(xr, outs[1]!));
  return outs;
}

/**
 * A cable that passes its tag, breaks out and goes through the assembly on
 * its own (Galaxy B3's and D2's L3): from the Black leads each conductor goes
 * straight down to its pin, or across at the out dots to a pin further over.
 */
export function drawAssemblyRun(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen, c: CableSpec, colorText: ColorText, pinX: PinX) {
  const asm = c.assembly!;
  const x = plan.columns.get(c.id)!;
  const y = (v: number) => b.jbTop + pt(v);
  const fanY = y(asm.fan ?? asm.tag! + 6.9);
  const xs = [x - SE.pitch / 2, x + SE.pitch / 2];
  const nets: [string, string] = [`${c.id}#0`, `${c.id}#1`];
  pen.seg(c.id, x, b.cableTop, x, fanY, weightOf(c));
  pen.prims.push(...cableTick(x, y(asm.tag!), c.code, tickSide(plan.columns, c.id, c.tickSide)));
  xs.forEach((xi, k) => {
    pen.seg(nets[k]!, x, fanY, xi, fanY + SE.fan);
    pen.seg(nets[k]!, xi, fanY + SE.fan, xi, y(asm.dots));
    colorText(pen, xi, (fanY + SE.fan + y(asm.dots)) / 2, c.conductors[k]!.color);
  });
  const outs = drawAssembly(b, pen, asm, xs[0]!, xs[1]!, nets, colorText);
  c.conductors.slice(0, 2).forEach((k, i) => {
    const t = k.to[0];
    const p = t && pinX(t);
    if (!t || p === undefined) return;
    const xi = xs[i]!;
    const yo = outs[i]!;
    pen.path(nets[i]!, Math.abs(p - xi) < 1e-6 ? [[xi, yo], [xi, b.devTop]] : [[xi, yo], [p, yo], [p, b.devTop]]);
    const lead = spec.parts.find((q) => q.id === t.part)?.terminals.find((q) => q.name === t.terminal)?.lead;
    if (lead) colorText(pen, p, b.splice + SE.fanColor, lead);
  });
}

