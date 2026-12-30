// Ported from CADCraft crates/engine/src/cmd/mleader_edit.rs (add_leaders, remove_leaders, nearest_leader), MIT; see vendor/cadcraft/README.md.
import { calloutFollowing } from "./callout-bend.ts";
import type { Point } from "./geom.ts";
import { calloutLeaderRuns, type CalloutGeom, type CalloutLeader } from "./shapes.ts";

/**
 * One Callout with several arrows: one note ("(4) WAPs MOUNTED AT 10'-0" AFF", "TYP. OF 3") pointing at
 * every thing it covers, instead of a copy of the note at each. AutoCAD's MLEADEREDIT Add leader and
 * Remove leader. Arrow 0 is the Callout's own tip and bend point; arrow 1 on are `more`.
 */

/** How many arrows a Callout draws. */
export function calloutArrowCount(geom: CalloutGeom): number {
  return 1 + (geom.more?.length ?? 0);
}

/** The same Callout with one more arrow, pointing at `tip`. */
export function addCalloutArrow(geom: CalloutGeom, tip: Point): CalloutGeom {
  if (!Number.isFinite(tip.xIn) || !Number.isFinite(tip.yIn)) throw new Error("That arrow point is not a number");
  return { ...geom, more: [...(geom.more ?? []), { tip: { xIn: tip.xIn, yIn: tip.yIn } }] };
}

/**
 * The same Callout without arrow `arrow`. Taking the first arrow away moves the next one into its place,
 * so the Callout keeps its own tip. A Callout keeps at least one arrow.
 */
export function removeCalloutArrow(geom: CalloutGeom, arrow: number): CalloutGeom {
  const count = calloutArrowCount(geom);
  if (!Number.isInteger(arrow) || arrow < 0 || arrow >= count) throw new Error("That arrow is not on this Callout");
  if (count < 2) throw new Error("A Callout keeps at least one arrow");
  const { knee: _knee, more: _more, ...rest } = geom;
  const all: CalloutLeader[] = [{ tip: geom.tip, ...(geom.knee ? { knee: geom.knee } : {}) }, ...(geom.more ?? [])];
  all.splice(arrow, 1);
  const [first, ...more] = all;
  return { ...rest, tip: first!.tip, ...(first!.knee ? { knee: first!.knee } : {}), ...(more.length ? { more } : {}) };
}

/** The same Callout with arrow `arrow`'s tip at `tip`; a bend he moved stays, one he never moved follows. */
export function moveCalloutArrowTip(geom: CalloutGeom, arrow: number, tip: Point): CalloutGeom {
  if (arrow === 0) return calloutFollowing(geom, { ...geom, tip });
  const more = [...(geom.more ?? [])];
  const was = more[arrow - 1];
  if (!was) throw new Error("That arrow is not on this Callout");
  more[arrow - 1] = { ...was, tip };
  return calloutFollowing(geom, { ...geom, more });
}

function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const length = dx * dx + dy * dy;
  const t = length > 0 ? Math.min(1, Math.max(0, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / length)) : 0;
  return Math.hypot(p.xIn - (a.xIn + dx * t), p.yIn - (a.yIn + dy * t));
}

/** The arrow whose line passes within `reachIn` of `point`, nearest first; null when none does. */
export function calloutArrowAt(geom: CalloutGeom, point: Point, reachIn: number): number | null {
  let best: { arrow: number; distance: number } | null = null;
  calloutLeaderRuns(geom).forEach((run, arrow) => {
    for (let i = 0; i < run.length - 1; i += 1) {
      const distance = segmentDistance(point, run[i]!, run[i + 1]!);
      if (distance <= reachIn && (!best || distance < best.distance)) best = { arrow, distance };
    }
  });
  return (best as { arrow: number } | null)?.arrow ?? null;
}
