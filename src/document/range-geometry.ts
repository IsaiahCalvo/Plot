/**
 * The shape every reach on the plan shares (docs/ui/build-v4/TOOLS-2.md): a
 * fan from an apex along a compass heading, with an arc at the reach. 360°
 * is a full circle. Camera view cones put lens math on top of it
 * (view-cone-geometry.ts); gateways and radios use it as is (range.ts).
 * Pure: points are in whatever unit `reach` is given in (paper inches on the
 * desk and in print).
 */

export type RangePoint = { readonly xIn: number; readonly yIn: number };

const RAD = Math.PI / 180;
/** Arc points no further apart than this, in degrees. */
const ARC_STEP_DEG = 3;

/** A unit step along a compass heading on the page: 0 up, 90 right, clockwise (y runs down). */
export function along(headingDeg: number): { dx: number; dy: number } {
  return { dx: Math.sin(headingDeg * RAD), dy: -Math.cos(headingDeg * RAD) };
}

/**
 * The closed outline: apex, then the arc from heading - angle/2 to heading +
 * angle/2 at `reach`. A full circle (360) leaves the apex out. A narrow beam
 * still gets at least two arc points so it draws as a wedge.
 */
export function rangeShape(apex: RangePoint, headingDeg: number, angleDeg: number, reach: number): RangePoint[] {
  const angle = Math.min(360, Math.max(0, angleDeg));
  const steps = Math.max(2, Math.ceil(angle / ARC_STEP_DEG));
  const out: RangePoint[] = [];
  const full = angle >= 359.9;
  if (!full) out.push(apex);
  for (let i = 0; i <= steps; i += 1) {
    if (full && i === steps) break;
    const a = headingDeg - angle / 2 + (angle * i) / steps;
    const { dx, dy } = along(a);
    out.push({ xIn: apex.xIn + dx * reach, yIn: apex.yIn + dy * reach });
  }
  return out;
}

/** Compass heading from one point to another on the page: 0 up, 90 right. */
export function headingBetween(from: RangePoint, to: RangePoint): number {
  const deg = (Math.atan2(to.xIn - from.xIn, -(to.yIn - from.yIn)) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** The smallest turn between two headings, 0 to 180 degrees. */
export function headingGap(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** Whether `target` lies inside a fan's angle (distance aside). A circle holds every point. */
export function insideAngle(apex: RangePoint, headingDeg: number, angleDeg: number, target: RangePoint): boolean {
  if (angleDeg >= 359.9) return true;
  if (Math.hypot(target.xIn - apex.xIn, target.yIn - apex.yIn) < 1e-9) return true;
  return headingGap(headingBetween(apex, target), headingDeg) <= angleDeg / 2 + 1e-6;
}
