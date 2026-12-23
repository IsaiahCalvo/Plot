import type { Device } from "./device.ts";
import type { Point } from "./geom.ts";
import type { Group, PickItem } from "./model.ts";
import { expandGroups, groupsOfSheet, unlockedPickables, uniquePicks } from "./select.ts";
import { boxCorners, insideRing, ringSegs, segsCross, shapeSegs, type Seg } from "./shape-outline.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's selection options at "Select objects" (Autodesk Help, "SELECT (Command)"):
 * - Fence: "Selects all objects crossing a selection fence", a line of points that may cross itself.
 * - WPolygon: "Selects objects completely inside a polygon defined by points"; "the last segment
 *   of the polygon is drawn so that it is closed at all times".
 * - CPolygon: "Selects objects within and crossing a polygon defined by specifying points."
 * - ALL: every object "except those objects on frozen or on locked layers".
 * - Last: "the most recently created visible object".
 * Plot tests each object by its own outline (a Shape's sides and curves, a Device's box, a route's legs).
 */

type Input = { sheet: Sheet; devices: readonly Device[]; groups: readonly Group[]; points: readonly Point[] };

function outlines(input: Input): { item: PickItem; segs: Seg[] }[] {
  const shapes = new Map(input.sheet.shapes.map((s) => [s.id, s]));
  return unlockedPickables(input).map((entry) => {
    const shape = entry.item.kind === "shape" ? shapes.get(entry.item.id) : undefined;
    const own = shape ? shapeSegs(shape) : entry.points && entry.points.length > 1 ? entry.points.slice(1).map((p, i): Seg => [entry.points![i]!, p]) : [];
    return { item: entry.item, segs: own.length > 0 ? own : ringSegs(boxCorners(entry.box)) };
  });
}

function finish(input: Input, hits: PickItem[]): PickItem[] {
  return expandGroups(groupsOfSheet(input.groups, input.sheet.id), uniquePicks(hits));
}

export function pickByFence(input: Input): PickItem[] {
  if (input.points.length < 2) return [];
  const fence = input.points.slice(1).map((p, i): Seg => [input.points[i]!, p]);
  return finish(input, outlines(input).filter((o) => segsCross(o.segs, fence)).map((o) => o.item));
}

/** WPolygon (window) or CPolygon (crossing): the polygon closes itself. */
export function pickByPolygon(input: Input & { mode: "window" | "crossing" }): PickItem[] {
  if (input.points.length < 3) return [];
  const ring = input.points;
  const edges = ringSegs(ring);
  return finish(
    input,
    outlines(input)
      .filter((o) => {
        const allIn = o.segs.every(([a, b]) => insideRing(a, ring) && insideRing(b, ring));
        const cut = segsCross(o.segs, edges);
        return input.mode === "window" ? allIn && !cut : cut || o.segs.some(([a]) => insideRing(a, ring));
      })
      .map((o) => o.item),
  );
}

/** ALL: what is shown, less what sits on a locked Layer. */
export function pickAll(input: Omit<Input, "points">): PickItem[] {
  const hits = unlockedPickables(input)
    .filter((e) => e.item.kind === "shape" || e.item.kind === "device" || e.item.kind === "pathway")
    .map((e) => e.item);
  return finish({ ...input, points: [] }, hits);
}
