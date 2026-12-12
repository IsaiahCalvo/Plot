import { TEXT, WEIGHT, digitBaseline, pt, type Box, type Prim } from "./geometry.ts";
import { placeSymbol } from "./symbols/index.ts";
import { drawOpening } from "./door-openings.ts";
import type { DoorContext, Face, Opening, PartSpec } from "./types.ts";

/**
 * One door elevation (entry or exit face): real-inch frame geometry and the
 * mapping to paper. Parts are circled key numbers, the way Schneider draws them.
 */

/** SE-011 draws the A1 door leaf 72 pt tall (a 42 x 96 in door at 1:96). */
export const LEAF_PAPER = pt(72);

/**
 * Paper inches per real inch for a door elevation. Typicals are not to scale:
 * every door is drawn with SE-011's 72 pt leaf, so a 7'-0" door is 1:84 and an
 * 8'-0" door 1:96 (Schneider's). Widths, heights and the ceiling keep their
 * real proportions at that scale.
 */
export const elevScale = (ctx: DoorContext) => LEAF_PAPER / ctx.heightIn;

/** Wall each side: the view is as wide as the door is tall (24 in on SE-011's 42 x 96 door), at least 12 in. */
export const wallOf = (ctx: DoorContext) => ctx.wallIn ?? Math.max(12, (ctx.heightIn - ctx.widthIn) / 2 - ctx.frameIn);
/** Key bubble radius, paper inches (SE-011: 6.75 pt circle). */
export const BUBBLE_R = pt(3.375);
/** Junction box on the elevation: SE-011 draws a 9 pt square. */
export const JB_HALF = pt(4.5);
/** How far above the ceiling a junction box sits when its mount says so. */
export const WALL_OFFSET_IN = 7.875;

export interface DoorView {
  face: Exclude<Face, "both">;
  ctx: DoorContext;
  /** Paper origin of the view (left edge) and the floor line. */
  x0: number;
  floorY: number;
  /** Real-inch view width. */
  totalIn: number;
  /** Paper inches per real inch. */
  scale: number;
  hingeLeft: boolean;
  /** Real x of the frame and the opening. */
  frameL: number;
  openL: number;
  openR: number;
  frameR: number;
}

export function doorView(ctx: DoorContext, face: Exclude<Face, "both">, x0: number, floorY: number): DoorView {
  const w = wallOf(ctx);
  const f = ctx.frameIn;
  const hingeLeftEntry = ctx.hingeSide === "left";
  return {
    face,
    ctx,
    x0,
    floorY,
    scale: elevScale(ctx),
    totalIn: 2 * w + 2 * f + ctx.widthIn,
    hingeLeft: face === "entry" ? hingeLeftEntry : !hingeLeftEntry,
    frameL: w,
    openL: w + f,
    openR: w + f + ctx.widthIn,
    frameR: w + 2 * f + ctx.widthIn,
  };
}

/** Paper x for a real x in the view. */
export const px = (v: DoorView, xIn: number) => v.x0 + xIn * v.scale;
/** Paper y for a height above finished floor. */
export const py = (v: DoorView, aff: number) => v.floorY - aff * v.scale;

export const openingOf = (v: { ctx: DoorContext }): Opening => v.ctx.opening ?? "single";

/**
 * Latch and hinge opening edges, real x. A pair latches at the meeting
 * stiles; `inactive` gives the other leaf's edges (its hinge on the far jamb).
 */
export function edges(v: DoorView, leaf: "active" | "inactive" = "active"): { hinge: number; latch: number; latchSign: number } {
  const e = v.hingeLeft ? { hinge: v.openL, latch: v.openR, latchSign: 1 } : { hinge: v.openR, latch: v.openL, latchSign: -1 };
  // Pairs and bi-parting sliders meet in the middle.
  if (openingOf(v) !== "pair" && openingOf(v) !== "slider") return e;
  const mid = (v.openL + v.openR) / 2;
  if (leaf === "active") return { ...e, latch: mid };
  return { hinge: e.latch, latch: mid, latchSign: -e.latchSign };
}

/** The leaf a part is on (pairs only; every other opening has one). */
export const leafOf = (v: DoorView, p: PartSpec): "active" | "inactive" => (openingOf(v) === "pair" && p.leaf === "inactive" ? "inactive" : "active");

/** The door leaf in paper inches (conduits must stay out of it). */
export function leafBox(v: DoorView): Box {
  const x = px(v, v.openL);
  const y = py(v, v.ctx.heightIn);
  return { x, y, w: v.ctx.widthIn * v.scale, h: v.ctx.heightIn * v.scale };
}

/** Real x of a part's centre on this view. */
export function partX(v: DoorView, p: PartSpec): number {
  const { hinge, latch, latchSign } = edges(v, leafOf(v, p));
  const outside = (edge: number, sign: number) => edge + sign * (v.ctx.frameIn + WALL_OFFSET_IN);
  const turnstile = openingOf(v) === "turnstile";
  const mid = (v.openL + v.openR) / 2;
  // Where the Schneider page puts it, measured from the opening's centre toward the latch.
  const fixed = p.elevation?.fromCenterIn;
  if (fixed !== undefined) return mid + (v.hingeLeft ? 1 : -1) * fixed;
  if (p.elevation?.fromLatchIn !== undefined) return latch - latchSign * p.elevation.fromLatchIn;
  switch (p.slot) {
    case "wallLatch":
      // A turnstile's readers sit on the pedestal top, the middle of the cabinet.
      if (turnstile) return latch + latchSign * (v.ctx.frameIn / 2);
      // A pair or a bi-parting slider: the wall beyond the jamb on the latch side.
      if (openingOf(v) === "pair" || openingOf(v) === "slider") return outside(v.hingeLeft ? v.openR : v.openL, latchSign);
      return outside(latch, latchSign);
    case "wallHinge":
      if (turnstile) return hinge - latchSign * (v.ctx.frameIn / 2);
      return outside(hinge, -latchSign);
    case "operatorHead":
      return mid;
    case "floor":
      // Overhead door contact: in the floor just inside the jamb on the latch side.
      return latch - latchSign * 6;
    case "frameHead":
      return latch - latchSign * 7.875;
    case "hingeJamb":
      return hinge;
    case "latchJamb":
      return latch;
    case "latchEdge":
      return latch - latchSign * 5.25;
    case "overDoor":
      // Over the door, 6 in toward the hinge; over a pair, on the meeting stiles.
      return openingOf(v) === "pair" ? mid : mid - latchSign * 6;
    default:
      return (v.openL + v.openR) / 2 + latchSign * 4;
  }
}

/** Walls, frame, leaf, floor and the entry-side lever. */
export function drawDoor(v: DoorView, withLever: boolean, leverIn = 40): Prim[] {
  if (openingOf(v) !== "single" || v.ctx.glass) return drawOpening(v, withLever, leverIn);
  const { ctx } = v;
  const out: Prim[] = [];
  const top = ctx.heightIn;
  const rect = (x0: number, y0: number, x1: number, y1: number, sw: number): Prim => ({
    t: "poly",
    pts: [[px(v, x0), py(v, y0)], [px(v, x0), py(v, y1)], [px(v, x1), py(v, y1)], [px(v, x1), py(v, y0)]],
    w: sw,
  });
  // SE-011: frame and opening, two 0.25 pt outlines; no separate leaf line.
  out.push(rect(v.frameL, 0, v.frameR, top + ctx.frameIn, WEIGHT.thin));
  out.push(rect(v.openL, 0, v.openR, top, WEIGHT.thin));
  out.push({ t: "line", x1: px(v, 0), y1: v.floorY, x2: px(v, v.totalIn), y2: v.floorY, w: WEIGHT.thin, tag: "floor" });
  if (withLever) {
    const { latch, latchSign } = edges(v);
    // Schneider's lever: circle 3.94 pt in from the latch edge, handle pointing away from it.
    out.push(...placeSymbol("lever", px(v, latch) - latchSign * pt(3.94), py(v, leverIn), { flipX: latchSign > 0 }));
  }
  return out;
}

/** The ceiling line across the view (SE-011: the view's own width, 0.25 pt). */
export function drawCeiling(v: DoorView): Prim[] {
  const y = py(v, v.ctx.ceilingIn);
  return [{ t: "line", x1: px(v, 0), y1: y, x2: px(v, v.totalIn), y2: y, w: WEIGHT.thin, tag: "ceiling" }];
}

/** A circled key number: Schneider's 6.75 pt circle, the digit centred in Calibri 5.04 pt. */
export function bubble(x: number, y: number, key: number): Prim[] {
  return [
    ...placeSymbol("keyBubble", x, y, { tag: "bubble" }),
    { t: "text", x, y: y + digitBaseline(TEXT.body), s: String(key), size: TEXT.body, anchor: "middle", tag: "keyDigit" },
  ];
}

/** The dashed outline of a box on the far face (Schneider's hidden junction box), centred at (cx, cy). */
export function hiddenBox(cx: number, cy: number): Prim[] {
  return placeSymbol("hiddenBox", cx, cy, { tag: "hidden" });
}
