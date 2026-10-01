import { TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, cableTick, dot, labelBox, labelBoxHeight, plug } from "./symbols.ts";
import { Pen, type WiringOut } from "./wiring.ts";
import { pinOf, planAvWiring, type AvPlan } from "./av-wiring-layout.ts";
import { avBoxHeight, drawAvDevice, nameLines } from "./av-wiring-devices.ts";
import type { AvLine, CableSpec, TypicalSpec } from "./types.ts";

/**
 * AV wiring diagram: every line is a cable with a parallel drop to each
 * device it feeds, the way Bogen draws speakers in parallel, so a 70 V line
 * reads as parallel and no conductor ever crosses another. Open ends (home
 * runs, "To Zone Speakers") carry SE-011's words, label box and code tag;
 * each drop carries its code tag and fans out to the terminals with the
 * conductor colors written on the wires.
 */

const HOME_WRAP = pt(34);
const LEVEL = pt(13.5);
const FAN = pt(4.5);
const RISER = pt(36);
const LEFT = pt(70);

interface Bands { cableTop: number; labelTop: number; tagY: number; levels: number[]; cab: number; fanEnd: number; devTop: number }

const cableOf = (spec: TypicalSpec, l: AvLine): CableSpec => {
  const c = spec.cables.find((k) => k.id === l.cable);
  if (!c) throw new Error(`Typical ${spec.code}: no cable "${l.cable}"`);
  return c;
};
/** An open end at the top: a home run in, or a device's line out to words. */
const openTop = (l: AvLine) => !l.from || l.drops.length === 0;
const needsTrunk = (l: AvLine) => (l.from ? l.drops.length > 0 : l.drops.length > 1 || !!l.end);

export function avWiringDiagram(spec: TypicalSpec): WiringOut {
  const lines = spec.avLines ?? [];
  const plan = planAvWiring(spec, LEFT);
  const pen = new Pen();
  const words = (l: AvLine) => wrap(cableOf(spec, l).home ?? "", TEXT.body, HOME_WRAP);
  const homeH = Math.max(0.3, ...lines.filter(openTop).flatMap(words).map((s) => textWidth(s, TEXT.body) + 0.03));
  const labels = lines.filter(openTop).map((l) => cableOf(spec, l).label ?? "").filter(Boolean);
  const labelH = labelBoxHeight(labels);
  const col = (e: { part: string; lands: (string | null)[] }) => {
    const xs = (e.lands.length ? e.lands : [null]).map((t) => pinOf(plan, e.part, t)).filter((x): x is number => x !== undefined);
    return xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
  };
  // Trunks: the narrowest span sits lowest, so a wider line passes over it.
  const spans = lines.filter(needsTrunk).map((l) => {
    const xs = [...(l.from ? [col(l.from)] : []), ...l.drops.map(col)];
    return { l, w: Math.max(...xs) - Math.min(...xs) + (l.end ? 1 : 0) };
  }).sort((a, b) => a.w - b.w);
  const cableTop = homeH + SE.homeTextGap;
  const labelTop = cableTop + SE.labelGap;
  const tagY = labelTop + labelH + pt(11);
  const deepest = tagY + pt(18) + (spans.length - 1) * LEVEL;
  const levels = spans.map((_, k) => deepest - k * LEVEL);
  const cab = deepest + pt(30);
  const b: Bands = { cableTop, labelTop, tagY, levels, cab, fanEnd: cab + FAN, devTop: cab + FAN + RISER };
  const trunkY = new Map(spans.map((s, k) => [s.l, levels[k]!]));
  const labelPrims: Prim[] = [];
  const pinned = new Set<string>();
  const columns = lines.flatMap((l) => [...(l.from ? [col(l.from)] : []), ...l.drops.map(col)]);
  lines.forEach((l) => drawLine(spec, l, plan, b, pen, col, trunkY.get(l), labelPrims, words(l), labelH, pinned, columns));
  if (spec.labelLegend && lines.some((l) => !l.from)) {
    const first = Math.min(...lines.filter((l) => !l.from).map((l) => col(l.drops[0]!)));
    const n = spec.labelLegend.length;
    spec.labelLegend.forEach((s, i) =>
      pen.prims.push({ t: "text", x: first - SE.labelW / 2 - pt(3.72) - (n - 1 - i) * SE.legendLine, y: labelTop + labelH, s, size: TEXT.body, rot: -90, italic: true, font: "arial", tag: "legend" }),
    );
  }
  pen.prims.push(...labelPrims);
  const deviceBoxes: { id: string; box: Box }[] = [];
  let bottom = b.devTop;
  for (const d of plan.devices) {
    pen.prims.push(...drawAvDevice(d, b.devTop));
    const h = avBoxHeight(d);
    deviceBoxes.push({ id: d.part.id, box: { ...d.box, y: b.devTop, h } });
    bottom = Math.max(bottom, b.devTop + h + SE.nameGap + nameLines(d).length * SE.nameLine);
  }
  return { prims: pen.prims, width: planWidth(plan, lines, spec), height: bottom, segments: pen.segments, deviceBoxes, junctionBox: null, resistors: [] };
}

function planWidth(plan: AvPlan, lines: AvLine[], spec: TypicalSpec): number {
  const ends = lines.filter((l) => l.end).map((l) => textWidth(l.end!, TEXT.body) + pt(40));
  return plan.width + Math.max(0, ...ends) * (spec.avLines?.length ? 1 : 0);
}

type Col = (e: { part: string; lands: (string | null)[] }) => number;

function drawLine(spec: TypicalSpec, l: AvLine, plan: AvPlan, b: Bands, pen: Pen, col: Col, trunk: number | undefined, labels: Prim[], words: string[], labelH: number, pinned: Set<string>, columns: number[]) {
  const c = cableOf(spec, l);
  // Code words go left of the cable unless another cable runs within their reach there.
  const side = (x: number, s: string): -1 | 1 => (columns.some((o) => o < x - 1e-6 && x - o < textWidth(s, TEXT.body) + pt(14)) ? 1 : -1);
  const w = c.conductors.length || c.plugTo !== undefined ? WEIGHT.cable : WEIGHT.box;
  const net = c.id;
  const code = c.tickText ?? c.code;
  const drops = l.drops.map((d) => ({ d, x: col(d) }));
  const src = l.from ? col(l.from) : drops[0]!.x;
  if (openTop(l)) {
    // Words, label box and code tag on the open end, SE-011 style.
    words.forEach((s, k) => pen.prims.push({ t: "text", x: src + SE.homeTextDx + k * SE.homeLine, y: b.cableTop - SE.homeTextGap, s, size: TEXT.body, rot: -90, tag: "home" }));
    if (c.label) labels.push(...labelBox(src, b.labelTop, c.label, labelH).prims);
    pen.prims.push(...cableTick(src, b.tagY, code, side(src, code)));
    // A home run comes straight down to its first device; a device's open line rises straight to its words.
    pen.seg(net, src, b.cableTop, src, b.cab, w);
  }
  if (l.from) {
    if (!openTop(l)) {
      pen.seg(net, src, b.cab, src, trunk!, w);
      pen.prims.push(...cableTick(src, b.cab - pt(11), code, side(src, code)));
    }
    fan(spec, l.from, src, c, b, pen, plan, pinned);
  }
  if (trunk !== undefined) {
    const xs = [src, ...drops.map((q) => q.x)];
    const xEnd = l.end ? Math.max(...xs) + pt(24) : Math.max(...xs);
    pen.seg(net, Math.min(...xs), trunk, xEnd, trunk, w);
    for (const x of xs) if (x !== xEnd && (x !== src || !l.from)) pen.prims.push(dot(x, trunk, pt(2)));
    if (l.end) {
      pen.prims.push({ t: "line", x1: xEnd + pt(1.12), y1: trunk - pt(2.25), x2: xEnd - pt(1.13), y2: trunk + pt(2.25), w: WEIGHT.box });
      pen.prims.push({ t: "text", x: xEnd + pt(3.5), y: trunk + pt(1.8), s: l.end, size: TEXT.body, tag: "lineEnd" });
    }
  }
  for (const { d, x } of drops) {
    if (trunk !== undefined && !(x === src && !l.from)) {
      pen.seg(net, x, trunk, x, b.cab, w);
      pen.prims.push(...cableTick(x, b.cab - pt(11), code, side(x, code)));
    }
    fan(spec, d, x, c, b, pen, plan, pinned);
  }
}

/** One end of a cable: conductors fan from the cable end to the pins, or a plug into the jack. */
function fan(spec: TypicalSpec, e: { part: string; lands: (string | null)[] }, x: number, c: CableSpec, b: Bands, pen: Pen, plan: AvPlan, pinned: Set<string>) {
  if (!c.conductors.length) {
    const jx = pinOf(plan, e.part, null)!;
    const top = b.devTop - pt(4.5) - PLUG.h;
    pen.seg(c.id, jx, b.cab, jx, top, WEIGHT.cable);
    pen.prims.push(...plug(jx, top + PLUG.h / 2, true));
    return;
  }
  c.conductors.forEach((k, i) => {
    const t = e.lands[i];
    if (!t) return;
    const px = pinOf(plan, e.part, t);
    if (px === undefined) throw new Error(`Typical ${spec.code}: ${e.part} has no terminal "${t}"`);
    const netI = `${c.id}#${i}`;
    pen.seg(netI, x, b.cab, px, b.fanEnd);
    const key = `${e.part}.${t}`;
    if (pinned.has(key)) {
      pen.prims.push(dot(px, b.fanEnd));
      return;
    }
    pinned.add(key);
    pen.seg(netI, px, b.fanEnd, px, b.devTop);
    pen.prims.push({ t: "text", x: px + SE.colorDx, y: (b.fanEnd + b.devTop) / 2, s: k.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
  });
}
