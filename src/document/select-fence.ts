import type { Device } from "./device.ts";
import { segmentsIntersect, type Point } from "./geom.ts";
import { isLayerLocked } from "./layers.ts";
import type { Group, PickItem } from "./model.ts";
import { expandGroups, groupsOfSheet, pickablesOnSheet, uniquePicks } from "./select.ts";
import { geomSegments, type Box, type Shape } from "./shapes.ts";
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

type Seg = readonly [Point, Point];
type Input = { sheet: Sheet; devices: readonly Device[]; groups: readonly Group[]; points: readonly Point[] };

function boxSegs(box: Box): Seg[] {
  const a = { xIn: box.xIn, yIn: box.yIn };
  const b = { xIn: box.xIn + box.widthIn, yIn: box.yIn };
  const c = { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn };
  const d = { xIn: box.xIn, yIn: box.yIn + box.heightIn };
  return [[a, b], [b, c], [c, d], [d, a]];
}

function roundSegs(cx: number, cy: number, r: number, start: number, sweep: number): Seg[] {
  const steps = Math.max(8, Math.ceil((sweep / (Math.PI * 2)) * 48));
  const at = (i: number): Point => {
    const t = start + (sweep * i) / steps;
    return { xIn: cx + Math.cos(t) * r, yIn: cy + Math.sin(t) * r };
  };
  return Array.from({ length: steps }, (_, i): Seg => [at(i), at(i + 1)]);
}

function shapeSegs(shape: Shape): Seg[] {
  const g = shape.geom;
  if (g.kind === "circle") return roundSegs(g.cx, g.cy, g.r, 0, Math.PI * 2);
  if (g.kind === "arc") {
    let sweep = g.endRad - g.startRad;
    while (sweep <= 0) sweep += Math.PI * 2;
    return roundSegs(g.cx, g.cy, g.r, g.startRad, sweep);
  }
  return geomSegments(g);
}

function outlines(input: Input): { item: PickItem; segs: Seg[] }[] {
  const shapes = new Map(input.sheet.shapes.map((s) => [s.id, s]));
  return pickablesOnSheet(input).map((entry) => {
    const shape = entry.item.kind === "shape" ? shapes.get(entry.item.id) : undefined;
    const own = shape ? shapeSegs(shape) : entry.points && entry.points.length > 1 ? entry.points.slice(1).map((p, i): Seg => [entry.points![i]!, p]) : [];
    return { item: entry.item, segs: own.length > 0 ? own : boxSegs(entry.box) };
  });
}

function inside(point: Point, ring: readonly Point[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) hit = !hit;
  }
  return hit;
}

const crosses = (segs: readonly Seg[], path: readonly Seg[]): boolean => segs.some(([a, b]) => path.some(([c, d]) => segmentsIntersect(a, b, c, d)));

function finish(input: Input, hits: PickItem[]): PickItem[] {
  return expandGroups(groupsOfSheet(input.groups, input.sheet.id), uniquePicks(hits));
}

export function pickByFence(input: Input): PickItem[] {
  if (input.points.length < 2) return [];
  const fence = input.points.slice(1).map((p, i): Seg => [input.points[i]!, p]);
  return finish(input, outlines(input).filter((o) => crosses(o.segs, fence)).map((o) => o.item));
}

/** WPolygon (window) or CPolygon (crossing): the polygon closes itself. */
export function pickByPolygon(input: Input & { mode: "window" | "crossing" }): PickItem[] {
  if (input.points.length < 3) return [];
  const ring = input.points;
  const edges = ring.map((p, i): Seg => [p, ring[(i + 1) % ring.length]!]);
  return finish(
    input,
    outlines(input)
      .filter((o) => {
        const allIn = o.segs.every(([a, b]) => inside(a, ring) && inside(b, ring));
        const cut = crosses(o.segs, edges);
        return input.mode === "window" ? allIn && !cut : cut || o.segs.some(([a]) => inside(a, ring));
      })
      .map((o) => o.item),
  );
}

/** ALL: what is shown, less what sits on a locked Layer. */
export function pickAll(input: Omit<Input, "points">): PickItem[] {
  const hits = pickablesOnSheet(input)
    .filter((e) => (e.item.kind === "shape" || e.item.kind === "device" || e.item.kind === "pathway") && !isLayerLocked(input.sheet.layerStates, e.layerId))
    .map((e) => e.item);
  return finish({ ...input, points: [] }, hits);
}
