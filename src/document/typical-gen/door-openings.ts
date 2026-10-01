import { WEIGHT, pt, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import { edges, openingOf, px, py, type DoorView } from "./door-view.ts";

/**
 * The openings other than a plain single door, drawn in the elevation the way
 * Schneider's sets draw them (SE-011 SEC-L02 pair, SEC-L03 cage door, SEC-L07
 * storefront glass; Galaxy SEC-L05 overhead doors, SEC-L08 automatic doors;
 * 550 Madison SEC-T02 turnstile lanes). Real inches in, paper out; 0.25 pt lines.
 */

/** Astragal width over the meeting stiles of a pair (a flat bar astragal is 1-1/2 in). */
export const ASTRAGAL_IN = 1.5;
/** Operator header over an automatic sliding door, above the frame head. */
export const HEADER_IN = 8;
/** Turnstile pedestal cabinet height (a waist-high speed lane cabinet). */
export const PEDESTAL_IN = 40;

type Pen = (x0: number, y0: number, x1: number, y1: number) => Prim;

export function drawOpening(v: DoorView, withLever: boolean, leverIn: number): Prim[] {
  const { ctx } = v;
  const top = ctx.heightIn;
  const mid = (v.openL + v.openR) / 2;
  const rect: Pen = (x0, y0, x1, y1) => ({ t: "poly", pts: [[px(v, x0), py(v, y0)], [px(v, x0), py(v, y1)], [px(v, x1), py(v, y1)], [px(v, x1), py(v, y0)]], w: WEIGHT.thin });
  const line: Pen = (x0, y0, x1, y1) => ({ t: "line", x1: px(v, x0), y1: py(v, y0), x2: px(v, x1), y2: py(v, y1), w: WEIGHT.thin });
  const out: Prim[] = [{ t: "line", x1: px(v, 0), y1: v.floorY, x2: px(v, v.totalIn), y2: v.floorY, w: WEIGHT.thin, tag: "floor" }];
  const kind = openingOf(v);
  if (kind === "turnstile") return [...out, ...pedestals(v, rect)];
  out.push(rect(v.frameL, 0, v.frameR, top + ctx.frameIn), rect(v.openL, 0, v.openR, top));
  const lever = (leaf: "active" | "inactive") => {
    const { latch, latchSign } = edges(v, leaf);
    return placeSymbol("lever", px(v, latch) - latchSign * pt(3.94), py(v, leverIn), { flipX: latchSign > 0 });
  };
  const leaves: [number, number][] = kind === "pair" || kind === "slider" ? [[v.openL, mid], [mid, v.openR]] : [[v.openL, v.openR]];
  if (kind === "pair") {
    // Meeting stiles under a flat astragal.
    out.push(line(mid - ASTRAGAL_IN / 2, 0, mid - ASTRAGAL_IN / 2, top), line(mid + ASTRAGAL_IN / 2, 0, mid + ASTRAGAL_IN / 2, top));
    if (withLever) out.push(...lever("active"), ...lever("inactive"));
  } else if (kind === "slider") {
    out.push(line(mid, 0, mid, top));
    // Operator header across the frame, over the head.
    out.push({ ...rect(v.frameL, top + ctx.frameIn, v.frameR, top + ctx.frameIn + HEADER_IN), tag: "operatorHeader" });
  } else if (kind === "gate") {
    out.push(...mesh(v, line));
    if (withLever) out.push(...lever("active"));
  } else if (kind === "overhead") {
    // Sixteen horizontal sections, as Galaxy SEC-L05 draws a roll-up door (4.5 pt on its 72 pt door).
    for (let k = 1; k < 16; k++) out.push(line(v.openL, (k * top) / 16, v.openR, (k * top) / 16));
  } else if (withLever) {
    out.push(...lever("active"));
  }
  if (ctx.glass || kind === "slider") for (const [a, b] of leaves) out.push(...lite(a, b, top, kind === "slider" ? 3 : 4.5, rect, line));
  return out;
}

/** An exit device's push bar: 1-1/2 in tall, 3 in off the hinge stile to 2 in off the latch edge. */
export function crashBar(v: DoorView, leaf: "active" | "inactive", affIn: number): Prim {
  const { hinge, latch, latchSign } = edges(v, leaf);
  const x0 = px(v, hinge + latchSign * 3);
  const x1 = px(v, latch - latchSign * 2);
  const y0 = py(v, affIn - 0.75);
  const y1 = py(v, affIn + 0.75);
  return { t: "poly", pts: [[x0, y0], [x0, y1], [x1, y1], [x1, y0]], closed: true, w: WEIGHT.thin, tag: "crashBar" };
}

/** A glass lite in a leaf: storefront stiles and rails, Schneider's two pairs of hatch strokes. */
function lite(x0: number, x1: number, top: number, stile: number, rect: Pen, line: Pen): Prim[] {
  const l = x0 + stile;
  const r = x1 - stile;
  const b = 10;
  const t = top - stile;
  const out = [rect(l, b, r, t)];
  const s = Math.min(6, (r - l) / 4);
  for (const k of [0, 1.5]) {
    out.push(line(r - s - k - 2, t - 2 - k, r - 2 - k, t - s - 2 - k));
    out.push(line(l + 2 + k, b + s + 2 + k, l + s + 2 + k, b + 2 + k));
  }
  return out;
}

/** Cage door mesh: sixteen rows high, square cells, inside a 1-1/2 in leaf frame (SE-011 SEC-L03 B4). */
function mesh(v: DoorView, line: Pen): Prim[] {
  const top = v.ctx.heightIn;
  const f = 1.5;
  const out: Prim[] = [line(v.openL + f, f, v.openR - f, f), line(v.openL + f, top - f, v.openR - f, top - f), line(v.openL + f, f, v.openL + f, top - f), line(v.openR - f, f, v.openR - f, top - f)];
  const step = (top - 2 * f) / 16;
  for (let x = v.openL + f + step; x < v.openR - f - step / 4; x += step) out.push(line(x, f, x, top - f));
  for (let k = 1; k < 16; k++) out.push(line(v.openL + f, f + k * step, v.openR - f, f + k * step));
  return out;
}

/** Two pedestal cabinets either side of the lane, glass barrier wings into it. */
function pedestals(v: DoorView, rect: Pen): Prim[] {
  const lane = v.openR - v.openL;
  const wing = lane * 0.42;
  return [
    { ...rect(v.frameL, 0, v.openL, PEDESTAL_IN), tag: "pedestal" },
    { ...rect(v.openR, 0, v.frameR, PEDESTAL_IN), tag: "pedestal" },
    rect(v.openL, 12, v.openL + wing, PEDESTAL_IN + 8),
    rect(v.openR - wing, 12, v.openR, PEDESTAL_IN + 8),
  ];
}
