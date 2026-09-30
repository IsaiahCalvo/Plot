import { TEXT, WEIGHT } from "./geometry.ts";
import { cableTick, dot, resistor } from "./symbols.ts";
import { conductorOrder, landings, tickSide, type WiringPlan } from "./wiring-layout.ts";
import type { Bands, Pen } from "./wiring.ts";
import type { CableSpec, Conductor, TermRef, TypicalSpec } from "./types.ts";

/** Conductors: breakouts, pass-through strips, fans to terminals, splices, resistors, jumpers. */

const ABBR: Record<string, string> = { Red: "Rd", Black: "Bk", White: "Wt", Green: "Gn", Brown: "Br", Blue: "Bl", Orange: "Or", Yellow: "Yl" };
const PIN_TOP = 0.017; // where a wire meets a terminal circle, below the box top

function colorText(pen: Pen, x: number, y: number, s: string) {
  pen.prims.push({ t: "text", x: x + (TEXT.body / 72) * 0.36, y, s, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
}

export function drawConductors(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen) {
  const pinX = (t: TermRef) => plan.devices.find((d) => d.part.id === t.part)?.pins.get(t.terminal);
  const landed = new Set<string>();
  for (const c of spec.cables) for (const t of landings(c)) landed.add(`${t.part}.${t.terminal}`);
  for (const j of spec.jumpers ?? []) { landed.add(`${j.a.part}.${j.a.terminal}`); landed.add(`${j.b.part}.${j.b.terminal}`); }
  for (const c of spec.cables) for (const k of c.conductors) if (k.resistor?.across) landed.add(`${k.to[0]!.part}.${k.resistor.across}`);

  for (const c of spec.cables) {
    if (c.plugTo || !c.conductors.length) continue;
    const x = plan.columns.get(c.id)!;
    const strip = c.via?.length ? plan.strips.find((s) => s.part.id === c.via![c.via!.length - 1]) : undefined;
    if (strip) {
      pen.seg(c.id, x, b.jbTop + 0.1, x, b.breakout, WEIGHT.cable);
      const assign = plan.stripPins.get(strip.part.id)!;
      const top = b.stripTop - 0.06;
      const bot = b.stripTop + strip.box.h + 0.06;
      for (const i of conductorOrder(c, pinX)) {
        const px = strip.pins.get(assign.get(`${c.id}#${i}`)!)!;
        const net = `${c.id}#${i}`;
        const color = c.conductors[i]!.color;
        pen.path(net, [[x, b.breakout], [px, b.breakout + 0.12], [px, top]]);
        colorText(pen, px, b.breakout + 0.3, color);
        pen.path(net, [[px, bot], [px, b.tick2 - 0.16], [x, b.tick2 - 0.02]]);
        colorText(pen, px, bot + 0.1, ABBR[color] ?? color);
      }
    } else {
      pen.seg(c.id, x, b.jbTop + 0.1, x, b.tick2, WEIGHT.cable);
    }
    pen.prims.push(...cableTick(x, b.tick2, c.code, tickSide(plan.columns, c.id)));
    for (const i of conductorOrder(c, pinX)) drawFan(spec, pen, c, i, x, b, pinX);
  }
  drawJumpers(spec, b, pen, pinX);
  drawSpareLeads(plan, b, pen, landed);
}

function drawFan(spec: TypicalSpec, pen: Pen, c: CableSpec, i: number, x: number, b: Bands, pinX: (t: TermRef) => number | undefined) {
  const k: Conductor = c.conductors[i]!;
  const net = `${c.id}#${i}`;
  const targets = k.to.map((t) => ({ t, x: pinX(t) })).filter((q): q is { t: TermRef; x: number } => q.x !== undefined).sort((a, b2) => a.x - b2.x);
  const first = targets[0];
  if (!first) return;
  const p0 = first.x;
  const end = b.devTop + PIN_TOP;
  pen.path(net, [[x, b.tick2 + 0.02], [p0, b.fanEnd]]);
  colorText(pen, p0, b.fanEnd + 0.13, k.color);
  const lead = leadOf(spec, first.t);
  let y = b.fanEnd;
  if (lead) {
    pen.seg(net, p0, y, p0, b.splice);
    pen.prims.push(dot(p0, b.splice));
    colorText(pen, p0, b.splice + 0.14, lead);
    y = b.splice;
  }
  if (k.resistor?.mode === "series") {
    const r0 = b.devTop - 0.52;
    const r1 = b.devTop - 0.28;
    pen.seg(net, p0, y, p0, r0);
    pen.prims.push(...resistor(p0, r0, p0, r1, k.resistor.ohms));
    pen.resistors.push({ part: first.t.part, x: p0, y: (r0 + r1) / 2 });
    y = r1;
  }
  pen.seg(net, p0, y, p0, end);
  // Parallel landings: branch across at one height, with a junction dot.
  const by = b.devTop - 0.24;
  for (const q of targets.slice(1)) {
    pen.prims.push(dot(p0, by));
    pen.path(net, [[p0, by], [q.x, by], [q.x, end]]);
  }
  if (k.resistor?.mode === "parallel" && k.resistor.across) {
    const across = pinX({ part: first.t.part, terminal: k.resistor.across });
    if (across !== undefined) {
      const ry = b.devTop - 0.1;
      pen.prims.push(dot(p0, ry), dot(across, ry));
      pen.prims.push(...resistor(p0, ry, across, ry, k.resistor.ohms));
      pen.resistors.push({ part: first.t.part, x: (p0 + across) / 2, y: ry });
      const acrossLanded = spec.cables.some((cc) => cc.conductors.some((kk) => kk.to.some((t) => t.part === first.t.part && t.terminal === k.resistor!.across)));
      if (!acrossLanded) pen.seg(`${net}~r`, across, ry, across, end);
    }
  }
}

/** Terminal pigtail colour, if the product has flying leads instead of screws. */
function leadOf(spec: TypicalSpec, t: TermRef): string | undefined {
  return spec.parts.find((p) => p.id === t.part)?.terminals.find((x) => x.name === t.terminal)?.lead;
}

function drawJumpers(spec: TypicalSpec, b: Bands, pen: Pen, pinX: (t: TermRef) => number | undefined) {
  (spec.jumpers ?? []).forEach((j, i) => {
    const xa = pinX(j.a);
    const xb = pinX(j.b);
    if (xa === undefined || xb === undefined) return;
    const y = b.devTop - 0.1;
    pen.path(`jumper#${i}`, [[xa, b.devTop + PIN_TOP], [xa, y], [xb, y], [xb, b.devTop + PIN_TOP]]);
    if (j.color) pen.prims.push({ t: "text", x: (xa + xb) / 2, y: y - 0.03, s: j.color, size: TEXT.body, anchor: "middle" });
  });
}

/** Unused pigtails: a short stub with its colour, as Schneider shows the spare white lead. */
function drawSpareLeads(plan: WiringPlan, b: Bands, pen: Pen, landed: Set<string>) {
  for (const d of plan.devices) {
    for (const t of d.part.terminals) {
      if (!t.lead || landed.has(`${d.part.id}.${t.name}`)) continue;
      const x = d.pins.get(t.name)!;
      pen.seg(`spare:${d.part.id}.${t.name}`, x, b.devTop + PIN_TOP, x, b.splice + 0.05);
      colorText(pen, x, b.splice + 0.2, t.lead);
    }
  }
}
