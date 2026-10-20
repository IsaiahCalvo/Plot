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
import { isLayerHidden } from "./layers.ts";
import { deviceBox, geomSegments, rectCorners, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { curveSnapCandidates, deferredTangentAt, isSnapKindOn } from "./snap-curves.ts";

export const SNAP_KINDS = ["endpoint", "midpoint", "center", "intersection", "quadrant", "perpendicular", "tangent", "nearest"] as const;
export type SnapKind = (typeof SNAP_KINDS)[number];

export type SnapHit = {
  readonly kind: SnapKind;
  readonly point: Point;
  readonly distance: number;
  /** A deferred tangent (snap-curves.ts): the Circle the point slides on until the Line's other end is known. */
  readonly tangentTo?: { readonly cx: number; readonly cy: number; readonly r: number };
};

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
  intersection: 3,
  quadrant: 4,
  perpendicular: 5,
  tangent: 6,
  nearest: 7,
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

export function geometryForSnap(input: { sheet: Sheet; devices: readonly Device[] }): {
  endpoints: Point[];
  midpoints: Point[];
  centers: Point[];
  segments: SnapSegment[];
  circles: SnapCircle[];
} {
  const endpoints: Point[] = [];
  const midpoints: Point[] = [];
  const centers: Point[] = [];
  const segments: SnapSegment[] = [];
  const circles: SnapCircle[] = [];

  for (const shape of input.sheet.shapes) {
    if (isLayerHidden(input.sheet.layerStates, shape.layerId)) {
      continue;
    }
    collectShape(shape, endpoints, midpoints, centers, segments, circles);
  }
  for (const device of input.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== input.sheet.id) {
      continue;
    }
    if (isLayerHidden(input.sheet.layerStates, device.layerId)) {
      continue;
    }
    const box = deviceBox(device.placement);
    const segs = boxSegments(box);
    segments.push(...segs);
    endpoints.push(...segs.flatMap((seg) => [seg.a]));
    midpoints.push(...segs.map((seg) => midpoint(seg.a, seg.b)));
    centers.push({ xIn: device.placement.xIn, yIn: device.placement.yIn });
  }

  return {
    endpoints: uniquePoints(endpoints),
    midpoints: uniquePoints(midpoints),
    centers: uniquePoints(centers),
    segments,
    circles,
  };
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

/**
 * How Devices take part. `all`: like any geometry. `last`: only when no
 * drawn geometry is in reach, so a corner lands on a Wall end before a camera.
 * `none`: never (the Wall command: a room must not bend toward a Device).
 */
export type DeviceSnap = "all" | "last" | "none";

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
  const mode = input.deviceSnap ?? "all";
  let hits = mode === "all" ? snapHits(input, geometryForSnap(input)) : snapHits(input, geometryForSnap({ sheet: input.sheet, devices: [] }));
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
  geom: ReturnType<typeof geometryForSnap>,
): SnapHit[] {
  const aperture = apertureInches(input.zoom ?? 1);
  const hits: SnapHit[] = [];
  const axis = input.axis ?? null;

  // With an axis locked, only snaps on that axis count, so a square room stays square.
  const consider = (kind: SnapKind, point: Point): void => {
    const dist = distance(input.cursor, point);
    if (dist <= aperture && isSnapKindOn(kind) && (!axis || offAxis(axis, point) <= AXIS_SNAP_TOLERANCE_IN)) {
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

  for (let i = 0; i < geom.segments.length; i += 1) {
    const left = geom.segments[i];
    if (!left) {
      continue;
    }
    for (let j = i + 1; j < geom.segments.length; j += 1) {
      const right = geom.segments[j];
      if (!right) {
        continue;
      }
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
  const deferred = input.deferTangent && !input.from && isSnapKindOn("tangent") ? deferredTangentAt(geom.circles, input.cursor, aperture) : null;

  for (const seg of geom.segments) {
    consider("nearest", projectOnSegment(input.cursor, seg.a, seg.b).point);
  }
  for (const circle of geom.circles) {
    const on =
      circle.startRad !== undefined && circle.endRad !== undefined
        ? nearestOnArc(input.cursor, circle.cx, circle.cy, circle.r, circle.startRad, circle.endRad)
        : nearestOnCircle(input.cursor, circle.cx, circle.cy, circle.r);
    consider("nearest", on);
  }

  hits.sort((left, right) => PRIORITY[left.kind] - PRIORITY[right.kind] || left.distance - right.distance);
  // A deferred tangent outranks only Nearest, as AutoCAD's does.
  if (deferred) {
    const at = hits.findIndex((hit) => hit.kind === "nearest");
    hits.splice(at < 0 ? hits.length : at, 0, { kind: "tangent", point: deferred.point, distance: distance(deferred.point, input.cursor), tangentTo: deferred.circle });
  }
  return hits;
}
