// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/snap.rs (Quadrant, Tangent, deferred tangent, resolve_deferred). See vendor/cadcraft/README.md.
import { angleContains, type Point } from "./geom.ts";
import { commonTangents, tangentPoints, type CircleIn } from "./curve-geom.ts";

/**
 * Plot's curve snaps, kept apart from snap.ts behind a thin hook:
 *
 * - **Quadrant**: a Circle's or Arc's four compass points (east, south, west, north).
 * - **Tangent**: from the last point placed, where a line just touches a Circle or Arc.
 * - **Deferred tangent**: a Line's first click on a Circle, with nothing placed yet. The
 *   point is not known until the second end is, so it rides along the Circle and settles
 *   where the finished Line touches it, as AutoCAD's does.
 *
 * Every snap kind can be turned off in the Snap menu; this file keeps that list.
 */

/** A circle or arc as snap.ts collects it: an Arc carries its sweep. */
export type CurveForSnap = CircleIn & { readonly startRad?: number; readonly endRad?: number };

/** Off until he turns them on: AutoCAD starts with OSMODE 4133 (Endpoint, Center, Intersection, Extension), Parallel left out. */
export const DEFAULT_SNAP_KINDS_OFF: readonly string[] = ["parallel"];

const off = new Set<string>(DEFAULT_SNAP_KINDS_OFF);

export function isSnapKindOn(kind: string): boolean {
  return !off.has(kind);
}

export function setSnapKindOn(kind: string, on: boolean): void {
  if (on) off.delete(kind);
  else off.add(kind);
}

/** His saved choice (tool settings): exactly these kinds off. */
export function setSnapKindsOff(kinds: readonly string[]): void {
  off.clear();
  for (const kind of kinds) off.add(kind);
}

/** The kinds he turned off, for the menu and for keeping between visits. */
export function snapKindsOff(): string[] {
  return [...off];
}

const onCurve = (c: CurveForSnap, p: Point): boolean =>
  c.startRad === undefined || c.endRad === undefined || angleContains(c.startRad, c.endRad, Math.atan2(p.yIn - c.cy, p.xIn - c.cx));

/** Quadrant points and, with a last point, tangent points: each passed to `consider`. */
export function curveSnapCandidates(circles: readonly CurveForSnap[], from: Point | null, consider: (kind: "quadrant" | "tangent", point: Point) => void): void {
  for (const c of circles) {
    for (let k = 0; k < 4; k += 1) {
      const rad = (k * Math.PI) / 2;
      const p = { xIn: c.cx + c.r * Math.cos(rad), yIn: c.cy + c.r * Math.sin(rad) };
      if (onCurve(c, p)) consider("quadrant", p);
    }
    if (from) for (const t of tangentPoints(c, from)) if (onCurve(c, t)) consider("tangent", t);
  }
}

/** With nothing placed yet: the nearest point on a Circle or Arc in reach, kept as a deferred tangent. */
export function deferredTangentAt(circles: readonly CurveForSnap[], cursor: Point, aperture: number): { point: Point; circle: CircleIn } | null {
  let best: { point: Point; circle: CircleIn; d: number } | null = null;
  for (const c of circles) {
    const len = Math.hypot(cursor.xIn - c.cx, cursor.yIn - c.cy);
    if (len < 1e-9) continue;
    const point = { xIn: c.cx + ((cursor.xIn - c.cx) / len) * c.r, yIn: c.cy + ((cursor.yIn - c.cy) / len) * c.r };
    const d = Math.hypot(point.xIn - cursor.xIn, point.yIn - cursor.yIn);
    if (d <= aperture && onCurve(c, point) && (!best || d < best.d)) best = { point, circle: { cx: c.cx, cy: c.cy, r: c.r }, d };
  }
  return best ? { point: best.point, circle: best.circle } : null;
}

export type DeferredTangent = { readonly circle: CircleIn; readonly at: Point };

const gap = (a: Point, b: Point) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);

/**
 * The Line from a deferred tangent to its other end, a point or a second
 * deferred tangent: [first end, second end], the touch points nearest where
 * each Circle was clicked. Null when no Line fits (the point is inside the
 * Circle, or one Circle sits inside the other).
 */
export function resolveTangentLine(first: DeferredTangent, second: Point | DeferredTangent): [Point, Point] | null {
  if ("circle" in second) {
    const pairs = commonTangents(first.circle, second.circle);
    pairs.sort((a, b) => gap(a[0], first.at) + gap(a[1], second.at) - (gap(b[0], first.at) + gap(b[1], second.at)));
    return pairs[0] ?? null;
  }
  const touches = tangentPoints(first.circle, second).sort((a, b) => gap(a, first.at) - gap(b, first.at));
  return touches[0] ? [touches[0], second] : null;
}
