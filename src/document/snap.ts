import { ellipseCenter, ellipseQuadrants, isEllipse } from "./ellipse.ts";
import type { Device } from "./device.ts";
import {
  angleContains,
  circleLineIntersections,
  distance,
  midpoint,
  nearestOnArc,
  nearestOnCircle,
  perpendicularFoot,
  projectOnSegment,
  segmentsIntersect,
  SNAP_APERTURE_PX,
  uniquePoints,
  type Point,
} from "./geom.ts";
import { isLayerHidden, layerWalkOver, isDeviceHidden } from "./layers.ts";
import { deviceBox, geomSegments, rectCorners, type Shape } from "./shapes.ts";
import { bulgeArc, hasArcs, polylinePath, polySegments, segMidpoint } from "./polyline-arcs.ts";
import type { Sheet } from "./sheet.ts";
import { curveSnapCandidates, deferredTangentAt, isSnapKindOn } from "./snap-curves.ts";
import { planLinesNear, type PlanSnapGeom, type PlanVectors } from "./underlay-vectors.ts";
import type { Underlay } from "./underlay.ts";

/**
 * AutoCAD's object snaps (Autodesk Help, "Object Snap Tab (Drafting Settings Dialog Box)"). Extension and
 * Parallel are guides, not marks: snap-tracking.ts draws them from what the pointer rested on.
 */
export const SNAP_KINDS = ["endpoint", "midpoint", "center", "gcenter", "intersection", "apparent", "quadrant", "perpendicular", "tangent", "nearest", "extension", "parallel"] as const;
export type SnapKind = (typeof SNAP_KINDS)[number];

export type SnapHit = {
  readonly kind: SnapKind;
  readonly point: Point;
  readonly distance: number;
  /** A deferred tangent (snap-curves.ts): the Circle the point slides on until the Line's other end is known. */
  readonly tangentTo?: { readonly cx: number; readonly cy: number; readonly r: number };
  /** An Endpoint that ends a line: the ways its line runs on past it, for Extension. */
  readonly ext?: readonly Point[];
};

/** The end of a line or open polyline, and the unit way the line would run on past it. */
export type SnapEnd = { readonly at: Point; readonly dir: Point };

export type SnapSegment = {
  readonly a: Point;
  readonly b: Point;
};

export type SnapCircle = {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly startRad?: number;
  readonly endRad?: number;
};

const PRIORITY: { readonly [Kind in SnapKind]: number } = {
  endpoint: 0,
  midpoint: 1,
  center: 2,
  gcenter: 3,
  intersection: 4,
  apparent: 5,
  quadrant: 6,
  perpendicular: 7,
  tangent: 8,
  nearest: 9,
  extension: 10,
  parallel: 11,
};

export function apertureInches(zoom: number, pixels = SNAP_APERTURE_PX): number {
  return pixels / (96 * Math.max(zoom, 0.04));
}

export function boxSegments(box: { xIn: number; yIn: number; widthIn: number; heightIn: number }): SnapSegment[] {
  const corners = rectCorners(
    { xIn: box.xIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
  );
  return [
    { a: corners[0], b: corners[1] },
    { a: corners[1], b: corners[2] },
    { a: corners[2], b: corners[3] },
    { a: corners[3], b: corners[0] },
  ];
}

/** What there is to snap to on a page. Kept and shared between looks: nobody writes into it. */
export type SnapGeometry = {
  readonly endpoints: readonly Point[];
  readonly midpoints: readonly Point[];
  readonly centers: readonly Point[];
  readonly gcenters: readonly Point[];
  readonly ends: readonly SnapEnd[];
  readonly segments: readonly SnapSegment[];
  readonly circles: readonly SnapCircle[];
  /** The straight edges of drawn marks only (no Device boxes, no cut curves): Apparent intersection extends these. */
  readonly straight: readonly SnapSegment[];
  /** The four ends of an Ellipse's axes; a Circle's come from `circles`. */
  readonly quadrants: readonly Point[];
};

type SnapParts = { [Part in keyof SnapGeometry]: SnapGeometry[Part][number][] };
const noParts = (): SnapParts => ({ endpoints: [], midpoints: [], centers: [], gcenters: [], ends: [], segments: [], circles: [], straight: [], quadrants: [] });

/** One mark's own part, kept: a mark is never changed in place. Null when there is nothing on it to snap to. */
const shapeParts = new WeakMap<Shape, SnapParts | null>();

function partsOfShape(shape: Shape): SnapParts | null {
  const kept = shapeParts.get(shape);
  if (kept !== undefined) return kept;
  let parts: SnapParts | null = null;
  // Nothing to see, nothing to snap to: a Wipeout in the plan's own color, and the box of Text that has no
  // border (hub, 2026-11-10: a click on a building corner landed 0.29 in off, on a retyped room name's box).
  if (!unseenEdges(shape)) {
    parts = noParts();
    collectShape(shape, parts.endpoints, parts.midpoints, parts.centers, parts.segments, parts.circles);
    const gc = geometricCenter(shape);
    if (gc) parts.gcenters.push(gc);
    if (isEllipse(shape.geom)) parts.quadrants.push(...ellipseQuadrants(shape.geom));
    parts.ends.push(...lineEnds(shape));
    if (hasStraightEdges(shape)) for (const [a, b] of straightEdges(shape)) parts.straight.push({ a, b });
  }
  shapeParts.set(shape, parts);
  return parts;
}

/**
 * A page's answer, kept until its marks, its layers or its Devices change. A pointer asks for it on every
 * move: worked out each time, 1,500 marks took half a second a move (Survey's marks round, 2026-12-30).
 */
type KeptSnap = { readonly layerStates: Sheet["layerStates"]; readonly walk: object | null; readonly devices: readonly Device[] | null; readonly sheetId: string; readonly geom: SnapGeometry };
const pageSnaps = new WeakMap<readonly Shape[], KeptSnap[]>();
/** With the Devices and without them, for the page as it is and as a drag has it. */
const PAGE_SNAPS = 4;

export function geometryForSnap(input: { sheet: Sheet; devices: readonly Device[] }): SnapGeometry {
  const { sheet } = input;
  const devices = input.devices.length > 0 ? input.devices : null;
  // A Layer Walk hides Layers without changing the page's settings.
  const walk = layerWalkOver(sheet.layerStates);
  const kept = pageSnaps.get(sheet.shapes) ?? [];
  const found = kept.find((one) => one.layerStates === sheet.layerStates && one.walk === walk && one.devices === devices && one.sheetId === sheet.id);
  if (found) return found.geom;
  const geom = readSnap(sheet, devices ?? []);
  pageSnaps.set(sheet.shapes, [{ layerStates: sheet.layerStates, walk, devices, sheetId: sheet.id, geom }, ...kept].slice(0, PAGE_SNAPS));
  return geom;
}

function readSnap(sheet: Sheet, devices: readonly Device[]): SnapGeometry {
  const all = noParts();
  for (const shape of sheet.shapes) {
    if (isLayerHidden(sheet.layerStates, shape.layerId)) {
      continue;
    }
    const parts = partsOfShape(shape);
    if (!parts) continue;
    // One by one: a page can hold more points than one call takes.
    for (const part of Object.keys(all) as (keyof SnapParts)[]) for (const one of parts[part]) (all[part] as unknown[]).push(one);
  }
  for (const device of devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) {
      continue;
    }
    if (isDeviceHidden(sheet.layerStates, device)) {
      continue;
    }
    const segs = boxSegments(deviceBox(device.placement));
    all.segments.push(...segs);
    all.endpoints.push(...segs.flatMap((seg) => [seg.a]));
    all.midpoints.push(...segs.map((seg) => midpoint(seg.a, seg.b)));
    all.centers.push({ xIn: device.placement.xIn, yIn: device.placement.yIn });
  }
  return {
    ...all,
    endpoints: uniquePoints(all.endpoints),
    midpoints: uniquePoints(all.midpoints),
    centers: uniquePoints(all.centers),
    gcenters: uniquePoints(all.gcenters),
  };
}

/** Marks drawn with straight edges, whose edges mean something extended (a curve's cut pieces do not). */
function hasStraightEdges(shape: Shape): boolean {
  const geom = shape.geom;
  if (geom.kind === "polyline") return geom.region !== "hatch";
  return geom.kind === "line" || geom.kind === "arrow" || geom.kind === "wall" || geom.kind === "divider" || geom.kind === "matchline" || geom.kind === "rectangle" || geom.kind === "zone";
}

/** Whether a Shape's edges are not drawn: snapping to them pulls to a spot he cannot see. */
export function unseenEdges(shape: Shape): boolean {
  if (shape.wipeout) {
    const fill = shape.fill;
    return !(fill?.kind === "solid" && fill.color.toLowerCase() !== "#ffffff");
  }
  return shape.geom.kind === "text" && shape.geom.background !== "border";
}

/** A Shape's straight edges; a Polyline's arc segments are left out. */
function straightEdges(shape: Shape): [Point, Point][] {
  const geom = shape.geom;
  if (geom.kind !== "polyline" || !hasArcs(geom)) return geomSegments(geom);
  return polySegments(geom).filter((seg) => seg.bulge === 0).map((seg): [Point, Point] => [seg.a, seg.b]);
}

function collectShape(
  shape: Shape,
  endpoints: Point[],
  midpoints: Point[],
  centers: Point[],
  segments: SnapSegment[],
  circles: SnapCircle[],
): void {
  const geom = shape.geom;
  // A Dimension states a length; it is not something to draw from or link to.
  // A hatch region's edge is the lines it filled, which snap on their own.
  if (geom.kind === "dimension" || (geom.kind === "polyline" && geom.region === "hatch")) {
    return;
  }
  if (geom.kind === "circle") {
    centers.push({ xIn: geom.cx, yIn: geom.cy });
    circles.push({ cx: geom.cx, cy: geom.cy, r: geom.r });
    return;
  }
  if (geom.kind === "polyline" && hasArcs(geom)) {
    // Arc segments snap as arcs: their ends, their middle, their center, and Nearest and Tangent on the curve.
    for (const seg of polySegments(geom)) {
      endpoints.push(seg.a, seg.b);
      midpoints.push(segMidpoint(seg.a, seg.b, seg.bulge));
      const arc = bulgeArc(seg.a, seg.b, seg.bulge);
      if (!arc) {
        segments.push({ a: seg.a, b: seg.b });
        continue;
      }
      centers.push({ xIn: arc.cx, yIn: arc.cy });
      circles.push({ cx: arc.cx, cy: arc.cy, r: arc.r, startRad: arc.startRad, endRad: arc.endRad });
    }
    return;
  }
  if (geom.kind === "arc") {
    centers.push({ xIn: geom.cx, yIn: geom.cy });
    const start = {
      xIn: geom.cx + Math.cos(geom.startRad) * geom.r,
      yIn: geom.cy + Math.sin(geom.startRad) * geom.r,
    };
    const end = {
      xIn: geom.cx + Math.cos(geom.endRad) * geom.r,
      yIn: geom.cy + Math.sin(geom.endRad) * geom.r,
    };
    endpoints.push(start, end);
    circles.push({ cx: geom.cx, cy: geom.cy, r: geom.r, startRad: geom.startRad, endRad: geom.endRad });
    return;
  }
  const segs = geomSegments(geom);
  if (isEllipse(geom)) {
    // Its chords are not sides: only its middle and its edge snap, and its four quadrants (geometryForSnap).
    centers.push(ellipseCenter(geom));
    for (const [a, b] of segs) segments.push({ a, b });
    return;
  }
  for (const [a, b] of segs) {
    segments.push({ a, b });
    endpoints.push(a, b);
    midpoints.push(midpoint(a, b));
  }
  if (geom.kind === "rectangle") {
    centers.push({
      xIn: (geom.a.xIn + geom.b.xIn) / 2,
      yIn: (geom.a.yIn + geom.b.yIn) / 2,
    });
  }
}

/** The centroid of a closed region's area (shoelace); null when it has none. */
export function ringCentroid(ring: readonly Point[]): Point | null {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const cross = a.xIn * b.yIn - b.xIn * a.yIn;
    area += cross;
    cx += (a.xIn + b.xIn) * cross;
    cy += (a.yIn + b.yIn) * cross;
  }
  if (Math.abs(area) < 1e-12) return null;
  return { xIn: cx / (3 * area), yIn: cy / (3 * area) };
}

/**
 * Geometric Center: "Snaps to the centroid of any closed polylines and splines" (Autodesk Help).
 * Plot's closed outlines are closed Polylines, closed Splines (curves that end where they start)
 * and Revision clouds (AutoCAD's are polylines). A Rectangle keeps its own Center mark.
 */
export function geometricCenter(shape: Shape): Point | null {
  const geom = shape.geom;
  if (geom.kind === "polyline" && geom.closed && geom.region !== "hatch" && geom.points.length >= 3) return ringCentroid(polylinePath(geom));
  if (geom.kind === "curve" && !isEllipse(geom) && geom.cubics.length > 0 && distance(geom.cubics[0]!.p0, geom.cubics.at(-1)!.p1) < 1e-6) {
    return ringCentroid(geomSegments(geom).map(([a]) => a));
  }
  if (geom.kind === "cloud") return ringCentroid(geomSegments(geom).map(([a]) => a));
  return null;
}

/**
 * Extension: "a temporary extension line ... when you pass the cursor over the endpoint of objects"
 * (Autodesk Help). Plot runs it from the ends of Lines, Walls and open Polylines; an Arc's
 * extension arc is left out, as Plot's guides are straight.
 */
export function lineEnds(shape: Shape): SnapEnd[] {
  const geom = shape.geom;
  let first: [Point, Point] | null = null;
  let last: [Point, Point] | null = null;
  if (geom.kind === "line" || geom.kind === "arrow" || geom.kind === "wall" || geom.kind === "divider" || geom.kind === "matchline" || (geom.kind === "polyline" && !geom.closed && geom.region !== "hatch")) {
    const segs = geomSegments(geom);
    first = segs[0] ?? null;
    last = segs.at(-1) ?? null;
  }
  const out: SnapEnd[] = [];
  const away = (from: Point, to: Point): void => {
    const len = distance(from, to);
    if (len > 1e-9) out.push({ at: to, dir: { xIn: (to.xIn - from.xIn) / len, yIn: (to.yIn - from.yIn) / len } });
  };
  if (first) away(first[1], first[0]);
  if (last) away(last[0], last[1]);
  return out;
}

/** The drawn line under the pointer, for Parallel to take its angle from. */
export function lineUnder(segments: readonly SnapSegment[], cursor: Point, aperture: number): SnapSegment | null {
  let best: { seg: SnapSegment; d: number } | null = null;
  for (const seg of segments) {
    if (distance(seg.a, seg.b) < 1e-9) continue;
    const d = distance(cursor, projectOnSegment(cursor, seg.a, seg.b).point);
    if (d <= aperture && (!best || d < best.d)) best = { seg, d };
  }
  return best?.seg ?? null;
}

/**
 * How Devices take part. `all`: like any geometry. `last`: only when no
 * drawn geometry is in reach, so a corner lands on a Wall end before a camera.
 * `none`: never (the Wall command: a room must not bend toward a Device).
 */
export type DeviceSnap = "all" | "last" | "none";

/**
 * A single object snap (Autodesk Help, "Object Snaps (Command Modifier)"): typed or picked at a point
 * prompt, it "applies only to the next point you specify". Only its kind counts then, running snaps or
 * not; None turns snaps off for that point.
 */
export type SnapOverride = SnapKind | "none";
let override: SnapOverride | null = null;

export function snapOverride(): SnapOverride | null {
  return override;
}

export function setSnapOverride(next: SnapOverride | null): void {
  override = next;
}

/** Whether the kind counts for this point: the override alone while one is set, else his running snaps. */
function kindCounts(kind: SnapKind): boolean {
  return override ? override === kind : isSnapKindOn(kind);
}

/**
 * The floor plan's own lines (underlay-vectors.ts), read in the browser and handed in by
 * `sheet/underlay-vector-cache.ts`: null while a page is still being read, or for a scan.
 */
export type PlanLineSource = (sheet: Sheet) => { readonly vectors: PlanVectors; readonly underlay: Underlay } | null;
let planSource: PlanLineSource | null = null;

export function setPlanLineSource(source: PlanLineSource | null): void {
  planSource = source;
}

/** The "Floor plan lines" switch in the Snap menu; kept with the snap marks he turned off. */
export const PLAN_SNAP_KIND = "plan";

/** The floor plan's read lines and its Underlay, whatever the snap switch says: null for a scan, a hidden plan, or one still being read. */
export function planLinesFor(sheet: Sheet): { readonly vectors: PlanVectors; readonly underlay: Underlay } | null {
  const underlay = sheet.viewport.underlay;
  if (!planSource || !underlay || underlay.source.kind !== "pdf" || isLayerHidden(sheet.layerStates, underlay.layerId)) return null;
  const found = planSource(sheet);
  return found && found.underlay.source === underlay.source ? { vectors: found.vectors, underlay } : null;
}

function planGeomFor(sheet: Sheet, cursor: Point, aperture: number): PlanSnapGeom | null {
  if (!isSnapKindOn(PLAN_SNAP_KIND)) return null;
  const found = planLinesFor(sheet);
  return found ? planLinesNear(found.vectors, found.underlay, cursor, aperture) : null;
}

/** A locked direction: the new segment runs from `from` along `angleRad`. */
export type SnapAxis = { readonly from: Point; readonly angleRad: number };

/** Paper inches a snap may sit off a locked axis and still count as on it. */
export const AXIS_SNAP_TOLERANCE_IN = 0.004;

export function snapPoint(input: {
  cursor: Point;
  sheet: Sheet;
  devices: readonly Device[];
  from?: Point | null;
  zoom?: number;
  includeUnderlay?: boolean;
  deviceSnap?: DeviceSnap;
  axis?: SnapAxis | null;
  /** A Line's first click may land as a deferred tangent on a Circle or Arc (snap-curves.ts). */
  deferTangent?: boolean;
}): SnapHit | null {
  if (input.includeUnderlay) {
    throw new Error("Snap does not land on Underlay pixels");
  }
  if (override === "none") return cycled([]);
  const mode = input.deviceSnap ?? "all";
  const plan = planGeomFor(input.sheet, input.cursor, apertureInches(input.zoom ?? 1));
  let hits = mode === "all" ? snapHits(input, geometryForSnap(input), plan) : snapHits(input, geometryForSnap({ sheet: input.sheet, devices: [] }), plan);
  if (hits.length === 0 && mode === "last") hits = snapHits(input, geometryForSnap({ sheet: { ...input.sheet, shapes: [] }, devices: input.devices }));
  return cycled(hits);
}

/**
 * AutoCAD's Tab at a point prompt: "Tab cycles candidates when several snaps"
 * are in reach (docs/research/autocad-zoom-select-draw.md, OSNAP). Plot keeps
 * one count of Tab presses for the spot under the cursor; moving to where a
 * different set of snaps is in reach starts over at the best one.
 */
const cycle = { key: "", skip: 0, count: 0 };

function cycled(hits: readonly SnapHit[]): SnapHit | null {
  const distinct: SnapHit[] = [];
  for (const hit of hits) {
    if (!distinct.some((one) => distance(one.point, hit.point) < 1e-6)) distinct.push(hit);
  }
  // Nearest slides with every pointer move, so only the fixed snaps name the spot.
  const key = distinct.filter((hit) => hit.kind !== "nearest").map((hit) => `${hit.kind}:${hit.point.xIn.toFixed(4)},${hit.point.yIn.toFixed(4)}`).join("|");
  if (key !== cycle.key) {
    cycle.key = key;
    cycle.skip = 0;
  }
  cycle.count = distinct.length;
  return distinct.length === 0 ? null : distinct[cycle.skip % distinct.length]!;
}

/** How many distinct snaps the last look found in reach. */
export function snapChoices(): number {
  return cycle.count;
}

/** Tab: the next snap in reach. False when there is only one, so Tab keeps its other jobs. */
export function cycleSnap(): boolean {
  if (cycle.count < 2) return false;
  cycle.skip += 1;
  return true;
}

function offAxis(axis: SnapAxis, point: Point): number {
  const dx = Math.cos(axis.angleRad);
  const dy = Math.sin(axis.angleRad);
  return Math.abs((point.xIn - axis.from.xIn) * dy - (point.yIn - axis.from.yIn) * dx);
}

/** Where the axis line crosses a segment, if it does. */
function axisCrossing(axis: SnapAxis, seg: SnapSegment): Point | null {
  const far = 1e4;
  const b = { xIn: axis.from.xIn + Math.cos(axis.angleRad) * far, yIn: axis.from.yIn + Math.sin(axis.angleRad) * far };
  const a = { xIn: axis.from.xIn - Math.cos(axis.angleRad) * far, yIn: axis.from.yIn - Math.sin(axis.angleRad) * far };
  return segmentsIntersect(a, b, seg.a, seg.b);
}

/** Every snap in reach, best first. */
function snapHits(
  input: { cursor: Point; from?: Point | null; zoom?: number; axis?: SnapAxis | null; deferTangent?: boolean },
  geom: SnapGeometry,
  plan: PlanSnapGeom | null = null,
): SnapHit[] {
  const aperture = apertureInches(input.zoom ?? 1);
  const hits: SnapHit[] = [];
  const axis = input.axis ?? null;

  // With an axis locked, only snaps on that axis count, so a square room stays square.
  const consider = (kind: SnapKind, point: Point): void => {
    const dist = distance(input.cursor, point);
    if (dist <= aperture && kindCounts(kind) && (!axis || offAxis(axis, point) <= AXIS_SNAP_TOLERANCE_IN)) {
      hits.push({ kind, point, distance: dist });
    }
  };
  if (axis) {
    for (const seg of geom.segments) {
      const cross = axisCrossing(axis, seg);
      if (cross) {
        consider("intersection", cross);
      }
    }
  }

  for (const point of geom.endpoints) {
    consider("endpoint", point);
  }
  for (const point of geom.midpoints) {
    consider("midpoint", point);
  }
  for (const point of geom.centers) {
    consider("center", point);
  }
  for (const point of geom.gcenters) {
    consider("gcenter", point);
  }

  // Two edges can only cross in reach of the pointer when both run through it.
  const near = edgesInReach(geom.segments, input.cursor, aperture);
  const crossing = nearestEdges(near, input.cursor);
  for (let i = 0; i < crossing.length; i += 1) {
    const left = crossing[i]!;
    for (let j = i + 1; j < crossing.length; j += 1) {
      const right = crossing[j]!;
      const hit = segmentsIntersect(left.a, left.b, right.a, right.b);
      if (hit) {
        consider("intersection", hit);
      }
    }
    for (const circle of geom.circles) {
      for (const hit of circleLineIntersections(circle.cx, circle.cy, circle.r, left.a, left.b)) {
        if (circle.startRad !== undefined && circle.endRad !== undefined) {
          const rad = Math.atan2(hit.yIn - circle.cy, hit.xIn - circle.cx);
          if (!angleContains(circle.startRad, circle.endRad, rad)) {
            continue;
          }
        }
        consider("intersection", hit);
      }
    }
  }

  if (kindCounts("apparent")) apparentHits(geom.straight, input.cursor, aperture, consider);

  if (input.from) {
    for (const seg of geom.segments) {
      const foot = perpendicularFoot(input.from, seg.a, seg.b);
      if (foot) {
        consider("perpendicular", foot);
      }
    }
  }

  // Quadrant and Tangent live in snap-curves.ts.
  curveSnapCandidates(geom.circles, input.from ?? null, consider);
  for (const point of geom.quadrants) consider("quadrant", point);
  const deferred = input.deferTangent && !input.from && kindCounts("tangent") ? deferredTangentAt(geom.circles, input.cursor, aperture) : null;

  for (const seg of crossing) {
    consider("nearest", projectOnSegment(input.cursor, seg.a, seg.b).point);
  }
  for (const circle of geom.circles) {
    const on =
      circle.startRad !== undefined && circle.endRad !== undefined
        ? nearestOnArc(input.cursor, circle.cx, circle.cy, circle.r, circle.startRad, circle.endRad)
        : nearestOnCircle(input.cursor, circle.cx, circle.cy, circle.r);
    consider("nearest", on);
  }

  if (plan) planHits(plan, crossing, input, aperture, axis, consider);

  hits.sort((left, right) => PRIORITY[left.kind] - PRIORITY[right.kind] || left.distance - right.distance);
  // A corner left open has both line ends in reach too: pointing right at where the lines would meet
  // (closer than any of them) takes the Apparent intersection, as AutoCAD takes the nearest mark.
  const app = hits.findIndex((hit) => hit.kind === "apparent");
  if (app > 0 && hits.slice(0, app).every((hit) => hit.distance > hits[app]!.distance)) hits.unshift(...hits.splice(app, 1));
  // An Endpoint that ends a line carries the ways it runs on, so resting there starts an Extension.
  for (let i = 0; i < hits.length; i += 1) {
    const hit = hits[i]!;
    if (hit.kind !== "endpoint") continue;
    const ext = geom.ends.filter((end) => distance(end.at, hit.point) < 1e-6).map((end) => end.dir);
    if (ext.length > 0) hits[i] = { ...hit, ext };
  }
  // A deferred tangent outranks only Nearest, as AutoCAD's does.
  if (deferred) {
    const at = hits.findIndex((hit) => hit.kind === "nearest");
    hits.splice(at < 0 ? hits.length : at, 0, { kind: "tangent", point: deferred.point, distance: distance(deferred.point, input.cursor), tangentTo: deferred.circle });
  }
  return hits;
}

/** The most drawn edges in reach that are paired up for their crossings: the nearest ones, whose crossings are nearest too. */
const CROSSING_NEAR = 64;

function edgesInReach(segments: readonly SnapSegment[], cursor: Point, aperture: number): SnapSegment[] {
  const { xIn, yIn } = cursor;
  return segments.filter(({ a, b }) =>
    Math.min(a.xIn, b.xIn) - aperture <= xIn && Math.max(a.xIn, b.xIn) + aperture >= xIn &&
    Math.min(a.yIn, b.yIn) - aperture <= yIn && Math.max(a.yIn, b.yIn) + aperture >= yIn &&
    distance(cursor, projectOnSegment(cursor, a, b).point) <= aperture);
}

function nearestEdges(near: readonly SnapSegment[], cursor: Point): readonly SnapSegment[] {
  if (near.length <= CROSSING_NEAR) return near;
  return near
    .map((seg) => ({ seg, d: distance(cursor, projectOnSegment(cursor, seg.a, seg.b).point) }))
    .sort((one, two) => one.d - two.d)
    .slice(0, CROSSING_NEAR)
    .map((one) => one.seg);
}

/** The most drawn edges near the pointer that Apparent intersection pairs up. */
const APPARENT_NEAR = 48;

/**
 * Apparent intersection: where two drawn lines near the pointer would cross if they ran on, though
 * they stop short of each other (a corner left open, a wall that ends before the next).
 * Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0:
 * crates/engine/src/snap.rs, `mode::APP` in `osnap_with_neighborhood` (lines only; Plot's guides are straight).
 * In plan view a crossing that looks like one is a real one, which Intersection already takes.
 */
export function apparentHits(straight: readonly SnapSegment[], cursor: Point, aperture: number, consider: (kind: SnapKind, point: Point) => void): void {
  const near: SnapSegment[] = [];
  for (const seg of straight) {
    if (distance(seg.a, seg.b) > 1e-9 && distance(cursor, projectOnSegment(cursor, seg.a, seg.b).point) <= aperture) near.push(seg);
    if (near.length >= APPARENT_NEAR) break;
  }
  for (let i = 0; i < near.length; i += 1) {
    for (let j = i + 1; j < near.length; j += 1) {
      const a = near[i]!;
      const b = near[j]!;
      // Lines that really cross (or meet at a corner) are Intersection's.
      if (segmentsIntersect(a.a, a.b, b.a, b.b)) continue;
      const x = lineCross(a, b);
      if (x && distance(x, cursor) <= aperture) consider("apparent", x);
    }
  }
}

/** Where the lines through two segments cross; null when they run parallel. */
function lineCross(a: SnapSegment, b: SnapSegment): Point | null {
  const ux = a.b.xIn - a.a.xIn;
  const uy = a.b.yIn - a.a.yIn;
  const vx = b.b.xIn - b.a.xIn;
  const vy = b.b.yIn - b.a.yIn;
  const den = ux * vy - uy * vx;
  // Nearly parallel lines meet far off, past any aperture, or not at all.
  if (Math.abs(den) <= 1e-12 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) return null;
  const t = ((b.a.xIn - a.a.xIn) * vy - (b.a.yIn - a.a.yIn) * vx) / den;
  const x = { xIn: a.a.xIn + ux * t, yIn: a.a.yIn + uy * t };
  return Number.isFinite(x.xIn) && Number.isFinite(x.yIn) ? x : null;
}

/**
 * The floor plan's lines under the pointer: their ends, middles, crossings (with each other and with
 * what he drew), feet and nearest points. Only the few pieces in reach take part, so a 100,000-line
 * architect's set costs a pointer move no more than a small drawing does.
 */
function planHits(
  plan: PlanSnapGeom,
  /** The drawn edges in reach. */
  near: readonly SnapSegment[],
  input: { cursor: Point; from?: Point | null },
  aperture: number,
  axis: SnapAxis | null,
  consider: (kind: SnapKind, point: Point) => void,
): void {
  for (const point of plan.endpoints) consider("endpoint", point);
  for (const point of plan.midpoints) consider("midpoint", point);
  for (let i = 0; i < plan.segments.length; i += 1) {
    const left = plan.segments[i]!;
    for (let j = i + 1; j < plan.segments.length; j += 1) {
      const right = plan.segments[j]!;
      const hit = segmentsIntersect(left.a, left.b, right.a, right.b);
      if (hit) consider("intersection", hit);
    }
    for (const right of near) {
      const hit = segmentsIntersect(left.a, left.b, right.a, right.b);
      if (hit) consider("intersection", hit);
    }
    if (axis) {
      const cross = axisCrossing(axis, left);
      if (cross) consider("intersection", cross);
    }
    if (input.from) {
      const foot = perpendicularFoot(input.from, left.a, left.b);
      if (foot) consider("perpendicular", foot);
    }
    consider("nearest", projectOnSegment(input.cursor, left.a, left.b).point);
  }
}
