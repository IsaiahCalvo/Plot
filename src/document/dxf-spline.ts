import { smoothPath, type DxfPath, type Pt } from "./dxf-geom.ts";
import { fitSpline } from "./dxf-spline-fit.ts";
import { Tags } from "./dxf-tags.ts";

/**
 * SPLINE as a smooth path: sampled from its control points and knots (de Boor,
 * rational when it has weights), or through its fit points when the knots do
 * not add up. Ported from CADCraft v0.6.2 `crates/io/src/dxf_read.rs` (the
 * SPLINE arm: which of knots, control and fit points to trust) and
 * `crates/geom/src/spline.rs` (`Spline::eval`), MIT OR Apache-2.0
 * (vendor/cadcraft/README.md).
 */

/** Points sampled per control point: plenty for a wall's curve at plan scale. */
const PER_CONTROL = 8;
const MAX_SAMPLES = 400;

function deBoor(degree: number, knots: readonly number[], control: readonly Pt[], weights: readonly number[], u: number): Pt {
  const n = control.length - 1;
  // The knot span holding u.
  let span = degree;
  while (span < n && u >= knots[span + 1]!) span += 1;
  const d: { x: number; y: number; w: number }[] = [];
  for (let j = 0; j <= degree; j += 1) {
    const p = control[span - degree + j]!;
    const w = weights[span - degree + j] ?? 1;
    d.push({ x: p.x * w, y: p.y * w, w });
  }
  for (let r = 1; r <= degree; r += 1) {
    for (let j = degree; j >= r; j -= 1) {
      const i = span - degree + j;
      const lo = knots[i]!;
      const hi = knots[i + degree - r + 1]!;
      const a = hi - lo === 0 ? 0 : (u - lo) / (hi - lo);
      const p = d[j - 1]!;
      const q = d[j]!;
      d[j] = { x: (1 - a) * p.x + a * q.x, y: (1 - a) * p.y + a * q.y, w: (1 - a) * p.w + a * q.w };
    }
  }
  const top = d[degree]!;
  return top.w === 0 ? { x: top.x, y: top.y } : { x: top.x / top.w, y: top.y / top.w };
}

function sampled(degree: number, knots: readonly number[], control: readonly Pt[], weights: readonly number[]): DxfPath | null {
  const lo = knots[degree]!;
  const hi = knots[control.length]!;
  const count = Math.min(MAX_SAMPLES, Math.max(16, control.length * PER_CONTROL));
  const pts: Pt[] = [];
  for (let i = 0; i <= count; i += 1) pts.push(deBoor(degree, knots, control, weights, lo + ((hi - lo) * i) / count));
  return smoothPath(pts, false);
}

/** A spline whose knots fit its control points: a non-decreasing list of n + degree + 1 numbers. */
function validKnots(degree: number, knots: readonly number[], count: number): boolean {
  if (count < degree + 1 || knots.length !== count + degree + 1) return false;
  for (let i = 1; i < knots.length; i += 1) if (knots[i]! < knots[i - 1]! - 1e-12) return false;
  return knots[count]! > knots[degree]!;
}

export function splinePath(t: Tags): DxfPath | null {
  const degree = Math.min(10, Math.max(1, t.int(71, 3)));
  const knots = t.all(40);
  const control = t.points(10);
  const weights = t.all(41);
  const fit = t.points(11);
  const closed = (t.int(70) & 1) !== 0;
  if (validKnots(degree, knots, control.length)) return sampled(degree, knots, control, weights.length === control.length ? weights : []);
  if (fit.length >= 2) {
    // Fit points only: the cubic CAD draws through them (dxf-spline-fit.ts).
    const tangent = (code: number): Pt | null => t.points(code)[0] ?? null;
    const fitted = fitSpline(fit, tangent(12), tangent(13), closed);
    return fitted ? sampled(3, fitted.knots, fitted.control, []) : smoothPath(fit, closed);
  }
  return control.length >= 2 ? smoothPath(control, closed) : null;
}
