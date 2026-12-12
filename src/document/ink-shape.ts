import { turnPoint, type Point } from "./shapes.ts";

/**
 * Pen to shape. A redline drawn with the Pen is rough: a box with wobbly
 * sides, a circle round a camera that doesn't close, a line that bows.
 * Xournal++ turns such a stroke into the shape it looks like (its shape
 * recognizer), and GoodNotes and Drawboard do it when you hold still at the
 * end. Plot does the same: hold the Pen still before you let go, and a stroke
 * that reads as a line, a box or a circle becomes a clean Line, Rectangle or
 * Circle. Anything else stays the ink you drew. Plot's own code: nothing is
 * copied. Pure: points in, a shape or nothing out.
 */

export type InkShape =
  | { readonly kind: "line"; readonly a: Point; readonly b: Point }
  /** `a` and `b` are opposite corners; at a turn they are corners of the turned box (draw.ts turnedRectangleCorners). */
  | { readonly kind: "rectangle"; readonly a: Point; readonly b: Point; readonly turnDeg: number }
  | { readonly kind: "circle"; readonly center: Point; readonly r: number };

/** Too short to read a shape from: a dot, a tick. */
const SHORTEST_IN = 0.15;
/** A line bows less than this share of its length, or this many inches, whichever is more. */
const LINE_BOW = 0.06;
const LINE_BOW_IN = 0.04;
/** A line within this many degrees of level, plumb or 45 is set exactly there. */
const LINE_SNAP_DEG = 3;
/** A box within this many degrees of square to the page is set square. */
const BOX_SNAP_DEG = 5;
/** A closed shape's ends meet within this share of the stroke's length. */
const CLOSE_GAP = 0.2;
/** How far the stroke may stray from the shape, as a share of its size, and still read as it. */
const BOX_FIT = 0.085;
const CIRCLE_FIT = 0.09;
/** Each corner of a box has the stroke within this share of its short side. */
const CORNER_REACH = 0.2;

const dist = (a: Point, b: Point): number => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);

function length(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += dist(points[i - 1]!, points[i]!);
  return total;
}

/** The stroke as `count` points evenly spaced along it, so a slow stretch of the drag doesn't count for more. */
function even(points: readonly Point[], count: number): Point[] {
  const total = length(points);
  if (!(total > 0)) return [points[0]!];
  const out: Point[] = [points[0]!];
  const step = total / (count - 1);
  let want = step;
  let walked = 0;
  for (let i = 1; i < points.length && out.length < count - 1; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const seg = dist(a, b);
    while (seg > 0 && walked + seg >= want && out.length < count - 1) {
      const t = (want - walked) / seg;
      out.push({ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t });
      want += step;
    }
    walked += seg;
  }
  out.push(points[points.length - 1]!);
  return out;
}

function lineOf(points: readonly Point[], total: number): InkShape | null {
  const a = points[0]!;
  const b = points[points.length - 1]!;
  const chord = dist(a, b);
  if (chord < SHORTEST_IN || chord < total * 0.85) return null;
  const ux = (b.xIn - a.xIn) / chord;
  const uy = (b.yIn - a.yIn) / chord;
  let bow = 0;
  for (const p of points) bow = Math.max(bow, Math.abs((p.xIn - a.xIn) * uy - (p.yIn - a.yIn) * ux));
  if (bow > Math.max(LINE_BOW_IN, chord * LINE_BOW)) return null;
  // Close to level, plumb or 45: exactly there, turned about the start.
  const deg = (Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn) * 180) / Math.PI;
  const snapped = Math.round(deg / 45) * 45;
  const end = Math.abs(deg - snapped) <= LINE_SNAP_DEG ? turnPoint(b, snapped - deg, a) : b;
  return { kind: "line", a, b: end };
}

function circleOf(points: readonly Point[]): { shape: InkShape; misfit: number } {
  let cx = 0;
  let cy = 0;
  for (const p of points) {
    cx += p.xIn;
    cy += p.yIn;
  }
  const center = { xIn: cx / points.length, yIn: cy / points.length };
  const radii = points.map((p) => dist(p, center));
  const r = radii.reduce((sum, value) => sum + value, 0) / radii.length;
  const misfit = r > 0 ? radii.reduce((sum, value) => sum + Math.abs(value - r), 0) / radii.length / r : Infinity;
  return { shape: { kind: "circle", center, r }, misfit };
}

function boxOf(points: readonly Point[]): { shape: InkShape; misfit: number } | null {
  const origin = { xIn: 0, yIn: 0 };
  let best: { turn: number; misfit: number; x0: number; y0: number; x1: number; y1: number } | null = null;
  for (let turn = 0; turn < 90; turn += 1) {
    const local = points.map((p) => turnPoint(p, -turn, origin));
    const xs = local.map((p) => p.xIn);
    const ys = local.map((p) => p.yIn);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const side = Math.min(x1 - x0, y1 - y0);
    if (side < SHORTEST_IN / 2) continue;
    const off = local.reduce((sum, p) => sum + Math.min(p.xIn - x0, x1 - p.xIn, p.yIn - y0, y1 - p.yIn), 0) / local.length;
    const misfit = off / side;
    if (!best || misfit < best.misfit) best = { turn, misfit, x0, y0, x1, y1 };
  }
  if (!best) return null;
  // A box's stroke goes into its corners; an oval's cuts across them.
  const reach = Math.min(best.x1 - best.x0, best.y1 - best.y0) * CORNER_REACH;
  const local = points.map((p) => turnPoint(p, -best!.turn, origin));
  for (const corner of [[best.x0, best.y0], [best.x1, best.y0], [best.x1, best.y1], [best.x0, best.y1]] as const) {
    if (!local.some((p) => Math.hypot(p.xIn - corner[0], p.yIn - corner[1]) <= reach)) return null;
  }
  // Near square to the page: square to it.
  let { turn, x0, y0, x1, y1 } = best;
  if (turn <= BOX_SNAP_DEG || turn >= 90 - BOX_SNAP_DEG) {
    turn = 0;
    const xs = points.map((p) => p.xIn);
    const ys = points.map((p) => p.yIn);
    [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  }
  const a = turnPoint({ xIn: x0, yIn: y0 }, turn, origin);
  const b = turnPoint({ xIn: x1, yIn: y1 }, turn, origin);
  return { shape: { kind: "rectangle", a, b, turnDeg: turn }, misfit: best.misfit };
}

/** The shape a Pen stroke reads as, or null when it reads as none of them. */
export function inkShape(stroke: readonly Point[]): InkShape | null {
  if (stroke.length < 2) return null;
  const total = length(stroke);
  if (total < SHORTEST_IN) return null;
  const points = even(stroke, 96);
  const line = lineOf(points, total);
  if (line) return line;
  // A box or a circle closes on itself.
  if (dist(points[0]!, points[points.length - 1]!) > total * CLOSE_GAP) return null;
  const round = circleOf(points);
  const box = boxOf(points);
  const roundFits = round.misfit <= CIRCLE_FIT;
  const boxFits = !!box && box.misfit <= BOX_FIT;
  if (roundFits && boxFits) return round.misfit / CIRCLE_FIT <= box!.misfit / BOX_FIT ? round.shape : box!.shape;
  if (roundFits) return round.shape;
  if (boxFits) return box!.shape;
  return null;
}
