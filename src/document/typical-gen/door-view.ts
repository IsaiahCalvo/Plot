import { DASH, TEXT, WEIGHT, type Box, type Prim } from "./geometry.ts";
import type { DoorContext, Face, PartSpec } from "./types.ts";

/**
 * One door elevation (entry or exit face): real-inch frame geometry and the
 * mapping to paper. Parts are circled key numbers, the way Schneider draws them.
 */

/** Paper inches per real inch. Schneider's A1 elevations are close to 1:80. */
export const ELEV_SCALE = 1 / 80;
/** Key bubble radius, paper inches. */
export const BUBBLE_R = 0.042;
/** How far above the ceiling a junction box sits when its mount says so. */
export const WALL_OFFSET_IN = 7;

export interface DoorView {
  face: Exclude<Face, "both">;
  ctx: DoorContext;
  /** Paper origin of the view (left edge) and the floor line. */
  x0: number;
  floorY: number;
  /** Real-inch view width. */
  totalIn: number;
  hingeLeft: boolean;
  /** Real x of the frame and the opening. */
  frameL: number;
  openL: number;
  openR: number;
  frameR: number;
}

export function doorView(ctx: DoorContext, face: Exclude<Face, "both">, x0: number, floorY: number): DoorView {
  const w = ctx.wallIn;
  const f = ctx.frameIn;
  const hingeLeftEntry = ctx.hingeSide === "left";
  return {
    face,
    ctx,
    x0,
    floorY,
    totalIn: 2 * w + 2 * f + ctx.widthIn,
    hingeLeft: face === "entry" ? hingeLeftEntry : !hingeLeftEntry,
    frameL: w,
    openL: w + f,
    openR: w + f + ctx.widthIn,
    frameR: w + 2 * f + ctx.widthIn,
  };
}

/** Paper x for a real x in the view. */
export const px = (v: DoorView, xIn: number) => v.x0 + xIn * ELEV_SCALE;
/** Paper y for a height above finished floor. */
export const py = (v: DoorView, aff: number) => v.floorY - aff * ELEV_SCALE;

/** Latch and hinge opening edges, real x. */
export function edges(v: DoorView): { hinge: number; latch: number; latchSign: number } {
  return v.hingeLeft ? { hinge: v.openL, latch: v.openR, latchSign: 1 } : { hinge: v.openR, latch: v.openL, latchSign: -1 };
}

/** The door leaf in paper inches (conduits must stay out of it). */
export function leafBox(v: DoorView): Box {
  const x = px(v, v.openL);
  const y = py(v, v.ctx.heightIn);
  return { x, y, w: v.ctx.widthIn * ELEV_SCALE, h: v.ctx.heightIn * ELEV_SCALE };
}

/** Real x of a part's centre on this view. */
export function partX(v: DoorView, p: PartSpec): number {
  const { hinge, latch, latchSign } = edges(v);
  const outside = (edge: number, sign: number) => edge + sign * (v.ctx.frameIn + WALL_OFFSET_IN);
  switch (p.slot) {
    case "wallLatch":
      return outside(latch, latchSign);
    case "wallHinge":
      return outside(hinge, -latchSign);
    case "frameHead":
      return latch - latchSign * 7;
    case "hingeJamb":
      return hinge;
    case "latchJamb":
      return latch;
    case "latchEdge":
      return latch - latchSign * 3;
    case "overDoor":
      return (v.openL + v.openR) / 2 - latchSign * 6;
    default:
      return (v.openL + v.openR) / 2 + latchSign * 4;
  }
}

/** Walls, frame, leaf, floor and the entry-side lever. */
export function drawDoor(v: DoorView, withLever: boolean): Prim[] {
  const { ctx } = v;
  const out: Prim[] = [];
  const top = ctx.heightIn;
  const rect = (x0: number, y0: number, x1: number, y1: number, sw: number): Prim => ({
    t: "poly",
    pts: [[px(v, x0), py(v, y0)], [px(v, x0), py(v, y1)], [px(v, x1), py(v, y1)], [px(v, x1), py(v, y0)]],
    w: sw,
  });
  out.push(rect(v.frameL, 0, v.frameR, top + ctx.frameIn, WEIGHT.box));
  out.push(rect(v.openL, 0, v.openR, top, WEIGHT.box));
  // The leaf sits a hair inside the opening, as Schneider's double line shows.
  const g = 1.2;
  out.push(rect(v.openL + g, 0, v.openR - g, top - g, WEIGHT.thin));
  out.push({ t: "line", x1: px(v, 0), y1: v.floorY, x2: px(v, v.totalIn), y2: v.floorY, w: WEIGHT.box });
  if (withLever) {
    const { latch, latchSign } = edges(v);
    const cx = px(v, latch - latchSign * 4);
    const cy = py(v, 38);
    out.push({ t: "circle", cx, cy, r: 0.016, sw: WEIGHT.thin });
    const x2 = cx - latchSign * 0.05;
    out.push({ t: "poly", pts: [[cx, cy - 0.008], [x2, cy - 0.008], [x2, cy + 0.008], [cx, cy + 0.008]], w: WEIGHT.thin });
  }
  return out;
}

/** The ceiling line across the view. */
export function drawCeiling(v: DoorView, extraLeft: number, extraRight: number): Prim[] {
  const y = py(v, v.ctx.ceilingIn);
  return [{ t: "line", x1: px(v, 0) - extraLeft, y1: y, x2: px(v, v.totalIn) + extraRight, y2: y, w: WEIGHT.box }];
}

/** A circled key number. Dashed when the part is on the far face. */
export function bubble(x: number, y: number, key: number, hidden = false): Prim[] {
  return [
    { t: "circle", cx: x, cy: y, r: BUBBLE_R, sw: WEIGHT.box, fill: "#fff", tag: hidden ? "hidden" : "bubble" },
    { t: "text", x, y: y + 0.023, s: String(key), size: TEXT.name, anchor: "middle" },
  ];
}

/** The dashed outline of a box on the far face (Schneider's hidden junction box). */
export function hiddenBox(cx: number, cy: number, half: number): Prim {
  return { t: "rect", x: cx - half, y: cy - half, w: 2 * half, h: 2 * half, sw: WEIGHT.thin, dash: DASH, tag: "hidden" };
}
