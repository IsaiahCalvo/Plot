import type { Point } from "../document/geom.ts";
import { nearestSides, planCrossings, ringCrossings, segmentCrossings, type QuickSides, type Seg } from "../document/measure-geom.ts";
import { geometryForSnap, lineUnder, planLinesFor } from "../document/snap.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { planLinesNear } from "../document/underlay-vectors.ts";

/**
 * The lines Measure's Angle and Quick modes read: Shape lines on the Page and
 * the floor plan's own drawn lines (the same ones the "Floor plan lines" snap
 * uses). Devices are left out; their boxes are not walls.
 */

/** The straight line under the pointer, a Shape's edge first, else the floor plan's; null over bare paper. */
export function lineAt(sheet: Sheet, cursor: Point, apertureIn: number): Seg | null {
  const own = lineUnder(geometryForSnap({ sheet, devices: [] }).straight, cursor, apertureIn);
  if (own) return own;
  const plan = planLinesFor(sheet);
  const near = plan ? planLinesNear(plan.vectors, plan.underlay, cursor, apertureIn) : null;
  return near ? lineUnder(near.segments, cursor, apertureIn) : null;
}

/** Quick: the nearest line left, right, above and below the pointer, inside the Viewport. */
export function quickSides(sheet: Sheet, cursor: Point): QuickSides {
  const geom = geometryForSnap({ sheet, devices: [] });
  const cross = ringCrossings(geom.circles, cursor, segmentCrossings(geom.segments, cursor));
  const plan = planLinesFor(sheet);
  if (plan) planCrossings(plan.vectors, plan.underlay, cursor, cross);
  const view = viewportBoxInches(sheet);
  return nearestSides(cursor, cross, { x0: 0, y0: 0, x1: view.w, y1: view.h });
}
