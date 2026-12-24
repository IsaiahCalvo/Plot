import { ellipseRing, isEllipse } from "./ellipse.ts";
import type { Device } from "./device.ts";
import type { Point } from "./geom.ts";
import { areaBox, floorAreasOf, type FloorArea } from "./floor-areas.ts";
import { cloudOutline } from "./cloud.ts";
import { isLayerHidden } from "./layers.ts";
import { polylinePath } from "./polyline-arcs.ts";
import { geomContainsPoint, rectCorners, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Filter a table by an area on the plan (Rayon, March 2026): he draws a box or
 * an outline on a plan Sheet, or clicks a room, a closed Shape or a floor
 * area, and the schedule keeps only the rows of the Devices inside it. The
 * area is a view setting: it lives on the desk, never in the job.
 *
 * Every point here is in Viewport inches on the area's Sheet, as a Device's
 * spot is. A Device counts as inside when its spot (the middle of its symbol)
 * is inside, as AutoCAD's window pick tests a block's insertion point.
 */
export type PlanArea = {
  readonly sheetId: string;
  /** The outline, closed: the last point joins the first. */
  readonly points: readonly Point[];
  /** What the status line calls it: "the box you drew", "Room 104", "West Wing". */
  readonly label: string;
};

/** Even-odd ray cast: true when the point is inside the ring. */
export function insideOutline(point: Point, ring: readonly Point[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) hit = !hit;
  }
  return hit;
}

/** The four corners of a box. */
export function boxOutline(box: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number }): Point[] {
  return rectCorners({ xIn: box.xIn, yIn: box.yIn }, { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn });
}

/** The outline of a closed Shape (a room, a box, a closed line, a cloud, a circle); null for kinds with no inside. */
export function closedShapeOutline(shape: Shape): Point[] | null {
  const geom = shape.geom;
  if (geom.kind === "rectangle") return rectCorners(geom.a, geom.b);
  if (geom.kind === "polyline" && geom.closed) return polylinePath(geom);
  if (geom.kind === "cloud") return cloudOutline(geom.a, geom.b, geom.points, shape.stroke.bumpIn);
  if (geom.kind === "zone") return geom.points.length >= 3 ? [...geom.points] : null;
  if (isEllipse(geom)) return ellipseRing(geom);
  if (geom.kind === "circle") {
    return Array.from({ length: 96 }, (_, i) => {
      const t = (i / 96) * Math.PI * 2;
      return { xIn: geom.cx + Math.cos(t) * geom.r, yIn: geom.cy + Math.sin(t) * geom.r };
    });
  }
  return null;
}

/** The words for a picked Shape: a room's name and number, else plain "the shape". */
function shapeLabel(shape: Shape): string {
  const geom = shape.geom;
  if (geom.kind === "zone") return [geom.name, geom.number].filter(Boolean).join(" ") || "the room";
  return "the shape";
}

/** What a floor area is called: its own name, else its floor. */
export function floorAreaLabel(area: FloorArea): string {
  return area.name?.trim() || `Floor ${area.buildingFloor}`;
}

/** The floor area as an area to filter by. A view taken off covers nothing, so it gives none. */
export function areaOfFloorArea(sheet: Sheet, area: FloorArea): PlanArea | null {
  const box = areaBox(sheet, area);
  if (box.widthIn <= 0 || box.heightIn <= 0) return null;
  return { sheetId: sheet.id, points: boxOutline(box), label: floorAreaLabel(area) };
}

/**
 * What a click at `point` picks: the top room or closed Shape he sees there, else the smallest floor
 * area that holds it. Null when the click is on open plan.
 */
export function areaAt(sheet: Sheet, point: Point): PlanArea | null {
  for (let i = sheet.shapes.length - 1; i >= 0; i -= 1) {
    const shape = sheet.shapes[i]!;
    if (isLayerHidden(sheet.layerStates, shape.layerId) || shape.geom.kind === "dimension") continue;
    const outline = closedShapeOutline(shape);
    if (outline && geomContainsPoint(shape.geom, point)) return { sheetId: sheet.id, points: outline, label: shapeLabel(shape) };
  }
  let best: PlanArea | null = null;
  let size = Number.POSITIVE_INFINITY;
  for (const area of floorAreasOf(sheet)) {
    const box = areaBox(sheet, area);
    const here = areaOfFloorArea(sheet, area);
    if (!here || box.widthIn * box.heightIn >= size || !insideOutline(point, here.points)) continue;
    best = here;
    size = box.widthIn * box.heightIn;
  }
  return best;
}

/** The ids of the Devices placed inside the area, on its Sheet. */
export function devicesInArea(devices: readonly Device[], area: PlanArea): Set<string> {
  const inside = new Set<string>();
  if (area.points.length < 3) return inside;
  for (const device of devices) {
    const p = device.placement;
    if (p.kind === "placed" && p.sheetId === area.sheetId && insideOutline(p, area.points)) inside.add(device.id);
  }
  return inside;
}

/** The part of a schedule's grid view that says which Devices each row reads (schedule-grid-map.ts GridView). */
export type AreaRowsView = {
  readonly ids: readonly string[];
  readonly targets?: ReadonlyMap<string, { readonly deviceIds: readonly string[] }>;
  readonly picks?: ReadonlyMap<string, string>;
};

/** The Devices a row reads: a model schedule's row lists them; a Device schedule's row is its Device ("id#2" too). */
export function rowDeviceIds(view: AreaRowsView, rowId: string): string[] {
  const listed = view.targets?.get(rowId)?.deviceIds ?? [];
  if (listed.length > 0) return [...listed];
  const picked = view.picks?.get(rowId);
  if (picked) return [picked];
  if (view.targets || view.picks) return [];
  const own = rowId.split("#")[0] ?? "";
  return own ? [own] : [];
}

/**
 * The rows that stay with the area on: a row stays when any Device it reads is inside. A row that reads
 * no Device (a total, a Cable Type) goes, since nothing ties it to the area.
 */
export function rowsInArea(view: AreaRowsView, inside: ReadonlySet<string>): Set<string> {
  const kept = new Set<string>();
  for (const id of view.ids) {
    if (rowDeviceIds(view, id).some((device) => inside.has(device))) kept.add(id);
  }
  return kept;
}

/**
 * The tables an area filters: every table whose rows are Devices. A custom table, the Labor table and
 * the Cable Types table read no Device, so an area cannot pick their rows.
 */
export function areaFiltersKind(kind: string): boolean {
  return !kind.startsWith("custom:") && kind !== "labor" && kind !== "cableTypes";
}
