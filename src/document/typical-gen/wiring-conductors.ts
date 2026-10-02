import { TEXT, WEIGHT, pt } from "./geometry.ts";
import { SE } from "./se011.ts";
import { cableTick, dot, resistor } from "./symbols.ts";
import { conductorOrder, landings, tickSide, type WiringPlan } from "./wiring-layout.ts";
import { weightOf, type Bands, type Pen } from "./wiring.ts";
import { drawBoxSplices, drawSpliced, spareWord, splicedCables } from "./wiring-splices.ts";
import { drawAssemblyRun } from "./wiring-assembly.ts";
import type { CableSpec, Conductor, TermRef, TypicalSpec } from "./types.ts";

/**
 * Conductors, SE-011 style: the cable breaks out in the junction box (spares
 * stop there), used conductors run through the hinge strip, regroup at a code
 * tag, then fan to the device pins with splices to pigtails.
 */

const ABBR: Record<string, string> = { Red: "Rd", Black: "Bk", White: "Wt", Green: "Gn", Brown: "Br", Blue: "Bl", Orange: "Or", Yellow: "Yl" };

type PinX = (t: TermRef) => number | undefined;

/** SE-011 G1: a conductor slanting from its slot to its pin drops 14.6 pt. */
const SLANT = pt(14.6);

/** Colour words under a device fan: the door position cable (L3) at the breakout spacing, the rest midway to the splice. */
const fanWords = (c: CableSpec) => (c.code === "L3" ? SE.breakWords : SE.fanColor);

function colorText(pen: Pen, x: number, yMid: number, s: string) {
  pen.prims.push({ t: "text", x: x + SE.colorDx, y: yMid, s, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
}

export function drawConductors(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen) {
  const pinX: PinX = (t) => plan.devices.find((d) => d.part.id === t.part)?.pins.get(t.terminal);
  const landed = new Set<string>();
  for (const c of spec.cables) for (const t of landings(c)) landed.add(`${t.part}.${t.terminal}`);
  for (const j of spec.jumpers ?? []) { landed.add(`${j.a.part}.${j.a.terminal}`); landed.add(`${j.b.part}.${j.b.terminal}`); }
  for (const c of spec.cables) for (const k of c.conductors) if (k.resistor?.across && k.to[0]) landed.add(`${k.to[0].part}.${k.resistor.across}`);

  const spliced = splicedCables(spec);
  drawBoxSplices(spec, plan, b, pen);
  for (const c of spec.cables) {
    if (c.plugTo || !c.conductors.length) continue;
    const x = plan.columns.get(c.id)!;
    if (spliced.has(c.id)) {
      const fx = drawSpliced(spec, plan, b, pen, c, colorText, (brk) => drawStripRun(spec, plan, b, pen, c, x, brk, pinX, true));
      for (const i of conductorOrder(c, pinX)) if (c.conductors[i]!.to.length) drawFan(spec, pen, c, i, fx, b, pinX);
      continue;
    }
    if (c.peakOnly) {
      // SE-011 G1: the lock's leads rise to an open peak; its power is by others.
      for (const i of conductorOrder(c, pinX)) if (c.conductors[i]!.to.length) drawFan(spec, pen, c, i, x, b, pinX);
      continue;
    }
    if (c.assembly?.tag !== undefined) {
      // Galaxy: the cable runs to its tag, breaks out, and passes the resistor assembly on its way to the devices.
      drawAssemblyRun(spec, plan, b, pen, c, colorText, pinX);
      continue;
    }
    const strip = c.via?.length ? plan.strips.find((s) => s.part.id === c.via![c.via!.length - 1]) : undefined;
    const order = conductorOrder(c, pinX);
    const spares = order.filter((i) => !c.conductors[i]!.to.length);
    let fanX = x;
    if (strip) {
      pen.seg(c.id, x, b.cableTop, x, b.breakout, weightOf(c));
      fanX = drawStripRun(spec, plan, b, pen, c, x, b.breakout, pinX);
    } else {
      pen.seg(c.id, x, b.cableTop, x, b.fanTop, weightOf(c));
      pen.prims.push(...cableTick(x + pt(c.tagDx ?? 0), b.fanTop - SE.stub, c.code, tickSide(plan.columns, c.id, c.tickSide)));
      spares.forEach((i, k) => {
        const sx = x + (k + 1) * SE.pitch;
        pen.path(`${c.id}#${i}`, [[x, b.breakout], [sx, b.breakout + SE.fan], [sx, b.breakout + SE.spare]]);
        colorText(pen, sx, b.breakout + SE.colorBelow, c.conductors[i]!.color);
      });
      spareWord(pen, c, spares.map((_i, k) => x + (k + 1) * SE.pitch), b.breakout + SE.spare);
    }
    const used = order.filter((i) => c.conductors[i]!.to.length);
    used.forEach((i, k) => drawFan(spec, pen, c, i, fanX, b, pinX, c.fanSlots ? fanX + (k - (used.length - 1) / 2) * SE.pitch : undefined));
  }
  drawJumpers(spec, b, pen, pinX);
  drawSpareLeads(spec, plan, b, pen, landed);
}

/**
 * A cable's run through a pass-through strip (the power transfer hinge), from
 * where it breaks out at `brk`: conductors to the box foot, slanting onto
 * their pins, then regrouping at a code tag under the strip. Returns the
 * regroup x the device fan starts from.
 */
function drawStripRun(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen, c: CableSpec, x: number, brk: number, pinX: PinX, splicedAbove = false): number {
  const strip = plan.strips.find((s) => s.part.id === c.via![c.via!.length - 1])!;
  // Spares of a spliced cable were already cut at the top of the box.
  const order = conductorOrder(c, pinX).filter((i) => !(splicedAbove && c.conductors[i]!.spare));
  const assign = plan.stripPins.get(strip.part.id)!;
  const n = order.length;
  const bottom = b.stripTop + SE.stripSpan;
  const regroupTop = b.fanTop - SE.stub;
  const used = order.filter((i) => c.conductors[i]!.to.length);
  const pins = used.map((i) => strip.pins.get(assign.get(`${c.id}#${i}`)!)!);
  const fanX = pins.reduce((a, v) => a + v, 0) / Math.max(pins.length, 1);
  // SE-011 converges four conductors in 4.5 pt. A wider bundle converges
  // more steeply so its slant stays clear of the cable tag beside the stub.
  const reach = Math.max(0, ...pins.map((p) => Math.abs(p - fanX)));
  const converge = Math.max(SE.fan, Math.min(reach * 0.7, regroupTop - bottom - SE.fan));
  // Breaking out just over the strip (Galaxy B3, at the foot of the box), the words sit nearer the fan, clear of the pin dots.
  const fanEnd = brk + SE.fan;
  const words = b.stripTop - fanEnd < 2 * SE.breakWords ? SE.breakWordsTight : SE.breakWords;
  // SE-011 A1's L4: the breakout's peak sits a little left of the cable line, so each conductor slants one pitch onto its pin.
  const peak = x + pt(c.breakoutDx ?? 0);
  order.forEach((i, k) => {
    const net = `${c.id}#${i}`;
    const bx = peak + (k - (n - 1) / 2) * SE.pitch;
    const color = c.conductors[i]!.color;
    colorText(pen, bx, fanEnd + words, color);
    if (!c.conductors[i]!.to.length) {
      pen.path(net, [[peak, brk], [bx, brk + SE.fan], [bx, brk + SE.spare]]);
      return;
    }
    const px = strip.pins.get(assign.get(net)!)!;
    pen.path(net, [[peak, brk], [bx, brk + SE.fan], [bx, b.jbBottom], [px, b.stripTop]]);
    pen.path(net, [[px, bottom], [px, regroupTop - converge], [fanX, regroupTop]]);
    const word = c.conductors[i]!.hingeColor ?? color;
    colorText(pen, px, bottom + SE.abbrBelow, ABBR[word] ?? word);
  });
  pen.seg(c.id, fanX, regroupTop, fanX, b.fanTop, SE.stubW);
  pen.prims.push(...cableTick(fanX + pt(c.stripTagDx ?? 0), b.fanTop - SE.stub / 2, c.code, tickSide(plan.columns, c.id, c.tickSide)));
  return fanX;
}

function drawFan(spec: TypicalSpec, pen: Pen, c: CableSpec, i: number, x: number, b: Bands, pinX: PinX, slot?: number) {
  const k: Conductor = c.conductors[i]!;
  const net = `${c.id}#${i}`;
  const targets = k.to.map((t) => ({ t, x: pinX(t) })).filter((q): q is { t: TermRef; x: number } => q.x !== undefined).sort((a, b2) => a.x - b2.x);
  const first = targets[0];
  if (!first) return;
  const p0 = first.x;
  const end = b.devTop;
  let y = b.fanEnd;
  if (slot !== undefined && Math.abs(slot - p0) > 1e-6) {
    // SE-011 G1: fan to the slot, down to the splice row, then slant 14.6 pt across to the pin.
    pen.path(net, [[x, b.fanTop], [slot, b.fanEnd], [slot, b.splice], [p0, b.splice + SLANT]]);
    colorText(pen, slot, b.fanEnd + fanWords(c), k.color);
    pen.seg(net, p0, b.splice + SLANT, p0, end);
    return;
  }
  if (c.fanShift) {
    // Galaxy B3's L1: the fan and its dots sit off the leads; the lead rises from the device on its own.
    const s = pt(c.fanShift);
    pen.path(net, [[x + s, b.fanTop], [p0 + s, b.fanEnd], [p0 + s, b.splice]]);
    pen.prims.push(dot(p0 + s, b.splice));
    colorText(pen, p0 + s, b.fanEnd + fanWords(c), k.color);
    const lead = leadOf(spec, first.t);
    pen.seg(`${net}~lead`, p0, b.splice, p0, end);
    if (lead) colorText(pen, p0, b.splice + SE.fanColor, lead);
    return;
  }
  pen.path(net, [[x, b.fanTop], [p0, b.fanEnd]]);
  colorText(pen, p0, c.fanWordsLow ? b.splice + SE.fanColor : b.fanEnd + fanWords(c), k.color);
  const lead = leadOf(spec, first.t);
  if (lead) {
    pen.seg(net, p0, y, p0, b.splice);
    pen.prims.push(dot(p0, b.splice));
    colorText(pen, p0, b.splice + SE.fanColor, lead);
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

/**
 * Links between device terminals (two door contacts in series, a lock circuit
 * through a sensor relay and a push button), drawn as SE-011 SEC-L02 draws
 * the pair's contacts: a run 4.5 pt over the splice row, dropping onto each
 * terminal; a pigtail gets its splice dot and lead colour like any conductor.
 */
function drawJumpers(spec: TypicalSpec, b: Bands, pen: Pen, pinX: PinX) {
  (spec.jumpers ?? []).forEach((j, i) => {
    const xa = pinX(j.a);
    const xb = pinX(j.b);
    if (xa === undefined || xb === undefined) return;
    const net = `jumper#${i}`;
    const y = j.atSplice ? b.splice : b.splice - SE.fan - i * SE.stub;
    pen.seg(net, xa, y, xb, y);
    ([[xa, j.a], [xb, j.b]] as const).forEach(([x, t], end) => {
      pen.seg(net, x, y, x, b.devTop);
      const lead = leadOf(spec, t);
      if (!lead) return;
      if (j.dots?.[end] !== false) pen.prims.push(dot(x, b.splice));
      colorText(pen, x, b.splice + SE.fanColor, lead);
    });
    if (j.color) colorText(pen, (xa + xb) / 2, y - pt(6), j.color);
  });
}

/**
 * Unused pigtails: a stub up to the splice row with its colour, as Schneider
 * shows the spare white lead. Galaxy SEC-L03 stops the spare 4.5 pt short of
 * the splice row on contacts whose series link runs along that row, so the
 * lead stays clear of the link wire (no false T).
 */
function drawSpareLeads(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen, landed: Set<string>) {
  const linked = new Set((spec.jumpers ?? []).filter((j) => j.atSplice).flatMap((j) => [j.a.part, j.b.part]));
  for (const d of plan.devices) {
    for (const t of d.terminals) {
      if (!t.lead || landed.has(`${d.part.id}.${t.name}`)) continue;
      const x = d.pins.get(t.name)!;
      const top = linked.has(d.part.id) ? b.splice + SE.stub : b.splice;
      pen.seg(`spare:${d.part.id}.${t.name}`, x, b.devTop, x, top, WEIGHT.wire);
      colorText(pen, x, b.splice + SE.fanColor, t.lead);
    }
  }
}
