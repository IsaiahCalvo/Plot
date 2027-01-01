import { distance, type Point } from "../document/geom.ts";
import type { SnapHit } from "../document/snap.ts";
import { resolveTangentLine, type DeferredTangent } from "../document/snap-curves.ts";

/**
 * AutoCAD's deferred tangent, for the tools that draw straight runs. A first
 * click that snaps Tangent on a Circle or Arc is not a point yet: until the
 * second end is known, the first end slides on the Circle so the Line always
 * just touches it. A second Tangent on another Circle makes the Line touch both.
 */
export const TANGENT_TOOLS: ReadonlySet<string> = new Set(["line", "polyline", "arrow"]);

/** The deferred start a first click makes, or null when it was a plain point. */
export function tangentStartOf(snap: SnapHit | null, point: Point): DeferredTangent | null {
  if (!snap?.tangentTo || distance(snap.point, point) > 1e-6) return null;
  return { circle: snap.tangentTo, at: point };
}

/**
 * With a deferred start and the pointer at `point`: the first end settled,
 * and the second end (a tangent on a second Circle when `onCircle` finds one
 * and no stronger snap won). Null when no Line can touch the Circle from here.
 */
export function settleTangentLine(
  start: DeferredTangent,
  point: Point,
  hit: SnapHit | null,
  onCircle: () => SnapHit | null,
): { first: Point; point: Point; hit: SnapHit | null } | null {
  if (!hit || hit.kind === "nearest") {
    const other = onCircle();
    if (other?.tangentTo) {
      const pair = resolveTangentLine(start, { circle: other.tangentTo, at: other.point });
      if (pair) return { first: pair[0], point: pair[1], hit: { kind: "tangent", point: pair[1], distance: distance(pair[1], other.point) } };
    }
  }
  const line = resolveTangentLine(start, point);
  return line ? { first: line[0], point, hit } : null;
}
