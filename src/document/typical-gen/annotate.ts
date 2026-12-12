import { TEXT, WEIGHT, digitBaseline, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { BUBBLE_R, px, py, type DoorView } from "./door-view.ts";
import { formatHeight, keyNumbers } from "./parts.ts";
import { placeSymbol } from "./symbols/index.ts";
import type { DoorContext, TypicalSpec } from "./types.ts";
import { segmentsCross } from "./check.ts";

/** Notes on the elevations: dimensions, callouts, captions, the key list. Spacing from SE-011 SEC-L01. */

const LINE = pt(6);

/** A filled arrowhead pointing from (x0,y0) toward (x1,y1), tip at (x1,y1): Schneider's 3.38 x 5.07 pt head. */
export function arrowHead(x0: number, y0: number, x1: number, y1: number): Prim[] {
  const deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI - 90;
  return placeSymbol("dimArrowDown", x1, y1, { rotate: deg, tag: "arrow" });
}

/**
 * Floor-to-centre dimension, SE-011 style: extension lines from 5 pt past the
 * dimension line, the line 15.75 pt outboard of the part, arrowheads at both
 * ends, the height written across the line on a white knockout.
 */
export function heightDimension(v: DoorView, x: number, y: number, aff: number, dim?: { dx?: number; floor?: [number, number]; gap?: number }): Prim[] {
  const mid = px(v, v.totalIn / 2);
  const side = x < mid ? -1 : 1;
  const dx = x + side * pt(dim?.dx ?? 15.75);
  const [f0, f1] = dim?.floor ? [dx + pt(dim.floor[0]), dx + pt(dim.floor[1])] : [dx + side * pt(5), dx - side * pt(13.25)];
  const ext = dx + side * pt(5);
  const base = (y + v.floorY) / 2 + pt(2.21);
  // SE-011 breaks the dimension line around its words: 1.5 pt clear above the cap height and below the baseline.
  const gapTop = base - pt(5);
  const gapBottom = base + pt(1.5);
  const out: Prim[] = [
    { t: "line", x1: ext, y1: y, x2: x + side * (BUBBLE_R + pt(dim?.gap ?? 2.5)), y2: y, w: WEIGHT.thin },
    { t: "line", x1: f0, y1: v.floorY, x2: f1, y2: v.floorY, w: WEIGHT.thin },
    { t: "line", x1: dx, y1: y + pt(4.65), x2: dx, y2: Math.max(y + pt(4.65), gapTop), w: WEIGHT.thin },
    { t: "line", x1: dx, y1: Math.min(v.floorY - pt(4.65), gapBottom), x2: dx, y2: v.floorY - pt(4.65), w: WEIGHT.thin },
    ...arrowHead(dx, v.floorY - 0.1, dx, y),
    ...arrowHead(dx, y + 0.1, dx, v.floorY),
  ];
  out.push({ t: "text", x: dx, y: base, s: formatHeight(aff), size: TEXT.body, anchor: "middle", halo: true, tag: "dimension" });
  return out;
}

/**
 * `3/4" Conduit` with a leader to each conduit, ending in Schneider's small
 * open circle. One conduit (entry side): stub 6.75 pt under the ceiling,
 * tap 13.5 pt under it. Several (exit side): stub 6.75 pt over the ceiling at
 * the view's right edge, taps 9 pt under it.
 */
export function conduitCallout(v: DoorView, allTaps: [number, number][], routes: [number, number][][] = []): Prim[] {
  const label = v.ctx.conduitByFace?.[v.face] ?? v.ctx.conduit;
  if (!label || allTaps.length === 0) return [];
  const taps = clearTaps(v, allTaps, routes);
  const ceil = py(v, v.ctx.ceilingIn);
  // The words keep the fanned layout even when only one leader is left clear.
  const one = allTaps.length === 1;
  const o = v.ctx.callout?.one;
  const m = v.ctx.callout?.many;
  const tapY = ceil + pt(one ? o?.below ?? 13.5 : m?.below ?? 9);
  const sy = one ? tapY - pt(6.75) : ceil - pt(m?.above ?? 6.75);
  const left = one && o?.side === "left" ? -1 : 1;
  const s0 = one ? taps[0]![0] + left * pt(o?.dx ?? 15.75) : px(v, v.totalIn) + pt(m?.dx ?? 0);
  const stub = pt((!one && m?.stub) || 4.5);
  const words = pt((!one && m?.text) || 6.52);
  const out: Prim[] = [
    { t: "line", x1: s0 + left * stub, y1: sy, x2: s0, y2: sy, w: WEIGHT.thin },
    { t: "text", x: s0 + left * words, y: sy + pt(1.25), s: label, size: TEXT.body, font: v.ctx.calloutFont ?? "arial", anchor: left < 0 ? "end" : "start", tag: "conduitCallout" },
  ];
  for (const [x] of taps) {
    out.push({ t: "line", x1: s0, y1: sy, x2: x, y2: tapY, w: WEIGHT.thin, tag: "conduitLeader" });
    out.push(...placeSymbol("conduitTap", x, tapY, { tag: "conduitTap" }));
  }
  return out;
}

/**
 * The taps a fanned callout may point at: a leader that would cross another
 * conduit on its way is dropped (SE-011 G1 points one leader per side, clear
 * of every run). The tap nearest the words always keeps its leader.
 */
function clearTaps(v: DoorView, taps: [number, number][], routes: [number, number][][]): [number, number][] {
  if (taps.length < 2 || !routes.length) return taps;
  const ceil = py(v, v.ctx.ceilingIn);
  const m = v.ctx.callout?.many;
  const tapY = ceil + pt(m?.below ?? 9);
  const sy = ceil - pt(m?.above ?? 6.75);
  const s0 = px(v, v.totalIn) + pt(m?.dx ?? 0);
  const segsOf = (r: [number, number][]) => r.slice(1).map((q, i) => ({ net: "", x1: r[i]![0], y1: r[i]![1], x2: q[0], y2: q[1] }));
  // A tap sits on its own conduit's drop; only the other runs count.
  const own = (r: [number, number][], x: number) => segsOf(r).some((s) => Math.abs(s.x1 - x) < 1e-9 && Math.abs(s.x2 - x) < 1e-9);
  const clear = taps.filter(([x]) => !routes.some((r) => !own(r, x) && segsOf(r).some((s) => segmentsCross({ net: "", x1: s0, y1: sy, x2: x, y2: tapY }, s))));
  if (clear.length) return clear;
  const nearest = taps.reduce((a, b) => (Math.abs(b[0] - s0) < Math.abs(a[0] - s0) ? b : a));
  return [nearest];
}

/** The home run out of the junction box: up 4.5 pt, across to the view edge, slash, destination. */
export function homeRun(spec: TypicalSpec, jbX: number, jbTop: number, xEnd: number, fromSide = false): Prim[] {
  const homes = spec.cables.map((c) => c.home).filter((h): h is string => !!h);
  if (!homes.length) return [];
  const count = new Map<string, number>();
  for (const h of homes) count.set(h, (count.get(h) ?? 0) + 1);
  const home = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const ctx = spec.context.kind === "door" ? spec.context : undefined;
  const homeTap = ctx?.callout?.home;
  if (ctx?.homeRunLength !== undefined) xEnd = jbX + pt(ctx.homeRunLength);
  // SE-011 G1: straight out of the box's right side, a quarter of the way down (the conduit to the door leaves at mid height).
  const top = fromSide ? jbTop + pt(2.25) : jbTop - pt(4.5);
  const run: [number, number][] = fromSide ? [[jbX + pt(4.5), top], [xEnd, top]] : [[jbX, jbTop], [jbX, top], [xEnd, top]];
  const extra: Prim[] = [];
  if (homeTap) {
    // Galaxy: `1” Conduit` on the home run, a tap and a leader up to the right, from the tap's edge.
    const tx = jbX + pt(homeTap.at);
    const rise = pt(homeTap.rise ?? 9);
    const knee = pt(homeTap.knee ?? 3.88);
    const end = pt(homeTap.end ?? 10.63);
    const len = Math.hypot(knee, rise);
    const r = pt(1.26);
    extra.push(
      ...placeSymbol("conduitTap", tx, top, { tag: "conduitTap" }),
      { t: "poly", pts: [[tx + (r * knee) / len, top - (r * rise) / len], [tx + knee, top - rise], [tx + end, top - rise]], w: WEIGHT.thin },
      { t: "text", x: tx + end + pt(2.04), y: top - rise + pt(1.28), s: homeTap.text, size: TEXT.body, font: "calibri", tag: "conduitCallout" },
    );
  }
  return [
    ...extra,
    { t: "poly", pts: run, w: WEIGHT.box, tag: "conduit" },
    { t: "line", x1: xEnd + pt(1.12), y1: top - pt(2.25), x2: xEnd - pt(1.13), y2: top + pt(2.25), w: WEIGHT.box },
    { t: "text", x: xEnd + pt(2.27), y: top + pt(2.27), s: home, size: TEXT.body },
  ];
}

/**
 * A car lane: a barrier arm, or a vehicle gate. A driver has no door's unsecured and secured sides; the lane is
 * approached from outside the gate and left from inside it. The words follow the makers' own: LiftMaster's slide gate
 * manual (CSL24UL p.32) opens the gate "from inside" on the exit loop, and the MegaArm's exit loop raises the arm for a
 * car leaving (D5's notes). Fox Lane MS (blind test set 9 job 01 bug 4) printed a door's words under D5's barrier arm.
 */
export function isVehicleLane(ctx: Pick<DoorContext, "opening" | "vehicle">): boolean {
  return ctx.opening === "barrier" || ctx.vehicle === true;
}

/**
 * "Entry (Unsecured Side)" under the view, first baseline 6.53 pt under the
 * floor (SE-011). Isaiah's change: one line each, never "side)" on its own
 * line as SE-011 wraps it; the caption only wraps if it is wider than the view.
 */
export function viewCaption(v: DoorView): Prim[] {
  const text = isVehicleLane(v.ctx) ? (v.face === "entry" ? "Approach (Outside the Gate)" : "Exit (Inside the Gate)") : v.face === "entry" ? "Entry (Unsecured Side)" : "Exit (Secured Side)";
  const cx = px(v, v.totalIn / 2);
  const lines = wrap(text, TEXT.body, v.totalIn * v.scale);
  return lines.map((s, i) => ({ t: "text", x: cx, y: v.floorY + pt(v.ctx.captionDrop ?? 6.53) + i * LINE, s, size: TEXT.body, anchor: "middle", tag: "caption" }) as Prim);
}

/** A key circle grows past Schneider's 6.75 pt only when its number would touch it (two digits): clear by 0.8 pt at the corners. */
export function keyBubbleScale(n: number): number {
  const half = textWidth(String(n), TEXT.body) / 2;
  return Math.max(1, (Math.hypot(half, (0.36 * TEXT.body) / 72) + pt(0.8)) / BUBBLE_R);
}

/**
 * The words with "(by others)" after them, once: a part he named "Junction Box (by others)" and marked
 * By others printed "(by others) (by others)" in its key (St Leos L01 to L06, look pass 11).
 */
export function withByOthers(text: string, byOthers: boolean | undefined): string {
  return byOthers && !/\(by others\)\s*$/i.test(text) ? `${text} (by others)` : text;
}

/**
 * The keyed list: Schneider's circled number, words 6.77 pt right of its
 * centre, wrapped at 78 pt; rows 7.875 pt apart plus 5.625 pt per extra line.
 * (x, y) is the first circle's centre.
 */
export function keyList(spec: TypicalSpec, x: number, y: number, width = pt(78), row = pt(7.875), extra = pt(5.625)): { prims: Prim[]; height: number } {
  const keys = keyNumbers(spec);
  const out: Prim[] = [];
  let cy = y;
  const rows = [
    ...spec.parts.flatMap((p) => (keys.has(p.id) ? [{ n: keys.get(p.id)!, text: p.keyText ?? p.label, byOthers: p.byOthers }] : [])),
    ...(spec.keyExtras ?? []).map((e) => ({ n: e.key, text: e.text, byOthers: e.byOthers })),
  ];
  for (const { n, text, byOthers } of rows) {
    const words = withByOthers(text, byOthers);
    // A "\n" in the words is a break the drawing makes on purpose (Galaxy B3: "...REX Switch" / "(by others)").
    const lines = words.includes("\n") ? words.split("\n").flatMap((w) => wrap(w.trim(), TEXT.body, width)) : wrap(words, TEXT.body, width);
    out.push(...placeSymbol("keyBubble", x, cy, { tag: "keyList", scale: keyBubbleScale(n) }));
    out.push({ t: "text", x, y: cy + digitBaseline(TEXT.body), s: String(n), size: TEXT.body, anchor: "middle", tag: "keyDigit" });
    lines.forEach((s, i) => out.push({ t: "text", x: x + pt(6.77), y: cy + digitBaseline(TEXT.body) + i * LINE, s, size: TEXT.body }));
    cy += row + (lines.length - 1) * extra;
  }
  return { prims: out, height: cy - y };
}

/** Paragraphs under a bold heading: SE-011 sets the heading in bold, the words in Arial, 12 pt apart. */
export function notesBlock(heading: string, paragraphs: string[], x: number, y: number, width: number, headingFont?: "calibri" | "arial", bodyFont: "calibri" | "arial" = "arial", hyphenate = false): { prims: Prim[]; height: number; lastBaseline: number } {
  const out: Prim[] = [{ t: "text", x, y, s: heading, size: TEXT.body, bold: true, tag: "notesHeading", ...(headingFont ? { font: headingFont } : {}) }];
  let cy = y + pt(12);
  let last = y;
  for (const para of paragraphs) {
    for (const s of hyphenate ? wrapHyphen(para, width, bodyFont) : wrap(para, TEXT.body, width, { font: bodyFont })) {
      out.push({ t: "text", x, y: cy, s, size: TEXT.body, font: bodyFont });
      last = cy;
      cy += LINE;
    }
    cy += LINE;
  }
  return { prims: out, height: cy - y, lastBaseline: last };
}

/** Greedy wrap that may also break a word just after a hyphen ("Fail-" / "secure"), as Galaxy's notes do. */
function wrapHyphen(text: string, width: number, font: "calibri" | "arial"): string[] {
  const pieces: { s: string; glue: boolean }[] = [];
  for (const word of text.split(/\s+/)) {
    const parts = word.split(/(?<=-)(?=.)/);
    parts.forEach((s, i) => pieces.push({ s, glue: i > 0 }));
  }
  const lines: string[] = [];
  let cur = "";
  for (const { s, glue } of pieces) {
    const next = cur ? (glue ? cur + s : `${cur} ${s}`) : s;
    if (cur && textWidth(next, TEXT.body, { font }) > width) {
      lines.push(cur);
      cur = s;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Width of the longest line, for layout checks. */
export const longest = (lines: string[]) => Math.max(0, ...lines.map((s) => textWidth(s, TEXT.body)));
