import { boxLabel } from "./box-label.ts";
import { DASH, TEXT, WEIGHT, getBodyFace, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, cableTick, dashedBox, jack, labelBox, labelBoxHeight, plug } from "./symbols.ts";
import { placeSymbol } from "./symbols/index.ts";
import { DIP_NOTE_Y, deviceBoxHeight, drawDevice } from "./wiring-devices.ts";
import { planWiring, stripNameLines, type DeviceSlot, type WiringPlan } from "./wiring-layout.ts";
import { drawConductors } from "./wiring-conductors.ts";
import { drawSupply } from "./wiring-home.ts";
import { planHomeTop } from "./wiring-home-plan.ts";
import type { CableSpec, TypicalSpec } from "./types.ts";

/**
 * The wiring diagram of a typical, Schneider style: labelled home runs from
 * the top, a dashed junction box, pass-through strips, and a fan-out to each
 * device's terminals. Every band height is SE-011's (se011.ts). Returns
 * geometry plus the wire segments per net so tests can prove nothing crosses.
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
  /** Top of the junction box band, paper inches, whether or not a box is drawn. */
  jbTop?: number;
  resistors: { part: string; x: number; y: number }[];
  /** Head-end parts drawn at the top of their home run (a lock power supply). */
  homeBoxes?: { id: string; box: Box }[];
}

/** Vertical bands of the diagram, paper inches from its top. */
export interface Bands {
  cableTop: number;
  labelTop: number;
  jbTop: number;
  tagTop: number;
  jbBottom: number;
  breakout: number;
  /** Hinge strip pin dots (top row). */
  stripTop: number;
  /** Where cables open into conductors to the devices, and where that fan ends. */
  fanTop: number;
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

export function wiringDiagram(spec: TypicalSpec): WiringOut {
  const plan = planWiring(spec, spec.labelLegend ? 0.45 : 0.25);
  const pen = new Pen();
  const homes = spec.cables.filter((c) => c.home);
  const top = planHomeTop(spec, plan.columns, homes);
  const labelH = spec.layout?.labelH !== undefined ? pt(spec.layout.labelH) : labelBoxHeight(homes.map((c) => c.label ?? "").filter(Boolean));
  const b = bands(spec, top.homeH, labelH);
  const colX = (c: CableSpec) => plan.columns.get(c.id)!;
  // Label boxes are white-filled and sit on top of their cable, as on SE-011.
  const labels: Prim[] = [];
  const homeBoxes: { id: string; box: Box }[] = [];

  // Home runs: destination words (or the head-end supply's box), label box, code tag, then into the junction box.
  homes.forEach((c) => {
    const x = colX(c);
    const supply = top.supplies.get(c.id);
    if (supply) {
      const yc = b.cableTop - supply.lift;
      homeBoxes.push({ id: supply.geo.part.id, box: drawSupply(pen, c, supply.geo, x, yc) });
      pen.seg(c.id, x, yc, x, b.cableTop, weightOf(c));
    } else {
      // SE-011 (A1, B4, G1) and Galaxy (B3, D2) end the door position cable's (L3) words 1.46 pt nearer its run than the others.
      const gap = spec.context.kind === "door" && c.code === "L3" ? SE.homeTextGap - pt(1.46) : SE.homeTextGap;
      const { words, extra } = top.lines.get(c.id)!;
      // Home landings printed after the words; the block shifts left by their lines so the words keep their room.
      words.forEach((s, k) =>
        pen.prims.push({ t: "text", x: x + SE.homeTextDx + pt(c.homeDx ?? 0) + (k - extra) * SE.homeLine, y: b.cableTop - gap, s, size: TEXT.body, rot: -90, tag: k < words.length - extra ? "home" : "homeTerminals" }),
      );
    }
    if (c.label) labels.push(...labelBox(x, b.labelTop, c.label, c.labelH !== undefined ? pt(c.labelH) : labelH, spec.context.kind === "door" ? "bottom" : "middle").prims);
    // A supply box's run is tagged where it leaves the box (Galaxy B5), so not again at the junction box top.
    if (!supply) pen.prims.push(...cableTick(x + pt(c.tagDx ?? 0), b.tagTop, c.code, c.topTickSide === "right" ? 1 : -1));
  });
  if (spec.labelLegend && homes.length) {
    // SE-011: next to the label box on a one-cable typical, further out on the door (28.35 pt).
    const n = spec.labelLegend.length;
    const bottom = spec.layout?.legendAbove !== undefined ? b.jbTop - pt(spec.layout.legendAbove) : b.labelTop + labelH;
    // SE-011 B4 sets it right of the last home run, in Calibri italic; A1 and the rest on the left in Arial italic.
    const right = spec.layout?.legendRight;
    const leftGap = spec.layout?.legendLeft !== undefined ? pt(spec.layout.legendLeft) : homes.length > 1 ? SE.legendDx : SE.labelW / 2 + pt(3.72);
    const first = right !== undefined ? Math.max(...homes.map(colX)) + pt(right) : Math.min(...homes.map(colX)) - leftGap - (n - 1) * SE.legendLine;
    spec.labelLegend.forEach((s, i) =>
      pen.prims.push({ t: "text", x: first + i * SE.legendLine, y: bottom, s, size: TEXT.body, rot: -90, italic: true, font: spec.layout?.legendFont ?? (right !== undefined ? "calibri" : "arial"), tag: "legend" }),
    );
  }

  const jbBox = drawJunctionBox(spec, plan, b, pen);
  for (const d of plan.inside) drawInside(pen, d, b);
  for (const s of plan.strips) drawStrip(pen, s, b, spec.layout?.stripNameGap);

  drawConductors(spec, plan, b, pen);
  for (const c of spec.cables) if (c.plugTo) drawPlugged(plan, b, pen, c);
  pen.prims.push(...labels);

  const deviceBoxes: { id: string; box: Box }[] = [];
  let bottom = b.devTop;
  for (const d of plan.devices) {
    pen.prims.push(...drawDevice(d, b.devTop));
    const h = deviceBoxHeight(d);
    deviceBoxes.push({ id: d.part.id, box: { ...d.box, y: b.devTop, h } });
    bottom = Math.max(bottom, b.devTop + h + SE.nameGap + 3 * SE.nameLine, d.part.dipSwitch ? b.devTop + h + pt(d.part.dipNote ? DIP_NOTE_Y + 2 : 32) : 0);
  }
  dashExisting(spec, pen.prims);
  const width = Math.max(plan.width, ...(jbBox ? [jbBox.x + jbBox.w + 0.1] : []));
  return { prims: pen.prims, width, height: bottom, segments: pen.segments, deviceBoxes, junctionBox: jbBox, jbTop: b.jbTop, resistors: pen.resistors, homeBoxes };
}

/**
 * The cables already in the wall: one marked existing, or one whose conductors land only on existing parts and
 * whose home part, if it has one on the drawing, is existing too (an existing strike on an existing lock supply).
 */
export function existingCables(spec: TypicalSpec): Set<string> {
  const parts = new Map(spec.parts.map((part) => [part.id, part]));
  const out = new Set<string>();
  for (const c of spec.cables) {
    const lands = c.conductors.flatMap((k) => k.to.map((t) => t.part));
    const home = c.homePart ? parts.get(c.homePart) : undefined;
    const allOld = lands.length > 0 && lands.every((id) => parts.get(id)?.existing === true) && (!home || home.existing === true);
    if (c.existing || allOld) out.add(c.id);
  }
  return out;
}

/** Schneider draws what stays dashed: every conductor line of an existing cable (Waldo gap 6). */
function dashExisting(spec: TypicalSpec, prims: Prim[]): void {
  const old = existingCables(spec);
  if (!old.size) return;
  prims.forEach((p, i) => {
    if (p.t !== "line" || !p.tag?.startsWith("net:")) return;
    const net = p.tag.slice(4);
    const id = net.split("#")[0]!.split("~")[0]!;
    if (old.has(id)) prims[i] = { ...p, dash: DASH };
  });
}

export function weightOf(c: CableSpec): number {
  return c.conductors.length || c.plugTo ? WEIGHT.cable : WEIGHT.box;
}

function bands(spec: TypicalSpec, homeH: number, labelH: number): Bands {
  const cableTop = homeH + SE.homeTextGap;
  const labelTop = cableTop + SE.labelGap;
  // SE-011: box top 4.5 pt under the home-run top, junction box 49.5 pt under it;
  // a taller label box pushes the junction box down so 4.5 pt stays clear.
  const jbTop = cableTop + Math.max(SE.homeTop, SE.labelGap + labelH + SE.labelGap);
  const jbBottom = jbTop + SE.jbH;
  const fanTop = jbTop + SE.fanTop;
  const fanEnd = fanTop + SE.fan;
  const splice = fanEnd + SE.splice;
  const resistors = spec.cables.some((c) => c.conductors.some((k) => k.resistor));
  const devTop = splice + SE.devGap + (resistors ? 0.45 : 0);
  return { cableTop, labelTop, jbTop, tagTop: jbTop + SE.tagTop, jbBottom, breakout: jbTop + SE.breakout, stripTop: jbBottom + SE.stripDots, fanTop, fanEnd, splice, devTop };
}

/** Dashed junction box: 180 pt tall, 11.25 pt beyond the outermost device or strip, at least 225 pt wide. */
function drawJunctionBox(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen): Box | null {
  const jb = spec.parts.find((p) => p.role === "enclosure");
  if (!jb || spec.layout?.noWiringBox) return null;
  const slots = [...plan.devices, ...plan.strips, ...plan.inside];
  const [padL, padR] = spec.layout?.jbPad?.map(pt) ?? [SE.jbPad, SE.jbPad];
  const x0 = Math.min(...slots.map((d) => d.box.x), ...plan.columns.values()) - padL!;
  const x1 = Math.max(...slots.map((d) => d.box.x + d.box.w), ...plan.columns.values()) + padR!;
  const w = Math.max(x1 - x0, pt(225));
  const box = { x: (x0 + x1) / 2 - w / 2, y: b.jbTop, w, h: SE.jbH };
  pen.prims.push(dashedBox(box.x, box.y, box.w, box.h));
  const calibri = getBodyFace() === "calibri";
  pen.prims.push({ t: "text", x: box.x - (spec.layout?.jbLabelGap !== undefined ? pt(spec.layout.jbLabelGap) : calibri ? pt(1.86) : pt(3)), y: b.jbBottom - pt(3.9), s: boxLabel(jb), size: calibri ? TEXT.name : TEXT.body, rot: -90, tag: "jbLabel" });
  return box;
}

/** A part inside the junction box (telecom outlet): 58.5 x 72 pt, 54 pt into the box, jack near its foot. */
function drawInside(pen: Pen, d: DeviceSlot, b: Bands) {
  const y = b.jbTop + pt(54);
  d.box.y = y;
  const cx = d.box.x + d.box.w / 2;
  pen.prims.push({ t: "rect", x: d.box.x, y, w: d.box.w, h: d.box.h, sw: WEIGHT.box, tag: `device:${d.part.id}` });
  pen.prims.push(jack(cx, y + pt(58.5)));
  pen.prims.push({ t: "text", x: d.box.x - pt(2.03), y: y + d.box.h - pt(3.9), s: d.part.label, size: TEXT.body, rot: -90 });
}

/** Hinge strip: SE-011's 0.72 pt box, each pin a dot-wire-dot, name sideways on the left. */
function drawStrip(pen: Pen, s: DeviceSlot, b: Bands, gap = 5.48) {
  const { box } = s;
  const y = b.stripTop + SE.stripRectTop;
  pen.prims.push({ t: "rect", x: box.x, y, w: box.w, h: box.h, sw: SE.stripW, tag: `device:${s.part.id}` });
  for (const x of s.pins.values()) pen.prims.push(...placeSymbol("stripPin", x, b.stripTop, { tag: `strip:${s.part.id}` }));
  const words = stripNameLines(s.part);
  const lastX = box.x - pt(gap);
  words.forEach((w, i) =>
    pen.prims.push({ t: "text", x: lastX - (words.length - 1 - i) * SE.homeLine, y: y + box.h / 2, s: w, size: TEXT.body, rot: -90, anchor: "middle" }),
  );
}

/** Whole-cable plugs: home run into an outlet, patch cord from outlet to device. */
function drawPlugged(plan: WiringPlan, b: Bands, pen: Pen, c: CableSpec) {
  const inside = plan.inside.find((d) => d.part.id === c.plugTo);
  const device = plan.devices.find((d) => d.part.id === c.plugTo);
  const src = plan.inside.find((d) => d.part.id === c.from);
  const x = plan.columns.get(c.id)!;
  if (inside && c.home) pen.seg(c.id, x, b.cableTop, x, inside.box.y, WEIGHT.cable);
  // A home run plugged straight into a device (an intercom's PoE port): down through the box to a plug on the device top.
  if (device && c.home && !src) {
    const low = b.devTop - pt(4.5) - PLUG.h;
    pen.seg(c.id, x, b.cableTop, x, low, WEIGHT.cable);
    pen.prims.push(...plug(x, low + PLUG.h / 2, true));
    // The jack it plugs into, in the device box under the plug, as SE-011 draws a camera's.
    pen.prims.push(jack(x, b.devTop + SE.pitch * 2));
  }
  if (device && src) {
    const top = src.box.y + src.box.h + pt(4.5);
    pen.prims.push(...plug(x, top + PLUG.h / 2, false));
    const low = b.devTop - pt(4.5) - PLUG.h;
    pen.seg(c.id, x, top + PLUG.h, x, low, WEIGHT.cable);
    pen.prims.push(...plug(x, low + PLUG.h / 2, true));
    pen.prims.push(...cableTick(x, b.devTop - pt(42.75), c.tickText ?? c.code));
  }
}
