import { TEXT, WEIGHT, digitBaseline, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { BUBBLE_R, px, py, type DoorView } from "./door-view.ts";
import { formatHeight, keyNumbers } from "./parts.ts";
import { placeSymbol } from "./symbols/index.ts";
import type { TypicalSpec } from "./types.ts";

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
export function heightDimension(v: DoorView, x: number, y: number, aff: number): Prim[] {
  const mid = px(v, v.totalIn / 2);
  const side = x < mid ? -1 : 1;
  const dx = x + side * pt(15.75);
  const ext = dx + side * pt(5);
  const out: Prim[] = [
    { t: "line", x1: ext, y1: y, x2: x + side * (BUBBLE_R + pt(2.5)), y2: y, w: WEIGHT.thin },
    { t: "line", x1: ext, y1: v.floorY, x2: dx - side * pt(13.25), y2: v.floorY, w: WEIGHT.thin },
    { t: "line", x1: dx, y1: y + pt(4.65), x2: dx, y2: v.floorY - pt(4.65), w: WEIGHT.thin },
    ...arrowHead(dx, v.floorY - 0.1, dx, y),
    ...arrowHead(dx, y + 0.1, dx, v.floorY),
  ];
  out.push({ t: "text", x: dx, y: (y + v.floorY) / 2 + pt(2.21), s: formatHeight(aff), size: TEXT.body, anchor: "middle", halo: true, tag: "dimension" });
  return out;
}

/**
 * `3/4" Conduit` with a leader to each conduit, ending in Schneider's small
 * open circle. One conduit (entry side): stub 6.75 pt under the ceiling,
 * tap 13.5 pt under it. Several (exit side): stub 6.75 pt over the ceiling at
 * the view's right edge, taps 9 pt under it.
 */
export function conduitCallout(v: DoorView, taps: [number, number][]): Prim[] {
  const label = v.ctx.conduit;
  if (!label || taps.length === 0) return [];
  const ceil = py(v, v.ctx.ceilingIn);
  const one = taps.length === 1;
  const sy = one ? ceil + pt(6.75) : ceil - pt(6.75);
  const tapY = one ? ceil + pt(13.5) : ceil + pt(9);
  const s0 = one ? taps[0]![0] + pt(15.75) : px(v, v.totalIn);
  const out: Prim[] = [
    { t: "line", x1: s0 + pt(4.5), y1: sy, x2: s0, y2: sy, w: WEIGHT.thin },
    { t: "text", x: s0 + pt(6.52), y: sy + pt(1.25), s: label, size: TEXT.body, font: "arial", tag: "conduitCallout" },
  ];
  for (const [x] of taps) {
    out.push({ t: "line", x1: s0, y1: sy, x2: x, y2: tapY, w: WEIGHT.thin });
    out.push(...placeSymbol("conduitTap", x, tapY, { tag: "conduitTap" }));
  }
  return out;
}

/** The home run out of the junction box: up 4.5 pt, across to the view edge, slash, destination. */
export function homeRun(spec: TypicalSpec, jbX: number, jbTop: number, xEnd: number): Prim[] {
  const homes = spec.cables.map((c) => c.home).filter((h): h is string => !!h);
  if (!homes.length) return [];
  const count = new Map<string, number>();
  for (const h of homes) count.set(h, (count.get(h) ?? 0) + 1);
  const home = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const top = jbTop - pt(4.5);
  return [
    { t: "poly", pts: [[jbX, jbTop], [jbX, top], [xEnd, top]], w: WEIGHT.box, tag: "conduit" },
    { t: "line", x1: xEnd + pt(1.12), y1: top - pt(2.25), x2: xEnd - pt(1.13), y2: top + pt(2.25), w: WEIGHT.box },
    { t: "text", x: xEnd + pt(2.27), y: top + pt(2.27), s: home, size: TEXT.body },
  ];
}

/**
 * "Entry (Unsecured Side)" under the view, first baseline 6.53 pt under the
 * floor (SE-011). Isaiah's change: one line each, never "side)" on its own
 * line as SE-011 wraps it; the caption only wraps if it is wider than the view.
 */
export function viewCaption(v: DoorView): Prim[] {
  const text = v.face === "entry" ? "Entry (Unsecured Side)" : "Exit (Secured Side)";
  const cx = px(v, v.totalIn / 2);
  const lines = wrap(text, TEXT.body, v.totalIn * v.scale);
  return lines.map((s, i) => ({ t: "text", x: cx, y: v.floorY + pt(6.53) + i * LINE, s, size: TEXT.body, anchor: "middle", tag: "caption" }) as Prim);
}

/**
 * The keyed list: Schneider's circled number, words 6.77 pt right of its
 * centre, wrapped at 78 pt; rows 7.875 pt apart plus 5.625 pt per extra line.
 * (x, y) is the first circle's centre.
 */
export function keyList(spec: TypicalSpec, x: number, y: number, width = pt(78), row = pt(7.875)): { prims: Prim[]; height: number } {
  const keys = keyNumbers(spec);
  const out: Prim[] = [];
  let cy = y;
  for (const p of spec.parts) {
    const n = keys.get(p.id);
    if (!n) continue;
    const words = [p.keyText ?? p.label, p.byOthers ? "(by others)" : ""].filter(Boolean).join(" ");
    const lines = wrap(words, TEXT.body, width);
    out.push(...placeSymbol("keyBubble", x, cy, { tag: "keyList" }));
    out.push({ t: "text", x, y: cy + digitBaseline(TEXT.body), s: String(n), size: TEXT.body, anchor: "middle", tag: "keyDigit" });
    lines.forEach((s, i) => out.push({ t: "text", x: x + pt(6.77), y: cy + digitBaseline(TEXT.body) + i * LINE, s, size: TEXT.body }));
    cy += row + (lines.length - 1) * pt(5.625);
  }
  return { prims: out, height: cy - y };
}

/** Paragraphs under a bold heading: SE-011 sets the heading in bold, the words in Arial, 12 pt apart. */
export function notesBlock(heading: string, paragraphs: string[], x: number, y: number, width: number): { prims: Prim[]; height: number; lastBaseline: number } {
  const out: Prim[] = [{ t: "text", x, y, s: heading, size: TEXT.body, bold: true, tag: "notesHeading" }];
  let cy = y + pt(12);
  let last = y;
  for (const para of paragraphs) {
    for (const s of wrap(para, TEXT.body, width, { font: "arial" })) {
      out.push({ t: "text", x, y: cy, s, size: TEXT.body, font: "arial" });
      last = cy;
      cy += LINE;
    }
    cy += LINE;
  }
  return { prims: out, height: cy - y, lastBaseline: last };
}

/** Width of the longest line, for layout checks. */
export const longest = (lines: string[]) => Math.max(0, ...lines.map((s) => textWidth(s, TEXT.body)));
