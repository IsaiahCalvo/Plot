import type { Shape } from "./shapes.ts";
import { fitSpline, splinePoints } from "./spline.ts";

/**
 * Survey's Curve switch on a Polyline: on, the line bends smoothly through each corner; off, its sides are
 * straight. Plot keeps the bent one as the Spline it already draws (spline.ts), so grips, print and CAD agree.
 */

/** True: bent. False: straight. Null: not a line this switch can turn (closed, with arcs, a fill region). */
export function polylineCurved(shape: Shape): boolean | null {
  const { geom } = shape;
  if (geom.kind === "polyline") {
    const plain = !geom.closed && !geom.region && !geom.source && !(geom.bulges ?? []).some((b) => b !== 0);
    return plain && splinePoints(geom.points, false).length >= 3 ? false : null;
  }
  if (geom.kind !== "curve" || !geom.spline || geom.cubics.length < 2) return null;
  const from = geom.cubics[0]!.p0;
  const to = geom.cubics.at(-1)!.p1;
  return Math.hypot(from.xIn - to.xIn, from.yIn - to.yIn) < 1e-6 ? null : true;
}

/** The line turned the other way, through the same corners. */
export function withPolylineCurve(shape: Shape, on: boolean): Shape {
  const { geom } = shape;
  if (polylineCurved(shape) !== !on) return shape;
  if (geom.kind === "polyline") return { ...shape, geom: { kind: "curve", cubics: fitSpline(geom.points, false), spline: true } };
  if (geom.kind !== "curve") return shape;
  return { ...shape, geom: { kind: "polyline", points: [geom.cubics[0]!.p0, ...geom.cubics.map((cubic) => cubic.p1)], closed: false } };
}
