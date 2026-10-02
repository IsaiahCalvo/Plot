import { fitCurve, type FitCubic } from "./fit-curve.ts";
import { distance, type Point } from "./geom.ts";

/**
 * Curved Pathways. A route is stored as points, the way every other part of
 * Plot reads it (lengths, Device links, drags, the PDF). A freehand stroke
 * is first fit with Schneider's curve (Takeoff's `fitCurve`) so the hand's
 * wobble goes, then laid down as points close enough to the curve that its
 * length is the curve's. An arc segment (AutoCAD's PLINE Arc) is laid down
 * the same way from its start, a point it passes through, and its end.
 */

/** How far a fit may stray from his stroke, paper inches (about 4 screen px at 100%). */
export const FREEHAND_ERROR_IN = 0.04;
/** How far the laid-down points may stray from the curve, paper inches. */
export const FLAT_TOLERANCE_IN = 0.005;

function mid(a: Point, b: Point): Point {
  return { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
}

function lineDistance(p: Point, a: Point, b: Point): number {
  const l = distance(a, b);
  if (!l) return distance(p, a);
  return Math.abs((b.xIn - a.xIn) * (a.yIn - p.yIn) - (a.xIn - p.xIn) * (b.yIn - a.yIn)) / l;
}

/** Takeoff's adaptive flattening: split at the middle until each piece is flat. */
function flattenOne(c: FitCubic, tol: number, depth: number, out: Point[]): void {
  const flat = Math.max(lineDistance(c[1], c[0], c[3]), lineDistance(c[2], c[0], c[3]));
  if (depth <= 0 || flat <= tol) {
    out.push(c[3]);
    return;
  }
  const ab = mid(c[0], c[1]);
  const bc = mid(c[1], c[2]);
  const cd = mid(c[2], c[3]);
  const abc = mid(ab, bc);
  const bcd = mid(bc, cd);
  const m = mid(abc, bcd);
  flattenOne([c[0], ab, abc, m], tol, depth - 1, out);
  flattenOne([m, bcd, cd, c[3]], tol, depth - 1, out);
}

export function flattenCubics(cubics: readonly FitCubic[], tol = FLAT_TOLERANCE_IN): Point[] {
  if (cubics.length === 0) return [];
  const out: Point[] = [cubics[0]![0]];
  for (const c of cubics) flattenOne(c, tol, 10, out);
  return out;
}

/** A hand-drawn route as smooth points, from its first sample to its last. */
export function freehandRoute(samples: readonly Point[], errorIn = FREEHAND_ERROR_IN): Point[] {
  if (samples.length < 2) return [...samples];
  const cubics = fitCurve(samples, errorIn);
  const points = flattenCubics(cubics);
  return points.length >= 2 ? points : [samples[0]!, samples[samples.length - 1]!];
}

/**
 * The arc from `a` through `through` to `b`, as points every few degrees.
 * Three points in a line give the straight segment.
 */
export function arcRoute(a: Point, through: Point, b: Point, stepDeg = 5): Point[] {
  const ax = a.xIn;
  const ay = a.yIn;
  const bx = through.xIn;
  const by = through.yIn;
  const cx = b.xIn;
  const cy = b.yIn;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-9) return [a, b];
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  const r = Math.hypot(ax - ux, ay - uy);
  const start = Math.atan2(ay - uy, ax - ux);
  const turn = (to: number): number => {
    let t = to - start;
    while (t < 0) t += Math.PI * 2;
    return t;
  };
  const toMid = turn(Math.atan2(by - uy, bx - ux));
  const toEnd = turn(Math.atan2(cy - uy, cx - ux));
  // Counterclockwise when the through point comes first that way; else clockwise.
  const sweep = toMid <= toEnd ? toEnd : toEnd - Math.PI * 2;
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / ((stepDeg * Math.PI) / 180)));
  const out: Point[] = [a];
  for (let i = 1; i < steps; i += 1) {
    const t = start + (sweep * i) / steps;
    out.push({ xIn: ux + r * Math.cos(t), yIn: uy + r * Math.sin(t) });
  }
  out.push(b);
  return out;
}
