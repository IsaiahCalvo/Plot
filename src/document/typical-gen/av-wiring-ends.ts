import { TEXT, WEIGHT, pt, textWidth, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG } from "./symbols.ts";
import type { Pen, WiringOut } from "./wiring.ts";
import { partById } from "./parts.ts";
import { pinOf, type AvPlan } from "./av-wiring-layout.ts";
import { avBoxHeight, drawAvDevice } from "./av-wiring-devices.ts";
import { OUTLET, cordPlug, drawFan, enclosure, fanSeg } from "./av-wiring-draw.ts";
import { portKey, type Port, type Span } from "./av-wiring-spans.ts";
import { routeInBox, type BoxEnd } from "./av-wiring-route.ts";
import type { TypicalSpec } from "./types.ts";

/** Vertical bands of an AV wiring diagram (paper inches from its top). */
export interface Bands {
  cableTop: number;
  labelTop: number;
  encTop: number;
  /** Code tags in the top of a box, and under a Junction Box. */
  tickY: number;
  lowTick: number;
  jbBottom: number;
  /** Where a cable opens into conductors, and where the fan meets the pin columns. */
  cab: number;
  fanEnd: number;
  devTop: number;
  outletTop: number;
  /** A device with flying leads: its cables open, and splice to the leads, inside the Junction Box. */
  leadCab: number;
  leadFanEnd: number;
}

/** Plugs on the cords, each cable's conductors onto the terminals, then jumpers. */
export function drawEnds(spec: TypicalSpec, plan: AvPlan, spans: Span[], ports: Map<string, Port>, b: Bands, pen: Pen, plugTop: number, opens: (id: string) => boolean, leadDevice: (id: string) => boolean): void {
  const landed = new Set<string>();
  const ends = [
    ...spans.filter((s) => s.to).map((s) => ({ s, st: s.to!, x: ports.get(portKey(s, s.to!.part))!.xIn })),
    ...spans.filter((s) => s.from).map((s) => ({ s, st: s.from!, x: ports.get(portKey(s, s.from!.part))!.xOut })),
  ];
  const boxed = new Map<string, BoxEnd[]>();
  for (const { s, st, x } of ends) {
    const p = ports.get(portKey(s, st.part))!;
    if (p.jack || !s.cable.conductors.length) {
      if (p.jack && p.jack !== "cord") pen.prims.push(...cordPlug(p.jack, x, plugTop + PLUG.h / 2, true));
      // A cord with no conductors of its own that lands on a screw (X7's 12 VDC barrel cord on the fuse block's V4+):
      // carry it on down to that terminal, so it never stops short in the air (audit 2, 2026-10-02).
      const pin = !p.jack && st.lands[0] ? pinOf(plan, st.part, st.lands[0]) : undefined;
      if (pin !== undefined) {
        const lead = leadDevice(st.part);
        const from = opens(st.part) ? b.leadCab : b.cab;
        const turn = lead ? b.leadFanEnd : b.fanEnd;
        const w = WEIGHT.cable;
        if (Math.abs(pin - x) < 1e-6) pen.seg(s.id, x, from, x, b.devTop, w);
        else pen.path(s.id, [[x, from], [x, turn], [pin, turn], [pin, b.devTop]], w);
      }
      continue;
    }
    const part = partById(spec, st.part);
    if (opens(st.part)) {
      const leads = s.cable.conductors.map((_, i) => !!part.terminals.find((k) => k.name === st.lands[i])?.lead);
      const pins = s.cable.conductors.map((_, i) => (st.lands[i] ? pinOf(plan, st.part, st.lands[i]!) : undefined));
      boxed.set(st.part, [...(boxed.get(st.part) ?? []), { cable: s.cable, net: s.id, x, pins, leads, key: (i) => `${st.part}.${st.lands[i]}` }]);
      continue;
    }
    const pins = s.cable.conductors.map((_, i) => (st.lands[i] ? pinOf(plan, st.part, st.lands[i]!) : undefined));
    const leads = s.cable.conductors.map((_, i) => {
      const t = part.terminals.find((k) => k.name === st.lands[i]);
      return !!t?.lead && !t.jack;
    });
    const lead = leadDevice(st.part);
    drawFan(pen, { cable: s.cable, net: s.id, x, cab: lead ? b.leadCab : b.cab, fanEnd: lead ? b.leadFanEnd : b.fanEnd, devTop: b.devTop, pins, leads, part: st.part, across: (t) => pinOf(plan, st.part, t) }, landed, (i) => `${st.part}.${st.lands[i]}`);
  }
  for (const [part, list] of boxed) {
    const lead = leadDevice(part);
    routeInBox(pen, list, { cab: b.leadCab, levelMax: lead ? b.leadFanEnd - pt(5) : b.jbBottom - pt(6), splice: b.leadFanEnd, devTop: b.devTop }, landed);
  }
  (spec.jumpers ?? []).forEach((j, k) => {
    const ax = pinOf(plan, j.a.part, j.a.terminal)!;
    const bx = pinOf(plan, j.b.part, j.b.terminal)!;
    // A wire jumper between two screws of one device: up from one, across, down to the other.
    const y = b.devTop - pt(4);
    fanSeg(pen, `J${k}`, ax, b.devTop, ax, y);
    // A wire crossing the jumper gets Edwards' hop (5530M Fig. 7), so the crossing never reads as a joint.
    const [lo, hi] = [Math.min(ax, bx), Math.max(ax, bx)];
    const crossed = [...new Set(pen.segments.filter((g) => g.net !== `J${k}` && g.x1 === g.x2 && g.x1 > lo + HOP_R && g.x1 < hi - HOP_R && Math.min(g.y1, g.y2) < y && Math.max(g.y1, g.y2) > y).map((g) => g.x1))].sort((m, n) => m - n);
    let x = lo;
    for (const cx of crossed) {
      fanSeg(pen, `J${k}`, x, y, cx - HOP_R, y);
      pen.prims.push(hop(cx, y, `fan:J${k}`));
      x = cx + HOP_R;
    }
    fanSeg(pen, `J${k}`, x, y, hi, y);
    fanSeg(pen, `J${k}`, bx, y, bx, b.devTop);
    if (j.color) pen.prims.push({ t: "text", x: (ax + bx) / 2, y: y - pt(1.5), s: j.color, size: TEXT.body, anchor: "middle", tag: "jumper" });
  });
}

const HOP_R = pt(2.4);

/** A semicircular hop over a vertical wire at (cx, y), bulging up. */
function hop(cx: number, y: number, tag: string): Prim {
  const r = HOP_R, k = r * 0.5523;
  return { t: "path", segs: [["M", cx - r, y], ["C", cx - r, y - k, cx - k, y - r, cx, y - r], ["C", cx + k, y - r, cx + r, y - k, cx + r, y]], w: WEIGHT.wire, tag };
}

/** Device boxes, the dashed box over each device (or round a rack of them), the legend and the label boxes on top. */
export function finish(spec: TypicalSpec, plan: AvPlan, spans: Span[], ports: Map<string, Port>, b: Bands, pen: Pen, labels: Prim[], labelBottom: number, labelXs: number[], group: Map<string, string | null>): WiringOut {
  const lines = spec.avLines ?? [];
  const patched = (s: Span) => s.kind === "home" && !!lines[s.line]!.outlet;
  const boxes: { id: string; box: Box; group: string | null }[] = plan.devices.map((d) => ({ id: d.part.id, box: { ...d.box, y: b.devTop, h: avBoxHeight(d) }, group: group.get(d.part.id) ?? null }));
  const encBottom = new Map<string, number>();
  let right = 0;
  for (const g of new Set(boxes.map((x) => x.group).filter((x): x is string => !!x))) {
    const members = boxes.filter((x) => x.group === g);
    const jb = g.includes("@");
    const xs: number[] = [];
    for (const m of members) {
      if (!jb) xs.push(m.box.x, m.box.x + m.box.w);
      for (const s of spans) for (const st of [s.from, s.to]) if (st?.part === m.id && !s.cable.inRack) xs.push(ports.get(portKey(s, m.id))!.xIn, ports.get(portKey(s, m.id))!.xOut);
      for (const s of spans.filter((q) => patched(q) && q.to!.part === m.id)) { const x = ports.get(portKey(s, m.id))!.xIn; xs.push(x - OUTLET.w / 2, x + OUTLET.w / 2); }
    }
    // A Junction Box ends above its device (SE-011 M3, N1); a rack holds its equipment.
    const bottom = jb ? b.jbBottom : b.devTop + Math.max(...members.map((m) => m.box.h)) + pt(5);
    // A Junction Box leaves room on its left for the code tags' words.
    const x0 = Math.min(...xs) - (jb ? pt(26) : SE.jbPad);
    const w = Math.max(Math.max(...xs) + SE.jbPad - x0, jb ? pt(60) : pt(90));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const box = { x: Math.min(x0, cx - w / 2), y: b.encTop, w, h: bottom - b.encTop };
    // The dashed box is what the sections show the cable ending in: a wall box ("Junction Box", N2), a ceiling speaker's back can, the siren's signal box.
    const holder = partById(spec, g.split("@")[0]!);
    pen.prims.push(...enclosure(box, jb && holder.art === "backBox" ? "Junction Box" : holder.label));
    encBottom.set(g, bottom);
    right = Math.max(right, box.x + box.w);
  }
  let bottom = b.devTop;
  for (const d of plan.devices) {
    const g = group.get(d.part.id);
    const nameTop = g && !g.includes("@") ? encBottom.get(g)! : undefined;
    const prims = drawAvDevice(d, b.devTop, nameTop);
    pen.prims.push(...prims);
    for (const p of prims) if (p.t === "text" && p.tag === "deviceName") bottom = Math.max(bottom, p.y + pt(2));
  }
  if (spec.labelLegend && labelXs.length) {
    const first = Math.min(...labelXs);
    const n = spec.labelLegend.length;
    // Words longer than a short label's box start lower, so they end under a cable running over the box.
    const tall = Math.max(...spec.labelLegend.map((w) => textWidth(w, TEXT.body, { font: "arial", italic: true })));
    const over = spans.some((q) => q.kind === "link" && !!q.cable.label) ? Math.max(0, tall + pt(1.5) - (labelBottom - b.labelTop + SE.labelGap)) : 0;
    spec.labelLegend.forEach((s, i) =>
      pen.prims.push({ t: "text", x: first - SE.labelW / 2 - pt(3.72) - (n - 1 - i) * SE.legendLine, y: labelBottom + over, s, size: TEXT.body, rot: -90, italic: true, font: "arial", tag: "legend" }),
    );
  }
  pen.prims.push(...labels);
  right = Math.max(right, ...boxes.map((x) => x.box.x + x.box.w)) + pt(8);
  return { prims: pen.prims, width: right, height: bottom, segments: pen.segments, deviceBoxes: boxes.map(({ id, box }) => ({ id, box })), junctionBox: null, resistors: pen.resistors };
}
