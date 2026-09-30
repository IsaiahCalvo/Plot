import { TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { cableTick, dashedBox, dot, labelBox, plug } from "./symbols.ts";
import { deviceBoxHeight, drawDevice } from "./wiring-devices.ts";
import { planWiring, type DeviceSlot, type WiringPlan } from "./wiring-layout.ts";
import { drawConductors } from "./wiring-conductors.ts";
import type { CableSpec, TypicalSpec } from "./types.ts";

/**
 * The wiring diagram of a typical, Schneider style: labelled home runs from
 * the top, a dashed junction box, pass-through strips, and a fan-out to each
 * device's terminals. Returns geometry plus the wire segments per net so tests
 * can prove nothing crosses.
 */

export interface Segment {
  net: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface WiringOut {
  prims: Prim[];
  width: number;
  height: number;
  segments: Segment[];
  deviceBoxes: { id: string; box: Box }[];
  junctionBox: Box | null;
  resistors: { part: string; x: number; y: number }[];
}

/** Vertical bands of the diagram, paper inches from its top. */
export interface Bands {
  labelTop: number;
  jbTop: number;
  jbBottom: number;
  breakout: number;
  stripTop: number;
  tick2: number;
  fanEnd: number;
  splice: number;
  devTop: number;
}

export class Pen {
  prims: Prim[] = [];
  segments: Segment[] = [];
  resistors: { part: string; x: number; y: number }[] = [];
  seg(net: string, x1: number, y1: number, x2: number, y2: number, w: number = WEIGHT.wire) {
    this.prims.push({ t: "line", x1, y1, x2, y2, w, tag: `net:${net}` });
    this.segments.push({ net, x1, y1, x2, y2 });
  }
  path(net: string, pts: [number, number][], w: number = WEIGHT.wire) {
    for (let i = 1; i < pts.length; i++) this.seg(net, pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1], w);
  }
}

const HOME_WRAP = 0.55;

export function wiringDiagram(spec: TypicalSpec): WiringOut {
  const plan = planWiring(spec, spec.labelLegend ? 0.45 : 0.25);
  const pen = new Pen();
  const homes = spec.cables.filter((c) => c.home);
  const homeLines = homes.map((c) => wrap(c.home!, TEXT.body, HOME_WRAP));
  const homeH = Math.max(0.3, ...homeLines.flat().map((s) => textWidth(s, TEXT.body) + 0.05));
  const labelH = Math.max(0, ...homes.map((c) => (c.label ? labelBox(0, 0, c.label).height : 0)));
  const b = bands(spec, plan, homeH, labelH);
  const colX = (c: CableSpec) => plan.columns.get(c.id)!;

  // Home runs: destination words, label box, then into the junction box.
  homes.forEach((c, i) => {
    const x = colX(c);
    const lines = homeLines[i]!;
    lines.forEach((s, k) =>
      pen.prims.push({ t: "text", x: x + (k - (lines.length - 1) / 2) * pt(TEXT.body) * 1.15 + pt(TEXT.body) * 0.36, y: homeH - 0.04, s, size: TEXT.body, rot: -90, bold: true }),
    );
    pen.seg(c.id, x, homeH - 0.02, x, b.jbTop + 0.1, weightOf(c));
    if (c.label) pen.prims.push(...labelBox(x, b.labelTop, c.label).prims);
    pen.prims.push(...cableTick(x, b.jbTop + 0.1, c.code));
  });
  if (spec.labelLegend && homes.length) {
    const x0 = Math.min(...homes.map(colX)) - 0.12 - Math.max(...homeLines.map((l) => (l.length - 1) / 2)) * pt(TEXT.body) * 1.15;
    spec.labelLegend.forEach((s, i) =>
      pen.prims.push({ t: "text", x: x0 - (spec.labelLegend!.length - 1 - i) * pt(TEXT.body) * 1.2, y: b.labelTop + labelH, s, size: TEXT.body, rot: -90, italic: true }),
    );
  }

  const jb = spec.parts.find((p) => p.role === "enclosure");
  let jbBox: Box | null = null;
  if (jb) {
    const xs = [...homes.map(colX), ...plan.inside.flatMap((d) => [d.box.x, d.box.x + d.box.w])];
    const pad = plan.inside.length ? 0.8 : 0.4;
    const x0 = Math.min(...xs) - pad;
    const x1 = Math.max(...xs, ...plan.strips.map((s) => s.box.x + s.box.w)) + (plan.inside.length ? pad : 0.25);
    jbBox = { x: x0, y: b.jbTop, w: x1 - x0, h: b.jbBottom - b.jbTop };
    pen.prims.push(dashedBox(jbBox.x, jbBox.y, jbBox.w, jbBox.h));
    pen.prims.push({ t: "text", x: x0 - 0.03, y: b.jbBottom, s: jb.label, size: TEXT.body, rot: -90 });
  }
  for (const d of plan.inside) drawInside(pen, d, b);
  for (const s of plan.strips) drawStrip(pen, s, b);

  drawConductors(spec, plan, b, pen);
  for (const c of spec.cables) if (c.plugTo) drawPlugged(plan, b, pen, c);

  const deviceBoxes: { id: string; box: Box }[] = [];
  let bottom = b.devTop;
  for (const d of plan.devices) {
    pen.prims.push(...drawDevice(d, b.devTop));
    const h = deviceBoxHeight(d);
    deviceBoxes.push({ id: d.part.id, box: { ...d.box, y: b.devTop, h } });
    bottom = Math.max(bottom, b.devTop + h + 0.45);
  }
  const width = Math.max(plan.width, ...(jbBox ? [jbBox.x + jbBox.w + 0.1] : []));
  return { prims: pen.prims, width, height: bottom, segments: pen.segments, deviceBoxes, junctionBox: jbBox, resistors: pen.resistors };
}

function weightOf(c: CableSpec): number {
  return c.conductors.length || c.plugTo ? WEIGHT.cable : WEIGHT.box;
}

function bands(spec: TypicalSpec, plan: WiringPlan, homeH: number, labelH: number): Bands {
  const labelTop = homeH + 0.05;
  const jbTop = labelTop + labelH + 0.15;
  const insideH = plan.inside.length ? 1.9 : 0;
  const jbBottom = jbTop + Math.max(insideH, plan.strips.length ? 1.25 : 0.9);
  const breakout = jbBottom - 0.6;
  const stripTop = jbBottom + 0.22;
  const tick2 = plan.strips.length ? stripTop + 0.28 + 0.38 : jbBottom + 0.35;
  const fanEnd = tick2 + 0.2;
  const leads = spec.parts.some((p) => p.terminals.some((t) => t.lead));
  const splice = fanEnd + 0.38;
  const resistorRoom = spec.cables.some((c) => c.conductors.some((k) => k.resistor)) ? 0.45 : 0;
  const devTop = (leads ? splice + 0.5 : fanEnd + 0.55) + resistorRoom + (plan.inside.length ? 1.1 : 0);
  return { labelTop, jbTop, jbBottom, breakout, stripTop, tick2, fanEnd, splice, devTop };
}

function drawInside(pen: Pen, d: DeviceSlot, b: Bands) {
  const y = b.jbTop + 0.35;
  d.box.y = y;
  pen.prims.push({ t: "rect", x: d.box.x, y, w: d.box.w, h: d.box.h, sw: WEIGHT.box, tag: `device:${d.part.id}` });
  pen.prims.push({ t: "rect", x: d.box.x + d.box.w / 2 - 0.09, y: y + d.box.h * 0.62, w: 0.18, h: 0.18, sw: WEIGHT.thin });
  pen.prims.push({ t: "text", x: d.box.x - 0.03, y: y + d.box.h - 0.05, s: d.part.label, size: TEXT.body, rot: -90 });
}

function drawStrip(pen: Pen, s: DeviceSlot, b: Bands) {
  const { box } = s;
  const y = b.stripTop;
  pen.prims.push({ t: "rect", x: box.x, y, w: box.w, h: box.h, sw: WEIGHT.cable, tag: `device:${s.part.id}` });
  for (const x of s.pins.values()) {
    pen.prims.push({ t: "line", x1: x, y1: y - 0.06, x2: x, y2: y + box.h + 0.06, w: WEIGHT.thin, tag: `strip:${s.part.id}` });
    pen.prims.push(dot(x, y - 0.06), dot(x, y + box.h + 0.06));
  }
  const words = [s.part.label, ...(s.part.byOthers ? ["(by others)"] : [])].flatMap((w) => wrap(w, TEXT.body, 0.62));
  words.forEach((w, i) =>
    pen.prims.push({ t: "text", x: box.x - 0.1 - (words.length - 1 - i) * pt(TEXT.body) * 1.2, y: y + box.h / 2, s: w, size: TEXT.body, rot: -90, anchor: "middle" }),
  );
}

/** Whole-cable plugs: home run into an outlet, patch cord from outlet to device. */
function drawPlugged(plan: WiringPlan, b: Bands, pen: Pen, c: CableSpec) {
  const inside = plan.inside.find((d) => d.part.id === c.plugTo);
  const device = plan.devices.find((d) => d.part.id === c.plugTo);
  const src = plan.inside.find((d) => d.part.id === c.from);
  const x = plan.columns.get(c.id)!;
  if (inside && c.home) pen.seg(c.id, x, b.jbTop + 0.1, x, inside.box.y, WEIGHT.cable);
  if (device && src) {
    const y0 = src.box.y + src.box.h + 0.13;
    pen.prims.push(...plug(x, y0, false));
    pen.seg(c.id, x, y0 + 0.085, x, b.devTop - 0.19, WEIGHT.cable);
    pen.prims.push(...plug(x, b.devTop - 0.105, true));
    pen.prims.push(...cableTick(x, b.devTop - 0.45, c.tickText ?? c.code));
  }
}
