import { TEXT, pt } from "./geometry.ts";
import { SE } from "./se011.ts";
import { cableTick, dot } from "./symbols.ts";
import { tickSide, type WiringPlan } from "./wiring-layout.ts";
import { weightOf, type Bands, type Pen } from "./wiring.ts";
import { drawAssembly } from "./wiring-assembly.ts";
import type { BoxSplice, CableSpec, TypicalSpec } from "./types.ts";

/**
 * Splices inside the junction box, drawn as SE-011 SEC-L03 B4 draws them:
 * a home run breaks out just under its tag, its conductors run down past a
 * splice row where each joint is a dot and a straight link across, then
 * regroup at the foot of the box; a cable that starts in the box (B4's D1
 * and E1) starts at its splices. Every joint is in the box, where it can be
 * tested. Measured on SE-011 page 83 (points under the junction box top).
 */

/** Home runs break out 13.36 pt under the box top (fan 4.5 pt). */
const BREAKOUT = 13.36;
/** Conductors regroup 166.4 pt under the box top, over 4.5 pt; their colour words sit 13 pt above that. */
const CONVERGE = pt(166.4);
const CONVERGE_WORDS = pt(13);
/** A slanted jog leaves its dot half a pitch across. */
const JOG_DX = pt(3.38);

/** Cables drawn by the splice layout: every cable a splice names, and every cable that starts in the box. */
export function splicedCables(spec: TypicalSpec): Set<string> {
  const ids = new Set<string>();
  for (const s of spec.boxSplices ?? []) for (const e of s.ends) ids.add(e.cable);
  for (const c of spec.cables) if (c.inBox) ids.add(c.id);
  return ids;
}

/** Conductors broken out in the box, left to right, by colour. */
const shownOf = (c: CableSpec) => c.boxConductors ?? c.conductors.map((k) => k.color);

/** Paper x of a conductor broken out in the box. */
function conductorX(plan: WiringPlan, c: CableSpec, color: string): number {
  const shown = shownOf(c);
  const i = shown.indexOf(color);
  if (i < 0) throw new Error(`Cable ${c.id}: ${color} is not broken out in the junction box`);
  const ends = (c.boxCenter ?? [shown[0]!, shown[shown.length - 1]!]).map((k) => shown.indexOf(k));
  return plan.columns.get(c.id)! + (i - (Math.min(...ends) + Math.max(...ends)) / 2) * SE.pitch;
}

const netOf = (c: CableSpec, color: string) => `${c.id}#${c.conductors.findIndex((k) => k.color === color)}`;

type ColorText = (pen: Pen, x: number, yMid: number, s: string) => void;

/**
 * One spliced cable inside the box, then on down. A home run breaks out and
 * may pass a resistor assembly (Galaxy B3's L2); a conductor may stop at a
 * splice, or stop and resume below it. The conductors regroup at `converge`;
 * the cable then runs to the device fan, or (through a hinge) to its tag and
 * breakout and on through the strip, returning the x its device fan starts from.
 */
export function drawSpliced(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen, c: CableSpec, colorText: ColorText, stripRun?: (brk: number) => number): number {
  const x = plan.columns.get(c.id)!;
  const brk = b.jbTop + pt(spec.layout?.breakout ?? BREAKOUT);
  const conv = b.jbTop + (spec.layout?.converge !== undefined ? pt(spec.layout.converge) : CONVERGE);
  const words = spec.layout?.convergeWords !== undefined ? pt(spec.layout.convergeWords) : CONVERGE_WORDS;
  const splices = spec.boxSplices ?? [];
  const asm = c.assembly && c.assembly.tag === undefined ? c.assembly : undefined;
  const shown = shownOf(c);
  const mineOf = (color: string) => splices.flatMap((s) => s.ends.filter((e) => e.cable === c.id && e.color === color).map((e) => ({ s, e })));
  // A spare is a conductor meant to land nowhere that no splice names: it breaks out and stops short.
  const isSpare = (color: string) => !!c.conductors.find((k) => k.color === color)?.spare && !mineOf(color).length;
  const asmColors = shown.filter((color) => !isSpare(color)).slice(0, 2);
  const outs = asm ? drawAssembly(b, pen, asm, conductorX(plan, c, asmColors[0]!), conductorX(plan, c, asmColors[1]!), [netOf(c, asmColors[0]!), netOf(c, asmColors[1]!)], colorText) : [];
  if (!c.inBox) pen.seg(c.id, x, b.cableTop, x, brk, weightOf(c));
  const spareXs: number[] = [];
  // A cable that starts in the box cuts its spares at its regroup: they rise from it as high as its first splice row.
  const inBoxTop = c.inBox ? Math.min(conv - SE.fan, ...splices.filter((s) => s.ends.some((e) => e.cable === c.id)).map((s) => rowY(b, s))) : 0;
  shown.forEach((color) => {
    const net = netOf(c, color);
    const xi = conductorX(plan, c, color);
    const mine = mineOf(color);
    if (isSpare(color) && c.inBox) {
      // Galaxy B3's lower L2: the exit device's REX takes no power, so Red/Black stop short in the box.
      pen.path(net, [[x, conv + SE.fan], [xi, conv], [xi, inBoxTop]]);
      colorText(pen, xi, conv - words, color);
      spareXs.push(xi);
      return;
    }
    if (isSpare(color) && !c.inBox) {
      // Cut in the box: SE-011 A1's spares, Galaxy pages 124 and 132.
      pen.path(net, [[x, brk], [xi, brk + SE.fan], [xi, brk + SE.spare]]);
      colorText(pen, xi, brk + SE.colorBelow, color);
      spareXs.push(xi);
      return;
    }
    let top = brk + SE.fan;
    if (c.inBox) {
      const first = mine[0];
      if (!first) throw new Error(`Cable ${c.id}: ${color} starts in the box but no splice names it`);
      top = rowY(b, first.s) + (first.s.jog && first.s.ends[0] !== first.e ? pt(first.s.jog) : 0);
    } else {
      pen.seg(net, x, brk, xi, brk + SE.fan);
      colorText(pen, xi, brk + SE.colorBelow, color);
    }
    if (asm) {
      // Into the assembly's Blue leads, and on from its Black ones.
      pen.seg(net, xi, top, xi, b.jbTop + pt(asm.dots));
      top = outs[asmColors.indexOf(color)]!;
    }
    const stop = mine.find((q) => q.e.part === "stop");
    const resume = mine.find((q) => q.e.part === "resume");
    if (stop && !resume) {
      // The conductor ends at its splice (EDC D5: the REX pair stops on the button's NO pole).
      pen.seg(net, xi, top, xi, rowY(b, stop.s));
      return;
    }
    if (stop && resume) {
      pen.seg(net, xi, top, xi, rowY(b, stop.s));
      pen.seg(`${net}~low`, xi, rowY(b, resume.s), xi, conv);
    } else pen.seg(net, xi, top, xi, conv);
    pen.seg(net, xi, conv, x, conv + SE.fan);
    colorText(pen, xi, conv - words, color);
  });
  if (c.inBox) spareWord(pen, c, spareXs, inBoxTop - pt(9));
  else spareWord(pen, c, spareXs, brk + SE.spare);
  // A cable that lands nowhere below the box stops there.
  if (!c.conductors.some((k) => k.to.length)) return x;
  const side = tickSide(plan.columns, c.id, c.tickSide);
  if (c.via?.length && stripRun) {
    // Galaxy B3: tag 14.7 pt under the regroup, break out 6.65 pt lower, then through the hinge.
    pen.seg(c.id, x, conv + SE.fan, x, conv + pt(21.35), weightOf(c));
    pen.prims.push(...cableTick(x, conv + pt(14.7), c.code, c.boxTickSide ? (c.boxTickSide === "right" ? 1 : -1) : side));
    return stripRun(conv + pt(21.35));
  }
  pen.seg(c.id, x, conv + SE.fan, x, b.fanTop, weightOf(c));
  pen.prims.push(...cableTick(x, b.fanTop - SE.stub, c.code, side));
  return x;
}

const rowY = (b: Bands, s: BoxSplice) => b.jbTop + pt(s.y);

/** Galaxy's word under a cable's cut spares (pages 124 and 132), centred on them, when the cable asks for it. */
export function spareWord(pen: Pen, c: CableSpec, xs: number[], end: number) {
  if (!c.spareLabel || !xs.length) return;
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  pen.prims.push({ t: "text", x, y: end + pt(6), s: c.spareLabel, size: TEXT.body, anchor: "middle", tag: "spare" });
}

/** The splice rows: a dot on each joined conductor and a straight link between them. */
export function drawBoxSplices(spec: TypicalSpec, plan: WiringPlan, b: Bands, pen: Pen) {
  (spec.boxSplices ?? []).forEach((s, k) => {
    const pts = s.ends.map((e) => {
      const c = spec.cables.find((q) => q.id === e.cable);
      if (!c) throw new Error(`Typical ${spec.code}: splice names no cable "${e.cable}"`);
      return { e, x: conductorX(plan, c, e.color) };
    });
    const y = rowY(b, s);
    const net = `splice#${k}`;
    const [a, ...rest] = pts;
    if (!a) return;
    if (s.jog) {
      // SE-011 B4: the first end's dot, a short slant down, then across to the next conductor's top.
      const side = rest.length && rest[0]!.x > a.x ? 1 : -1;
      const yj = y + pt(s.jog);
      pen.seg(net, a.x, y, a.x + side * JOG_DX, yj);
      for (const r of rest) pen.seg(net, a.x + side * JOG_DX, yj, r.x, yj);
    } else {
      const xs = pts.map((p) => p.x);
      pen.seg(net, Math.min(...xs), y, Math.max(...xs), y);
    }
    for (const p of pts) if (p.e.dot !== false) pen.prims.push(dot(p.x, s.jog && p !== a ? y + pt(s.jog) : y));
  });
}

