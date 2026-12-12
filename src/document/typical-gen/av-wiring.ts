import { TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, cableTick, labelBox, labelBoxHeight } from "./symbols.ts";
import { Pen, type WiringOut } from "./wiring.ts";
import { partById } from "./parts.ts";
import { planAvWiring, type AvSlot } from "./av-wiring-layout.ts";
import { OUTLET, outletAndPatch } from "./av-wiring-draw.ts";
import { drawEnds, finish, type Bands } from "./av-wiring-ends.ts";
import { portKey, portsOf, spansOf, type Port, type Span } from "./av-wiring-spans.ts";
import { JOINS, wrapAvRows, type AvPage, type RowOut } from "./av-wiring-rows.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * AV wiring diagram, Schneider's way (SE-011 SEC-M01 M3, SEC-O01 N1). Each
 * field device hangs below its dashed Junction Box: every cable goes into the
 * box through its top with its code tag, passes through it (or lands on a
 * Telecom Outlet in it, or splices to a device's flying leads in it) and
 * comes out of the bottom with its code tag again, then opens into
 * conductors on the device's terminals. Speaker lines loop in and out on each
 * speaker's own screws (Bogen's parallel drawing); such cables open in the
 * Junction Box, where the in and out conductors cross once on straight runs
 * (SE-011 SEC-M01 M3), and drop clean onto the screws. Head-end equipment sits
 * inside its dashed Equipment Rack. Open ends carry SE-011's words, label box
 * and code tag at the top.
 */

const HOME_WRAP = pt(40);
const LEVEL = pt(9);
export const FAN = pt(16);
export const RISER = pt(36);
const LEFT = pt(70);
/** Left edge of the first device box (av-wiring-rows.ts measures rows from it). */
export const AV_LEFT = LEFT;
const PATCH = pt(81);

/** Enclosure of a device: shared (one rack round several) or its own Junction Box. */
function groupOf(spec: TypicalSpec, d: AvSlot): string | null {
  const w = d.part.within;
  if (!w) return null;
  return partById(spec, w).role === "enclosure" ? w : `${w}@${d.part.id}`;
}

export function avWiringDiagram(spec: TypicalSpec, maxRowW = Infinity, cutCost?: number, page?: AvPage): WiringOut {
  // Wider than `maxRowW` (paper inches): two or more rows, cables between them run round the side (av-wiring-rows.ts).
  // A split detail whose wiring all prints on its second Page: the first Page says where it is.
  if (page?.part === 1 && page.split === 0) {
    const s = `Wiring diagram on ${page.other || "M00"}`;
    const prims: Prim[] = [{ t: "text", x: 0, y: pt(8), s, size: TEXT.body, bold: true, tag: "continued" }];
    return { prims, width: textWidth(s, TEXT.body, { bold: true }), height: pt(10), segments: [], deviceBoxes: [], junctionBox: null, resistors: [] };
  }
  return wrapAvRows(spec, LEFT, avWiringRow, maxRowW, cutCost, page) ?? avWiringRow(spec);
}

/** One row of devices with everything over them. */
function avWiringRow(spec: TypicalSpec): RowOut {
  const plan = planAvWiring(spec, LEFT);
  const spans = spansOf(spec);
  const ports = portsOf(spec, plan, spans);
  const lines = spec.avLines ?? [];
  const pen = new Pen();
  const port = (s: Span, part: string): Port => ports.get(portKey(s, part))!;
  const group = new Map(plan.devices.map((d) => [d.part.id, groupOf(spec, d)]));
  const isJb = (id: string) => !!group.get(id)?.includes("@");
  const leadDevice = (id: string) => isJb(id) && partById(spec, id).terminals.some((t) => !!t.lead && !t.jack);
  // A device whose cables open in its Junction Box: flying leads spliced there, or a line looped in and out on its screws (the crossing then sits in the box, M3).
  const looped = (id: string) => [...ports].some(([k, p]) => k.endsWith(`:${id}`) && p.xIn !== p.xOut);
  const opens = (id: string) => isJb(id) && (leadDevice(id) || looped(id));
  const inside = (s: Span) => s.kind === "link" && !!group.get(s.from!.part) && group.get(s.from!.part) === group.get(s.to!.part) && !isJb(s.from!.part);
  // An end that goes on to a device in another row: no words or label box here, the run carries on round the side.
  const joinOf = (s: Span) => (s.kind === "home" ? JOINS.get(lines[s.line]!)?.home : s.kind === "open" ? JOINS.get(lines[s.line]!)?.open : undefined);
  // An end that runs to the other Page of a split detail rises out of the rack to its words, as a home run does.
  const pageEnd = (s: Span) => (s.kind === "home" ? !!JOINS.get(lines[s.line]!)?.homeWords : s.kind === "open" && !!JOINS.get(lines[s.line]!)?.openPage);
  const stub = (s: Span) => !joinOf(s) && !pageEnd(s) && !!s.cable.inRack && (s.kind === "home" || s.kind === "open");
  const tops = spans.filter((s) => (s.kind === "home" || s.kind === "open") && !stub(s));
  const openJoin = (s: Span) => s.kind === "open" && !!joinOf(s);
  const joins: { id: string; x: number; y: number }[] = [];
  const endOf = (s: Span) => (s.kind === "home" ? s.to! : s.from!);
  const topX = (s: Span) => (s.kind === "home" ? port(s, s.to!.part).xIn : port(s, s.from!.part).xOut);
  // A number keeps its unit on its line ("70 V", "24 VDC", "120 VAC").
  const homeWords = (s: Span) => (s.kind === "home" ? JOINS.get(lines[s.line]!)?.homeWords : undefined);
  const words = (s: Span) => (joinOf(s) ? [] : wrap((homeWords(s) ?? s.words ?? "").replace(/(\d) (V|VDC|VAC|W)\b/g, "$1_$2").replace(/Type (V\d+)/g, "Type_$1"), TEXT.body, HOME_WRAP).map((t) => t.replace(/_/g, " ")));
  const homeH = Math.max(0.3, ...tops.flatMap(words).map((w) => textWidth(w, TEXT.body) + 0.03));
  const labeled = (s: Span) => s.kind === "link" && !!s.cable.label && !inside(s);
  const labels = [...tops.filter((s) => !openJoin(s)), ...spans.filter(labeled)].map((s) => s.cable.label ?? "").filter(Boolean);
  const labelH = labels.length ? labelBoxHeight(labels) : 0;
  // Bands, top down: words, label boxes, links between boxes, the boxes.
  const cableTop = homeH + SE.homeTextGap;
  // Labelled links share the level over the labels unless two would overlap (k levels up).
  const spanOf = (s: Span): [number, number] => {
    const a = port(s, s.from!.part).xOut;
    const c = port(s, s.to!.part).xIn;
    return [Math.min(a, c), Math.max(a, c)];
  };
  const kOf = new Map<Span, number>();
  const used: [number, number, number][] = [];
  for (const s of spans.filter(labeled)) {
    const [lo, hi] = spanOf(s);
    let k = 0;
    while (used.some(([a, c, j]) => j === k && a < hi + pt(4) && lo < c + pt(4))) k++;
    used.push([lo, hi, k]);
    kOf.set(s, k);
  }
  // Stacked links that pass over a home run's words drop under them: the label boxes move down to make room (M6's panel links over its IP home run).
  const over = tops.some((t) => [...kOf].some(([s, k]) => k > 0 && spanOf(s)[0] < topX(t) && topX(t) < spanOf(s)[1]));
  const labelTop = cableTop + SE.labelGap + (over ? Math.max(0, ...kOf.values()) * LEVEL : 0);
  const outer = spans.filter((s) => s.kind === "link" && !inside(s) && !labeled(s));
  const inner = spans.filter(inside);
  const encTop = labelTop + labelH + pt(18) + outer.length * LEVEL + pt(6);
  const poe = lines.some((l) => l.outlet);
  // Links inside a rack run across above the patch panels, never along their tops.
  const outletTop = encTop + pt(24) + inner.length * LEVEL;
  const anyJb = plan.devices.some((d) => isJb(d.part.id));
  const leads = plan.devices.some((d) => opens(d.part.id));
  const jbBottom = Math.max(encTop + pt(40) + inner.length * LEVEL + (leads ? FAN + pt(14) : 0), poe ? outletTop + OUTLET.h + pt(31.5) : 0);
  // Cords that stay in the rack write their words inside it, above their own short run.
  const stubRoom = Math.max(0, ...spans.filter(stub).map((s) => textWidth(s.words ?? "", TEXT.body) + pt(16)));
  const cab = Math.max(anyJb ? jbBottom + pt(22) : encTop + pt(28) + inner.length * LEVEL, stubRoom ? encTop + pt(13) + stubRoom + pt(14) : 0);
  const devTop = Math.max(cab + FAN + RISER, poe ? outletTop + OUTLET.h + PATCH : 0);
  const b: Bands = { cableTop, labelTop, encTop, tickY: encTop + pt(13), lowTick: jbBottom + pt(11), jbBottom, cab, fanEnd: devTop - RISER, devTop, outletTop, leadCab: encTop + pt(24), leadFanEnd: jbBottom - pt(9) };
  const width = (s: Span) => Math.abs(port(s, s.from!.part).xOut - port(s, s.to!.part).xIn);
  const level = new Map<Span, number>();
  [...outer].sort((a, c) => width(a) - width(c)).forEach((s, k) => level.set(s, encTop - pt(8) - k * LEVEL));
  [...inner].sort((a, c) => width(a) - width(c)).forEach((s, k) => level.set(s, encTop + pt(24) + (inner.length - 1 - k) * LEVEL));
  for (const [s, k] of kOf) level.set(s, labelTop - pt(3) - k * LEVEL);
  const labelXs = [...tops.filter((s) => s.cable.label && !openJoin(s)).map(topX), ...spans.filter(labeled).map((s) => port(s, s.to!.part).xIn)];
  const plugTop = devTop - pt(4.5) - PLUG.h;
  /** Where a cable meets a device: the fan's start, the plug's top, or the box top for a fixed cord. */
  const meet = (s: Span, p: Port, part: string) => (p.jack ? (p.jack === "cord" ? devTop : plugTop) : opens(part) ? b.leadCab : b.cab);
  const columns = [...ports.values()].flatMap((p) => [p.xIn, p.xOut]);
  // A tag goes left of its line when the words fit there, else right when they fit there, else wherever has more room.
  const side = (x: number, s: string): -1 | 1 => {
    const need = textWidth(s, TEXT.body) + pt(14);
    const left = Math.min(Infinity, ...columns.filter((o) => o < x - 1e-6).map((o) => x - o));
    const right = Math.min(Infinity, ...columns.filter((o) => o > x + 1e-6).map((o) => o - x));
    if (left >= need) return -1;
    if (right >= need) return 1;
    return right > left ? 1 : -1;
  };
  const tick = (x: number, y: number, s: Span) => {
    const code = s.cable.tickText ?? s.cable.code;
    if (code) pen.prims.push(...cableTick(x, y, code, side(x, code)));
  };
  /** Code tags where a cable crosses a box: in the top of a Junction Box and again under it (not where it splices inside), or in a rack's top. */
  const tags = (x: number, s: Span, part: string, patched = false) => {
    tick(x, b.tickY, s);
    if (isJb(part) && !patched && !opens(part) && s.cable.conductors.length) tick(x, b.lowTick, s);
  };
  const labelPrims: Prim[] = [];
  for (const s of spans) {
    const w = s.cable.conductors.length || s.cable.plugTo || s.cable.code ? WEIGHT.cable : WEIGHT.box;
    if (stub(s)) {
      // A cord to the rack power strip: it rises a little inside the rack, its words above it.
      const x = topX(s);
      const p = port(s, endOf(s).part);
      const y0 = meet(s, p, endOf(s).part);
      const top = b.tickY + stubRoom;
      pen.seg(s.id, x, top, x, y0, w);
      pen.prims.push({ t: "text", x: x + SE.homeTextDx, y: top - pt(3), s: s.words ?? "", size: TEXT.body, rot: -90, tag: "home" });
      continue;
    }
    if (s.kind === "home" || s.kind === "open") {
      const x = topX(s);
      const st = endOf(s);
      const p = port(s, st.part);
      words(s).forEach((t, k) => pen.prims.push({ t: "text", x: x + SE.homeTextDx + k * SE.homeLine, y: b.cableTop - SE.homeTextGap, s: t, size: TEXT.body, rot: -90, tag: "home" }));
      if (s.cable.label && !openJoin(s)) labelPrims.push(...labelBox(x, b.labelTop, s.cable.label, labelH).prims);
      const id = joinOf(s);
      if (id) joins.push({ id, x, y: b.cableTop });
      const line = lines[s.line]!;
      const outlet = s.kind === "home" && !!line.outlet;
      pen.seg(s.id, x, b.cableTop, x, outlet ? outletTop : meet(s, p, st.part), w);
      if (outlet) {
        outletAndPatch(pen, s.id, x, outletTop, plugTop, line.outletLabel);
        pen.prims.push(...cableTick(x, devTop - pt(42.75), "CAT6 Patch Cord", side(x, "CAT6 Patch Cord")));
      }
      tags(x, s, st.part, outlet);
      continue;
    }
    const a = port(s, s.from!.part);
    const c = port(s, s.to!.part);
    const y0 = meet(s, a, s.from!.part);
    const y1 = meet(s, c, s.to!.part);
    const L = level.get(s)!;
    const pts: [number, number][] = [[a.xOut, y0], [a.xOut, L], [c.xIn, L], [c.xIn, y1]];
    if (inside(s)) {
      // A cord between two units in one rack runs inside the rack's dashed box; where it must cross another run it crosses plainly there (SE-011 M3's crossings inside its box).
      for (let i = 1; i < pts.length; i++) {
        const [[x1, ya], [x2, yb]] = [pts[i - 1]!, pts[i]!];
        pen.prims.push({ t: "line", x1, y1: ya, x2, y2: yb, w, tag: `fan:${s.id}` });
        pen.segments.push({ net: s.id, x1, y1: ya, x2, y2: yb });
      }
    } else pen.path(s.id, pts, w);
    if (labeled(s)) labelPrims.push(...labelBox(c.xIn, b.labelTop, s.cable.label!, labelH).prims);
    if (inside(s)) tick(c.xIn, (L + y1) / 2, s);
    else {
      tags(a.xOut, s, s.from!.part);
      tags(c.xIn, s, s.to!.part);
    }
  }
  drawEnds(spec, plan, spans, ports, b, pen, plugTop, opens, leadDevice);
  return { ...finish(spec, plan, spans, ports, b, pen, labelPrims, labelTop + labelH, labelXs, group), joins };
}
