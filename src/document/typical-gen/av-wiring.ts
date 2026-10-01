import { TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, cableTick, labelBox, labelBoxHeight } from "./symbols.ts";
import { Pen, type WiringOut } from "./wiring.ts";
import { partById } from "./parts.ts";
import { pinOf, planAvWiring, type AvSlot } from "./av-wiring-layout.ts";
import { avBoxHeight, drawAvDevice } from "./av-wiring-devices.ts";
import { hopSeg } from "./av-hop.ts";
import { OUTLET, cordPlug, drawFan, enclosure, outletAndPatch } from "./av-wiring-draw.ts";
import { portKey, portsOf, spansOf, type Port, type Span } from "./av-wiring-spans.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * AV wiring diagram, Schneider's way: every device sits in its dashed box
 * (back can, wall box, equipment rack) and every cable goes into that box
 * through its top with its code tag inside, then opens into conductors on the
 * device's terminals. Speaker lines loop in and out of each speaker's screws
 * (Bogen's parallel drawing), so nothing is spliced outside a box. A PoE home
 * run lands on a Telecom Outlet in the box and a CAT6 patch cord runs to the
 * device (SE-011 N1). Open ends carry SE-011's words, label box and code tag.
 */

const HOME_WRAP = pt(40);
const LEVEL = pt(9);
const FAN = pt(16);
const RISER = pt(36);
const LEFT = pt(70);
const PATCH = pt(81);

interface Bands { cableTop: number; labelTop: number; encTop: number; tickY: number; cab: number; fanEnd: number; devTop: number; outletTop: number }

/** Enclosure of a device: shared (one rack around several) or its own box. */
function groupOf(spec: TypicalSpec, d: AvSlot): string | null {
  const w = d.part.within;
  if (!w) return null;
  return partById(spec, w).role === "enclosure" ? w : `${w}@${d.part.id}`;
}

export function avWiringDiagram(spec: TypicalSpec): WiringOut {
  const plan = planAvWiring(spec, LEFT);
  const spans = spansOf(spec);
  const ports = portsOf(spec, plan, spans);
  const lines = spec.avLines ?? [];
  const pen = new Pen();
  const slot = (id: string) => plan.devices.find((d) => d.part.id === id)!;
  const port = (s: Span, part: string): Port => ports.get(portKey(s, part))!;
  const group = new Map(plan.devices.map((d) => [d.part.id, groupOf(spec, d)]));
  const inside = (s: Span) => s.kind === "link" && !!group.get(s.from!.part) && group.get(s.from!.part) === group.get(s.to!.part) && !group.get(s.from!.part)!.includes("@");
  const tops = spans.filter((s) => s.kind === "home" || s.kind === "open");
  const topX = (s: Span) => (s.kind === "home" ? port(s, s.to!.part).xIn : port(s, s.from!.part).xOut);
  // A number keeps its unit on its line ("70 V", "24 VDC", "120 VAC").
  const words = (s: Span) => wrap((s.cable.home ?? "").replace(/(\d) (V|VDC|VAC|W)\b/g, "$1_$2").replace(/Type (V\d+)/g, "Type_$1"), TEXT.body, HOME_WRAP).map((t) => t.replace(/_/g, " "));
  const homeH = Math.max(0.3, ...tops.flatMap(words).map((w) => textWidth(w, TEXT.body) + 0.03));
  // A labelled cable from one box to another runs over the label band, its label box on the way down.
  const labeled = (s: Span) => s.kind === "link" && !!s.cable.label && !inside(s);
  const labels = [...tops, ...spans.filter(labeled)].map((s) => s.cable.label ?? "").filter(Boolean);
  const labelH = labels.length ? labelBoxHeight(labels) : 0;
  // Bands, top down: words, label boxes, links between boxes, the boxes.
  const cableTop = homeH + SE.homeTextGap;
  const labelTop = cableTop + SE.labelGap;
  const outer = spans.filter((s) => (s.kind === "link" && !inside(s) && !labeled(s)) || s.kind === "end");
  const inner = spans.filter(inside);
  const encTop = labelTop + labelH + pt(18) + outer.length * LEVEL + pt(6);
  const poe = lines.some((l) => l.outlet);
  const outletTop = encTop + pt(24);
  const cabMin = encTop + pt(28) + inner.length * LEVEL;
  const devTop = Math.max(cabMin + FAN + RISER, poe ? outletTop + OUTLET.h + PATCH : 0);
  const b: Bands = { cableTop, labelTop, encTop, tickY: encTop + pt(13), cab: devTop - RISER - FAN, fanEnd: devTop - RISER, devTop, outletTop };
  const width = (s: Span) => (s.kind === "end" ? pt(30) : Math.abs(port(s, s.from!.part).xOut - port(s, s.to!.part).xIn));
  const level = new Map<Span, number>();
  [...outer].sort((a, c) => width(a) - width(c)).forEach((s, k) => level.set(s, encTop - pt(8) - k * LEVEL));
  [...inner].sort((a, c) => width(a) - width(c)).forEach((s, k) => level.set(s, encTop + pt(24) + (inner.length - 1 - k) * LEVEL));
  // Labelled links share the level over the labels unless two would overlap.
  const used: [number, number, number][] = [];
  for (const s of spans.filter(labeled)) {
    const lo = Math.min(port(s, s.from!.part).xOut, port(s, s.to!.part).xIn);
    const hi = Math.max(port(s, s.from!.part).xOut, port(s, s.to!.part).xIn);
    let k = 0;
    while (used.some(([a, c, j]) => j === k && a < hi + pt(4) && lo < c + pt(4))) k++;
    used.push([lo, hi, k]);
    level.set(s, labelTop - pt(3) - k * LEVEL);
  }
  const labelXs = [...tops.filter((s) => s.cable.label).map(topX), ...spans.filter(labeled).map((s) => port(s, s.to!.part).xIn)];
  const plugTop = devTop - pt(4.5) - PLUG.h;
  /** Where a cable meets a device: the fan's start, the plug's top, or the box top for a fixed cord. */
  const meet = (s: Span, p: Port) => (s.cable.conductors.length ? b.cab : p.jack === "cord" ? devTop : plugTop);
  const columns = [...ports.values()].flatMap((p) => [p.xIn, p.xOut]);
  const side = (x: number, s: string): -1 | 1 => (columns.some((o) => o < x - 1e-6 && x - o < textWidth(s, TEXT.body) + pt(14)) ? 1 : -1);
  const tick = (x: number, y: number, s: Span) => {
    const code = s.cable.tickText ?? s.cable.code;
    if (code) pen.prims.push(...cableTick(x, y, code, side(x, code)));
  };
  const labelPrims: Prim[] = [];
  let endRight = 0;
  for (const s of spans) {
    const w = s.cable.conductors.length || s.cable.plugTo || s.cable.code ? WEIGHT.cable : WEIGHT.box;
    if (s.kind === "home" || s.kind === "open") {
      const x = topX(s);
      const p = s.kind === "home" ? port(s, s.to!.part) : port(s, s.from!.part);
      words(s).forEach((t, k) => pen.prims.push({ t: "text", x: x + SE.homeTextDx + k * SE.homeLine, y: b.cableTop - SE.homeTextGap, s: t, size: TEXT.body, rot: -90, tag: "home" }));
      if (s.cable.label) labelPrims.push(...labelBox(x, b.labelTop, s.cable.label, labelH).prims);
      const outlet = s.kind === "home" && lines[s.line]!.outlet;
      hopSeg(pen, s.id, x, b.cableTop, x, outlet ? outletTop : meet(s, p), w);
      if (outlet) {
        outletAndPatch(pen, s.id, x, outletTop, plugTop);
        pen.prims.push(...cableTick(x, devTop - pt(42.75), "CAT6 Patch Cord", side(x, "CAT6 Patch Cord")));
      }
      tick(x, b.tickY, s);
      continue;
    }
    const a = port(s, s.from!.part);
    const y0 = meet(s, a);
    const L = level.get(s)!;
    if (s.kind === "end") {
      const xEnd = Math.max(a.xOut + pt(24), slot(s.from!.part).box.x + slot(s.from!.part).box.w + pt(26));
      hopSeg(pen, s.id, a.xOut, y0, a.xOut, L, w);
      hopSeg(pen, s.id, a.xOut, L, xEnd, L, w);
      pen.prims.push({ t: "line", x1: xEnd + pt(1.12), y1: L - pt(2.25), x2: xEnd - pt(1.13), y2: L + pt(2.25), w: WEIGHT.box });
      const end = lines[s.line]!.end!;
      pen.prims.push({ t: "text", x: xEnd + pt(3.5), y: L + pt(1.8), s: end, size: TEXT.body, tag: "lineEnd" });
      endRight = Math.max(endRight, xEnd + pt(3.5) + textWidth(end, TEXT.body));
      tick(a.xOut, b.tickY, s);
      continue;
    }
    const c = port(s, s.to!.part);
    const y1 = meet(s, c);
    hopSeg(pen, s.id, a.xOut, y0, a.xOut, L, w);
    hopSeg(pen, s.id, a.xOut, L, c.xIn, L, w);
    hopSeg(pen, s.id, c.xIn, L, c.xIn, y1, w);
    if (labeled(s)) labelPrims.push(...labelBox(c.xIn, b.labelTop, s.cable.label!, labelH).prims);
    tick(c.xIn, inside(s) ? (L + y1) / 2 : b.tickY, s);
  }
  drawEnds(spec, plan, spans, ports, b, pen, plugTop);
  return finish(spec, plan, spans, ports, b, pen, labelPrims, labelTop + labelH, labelXs, endRight, group);
}

/** Plugs on the cords, then each cable's conductors onto the terminals (cables in first, so the cables out hop them), then jumpers. */
function drawEnds(spec: TypicalSpec, plan: ReturnType<typeof planAvWiring>, spans: Span[], ports: Map<string, Port>, b: Bands, pen: Pen, plugTop: number) {
  const landed = new Set<string>();
  const ends = [
    ...spans.filter((s) => s.to).map((s) => ({ s, st: s.to!, x: ports.get(portKey(s, s.to!.part))!.xIn })),
    ...spans.filter((s) => s.from).map((s) => ({ s, st: s.from!, x: ports.get(portKey(s, s.from!.part))!.xOut })),
  ];
  for (const { s, st, x } of ends) {
    const p = ports.get(portKey(s, st.part))!;
    if (!s.cable.conductors.length) {
      if (p.jack && p.jack !== "cord") pen.prims.push(...cordPlug(p.jack, x, plugTop + PLUG.h / 2, true));
      continue;
    }
    const part = partById(spec, st.part);
    const pins = s.cable.conductors.map((_, i) => (st.lands[i] ? pinOf(plan, st.part, st.lands[i]!) : undefined));
    const leads = s.cable.conductors.map((_, i) => {
      const t = part.terminals.find((k) => k.name === st.lands[i]);
      return !!t?.lead && !t.jack;
    });
    drawFan(pen, { cable: s.cable, net: s.id, x, cab: b.cab, fanEnd: b.fanEnd, devTop: b.devTop, pins, leads }, landed, (i) => `${st.part}.${st.lands[i]}`);
  }
  // A jumper between two screws of one device: up from one, across, down to the other.
  (spec.jumpers ?? []).forEach((j, k) => {
    const ax = pinOf(plan, j.a.part, j.a.terminal)!;
    const bx = pinOf(plan, j.b.part, j.b.terminal)!;
    const y = b.devTop - pt(2.5);
    hopSeg(pen, `J${k}`, ax, b.devTop, ax, y);
    hopSeg(pen, `J${k}`, ax, y, bx, y);
    hopSeg(pen, `J${k}`, bx, y, bx, b.devTop);
    if (j.color) pen.prims.push({ t: "text", x: (ax + bx) / 2, y: y - pt(1.5), s: j.color, size: TEXT.body, anchor: "middle", tag: "jumper" });
  });
}

/** Device boxes, the dashed box around each (or around a rack of them), the legend and the label boxes on top. */
function finish(spec: TypicalSpec, plan: ReturnType<typeof planAvWiring>, spans: Span[], ports: Map<string, Port>, b: Bands, pen: Pen, labels: Prim[], labelBottom: number, labelXs: number[], endRight: number, group: Map<string, string | null>): WiringOut {
  const lines = spec.avLines ?? [];
  const patched = (s: Span) => s.kind === "home" && !!lines[s.line]!.outlet;
  const wired = (id: string) => spans.some((s) => (s.to?.part === id && !patched(s)) || s.from?.part === id) || (spec.jumpers ?? []).some((j) => j.a.part === id || j.b.part === id);
  const boxes: { id: string; box: Box; inBox: boolean; group: string | null }[] = plan.devices.map((d) => ({ id: d.part.id, box: { ...d.box, y: b.devTop, h: avBoxHeight(d) }, inBox: wired(d.part.id), group: group.get(d.part.id) ?? null }));
  const encBottom = new Map<string, number>();
  for (const g of new Set(boxes.map((x) => x.group).filter((x): x is string => !!x))) {
    const members = boxes.filter((x) => x.group === g);
    const xs: number[] = [];
    for (const m of members) {
      if (m.inBox) xs.push(m.box.x, m.box.x + m.box.w);
      for (const s of spans) for (const st of [s.from, s.to]) if (st?.part === m.id) xs.push(ports.get(portKey(s, m.id))!.xIn, ports.get(portKey(s, m.id))!.xOut);
      for (const s of spans.filter((q) => patched(q) && q.to!.part === m.id)) { const x = ports.get(portKey(s, m.id))!.xIn; xs.push(x - OUTLET.w / 2, x + OUTLET.w / 2); }
    }
    const inBox = members.some((m) => m.inBox);
    const bottom = inBox ? b.devTop + Math.max(...members.map((m) => m.box.h)) + pt(5) : b.outletTop + OUTLET.h + pt(31.5);
    const x0 = Math.min(...xs) - SE.jbPad;
    const w = Math.max(Math.max(...xs) + SE.jbPad - x0, pt(90));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const box = { x: Math.min(x0, cx - w / 2), y: b.encTop, w, h: bottom - b.encTop };
    pen.prims.push(...enclosure(box, partById(spec, g.split("@")[0]!).label));
    encBottom.set(g, bottom);
  }
  let bottom = b.devTop;
  for (const d of plan.devices) {
    const g = group.get(d.part.id);
    const own = boxes.find((x) => x.id === d.part.id)!;
    const nameTop = g && own.inBox ? encBottom.get(g)! : undefined;
    const prims = drawAvDevice(d, b.devTop, nameTop);
    pen.prims.push(...prims);
    for (const p of prims) if (p.t === "text" && p.tag === "deviceName") bottom = Math.max(bottom, p.y + pt(2));
  }
  if (spec.labelLegend && labelXs.length) {
    const first = Math.min(...labelXs);
    const n = spec.labelLegend.length;
    spec.labelLegend.forEach((s, i) =>
      pen.prims.push({ t: "text", x: first - SE.labelW / 2 - pt(3.72) - (n - 1 - i) * SE.legendLine, y: labelBottom, s, size: TEXT.body, rot: -90, italic: true, font: "arial", tag: "legend" }),
    );
  }
  pen.prims.push(...labels);
  const right = Math.max(endRight, ...boxes.map((x) => x.box.x + x.box.w)) + pt(8);
  return { prims: pen.prims, width: right, height: bottom, segments: pen.segments, deviceBoxes: boxes.map(({ id, box }) => ({ id, box })), junctionBox: null, resistors: [] };
}
