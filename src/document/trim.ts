import { ellipseRing, isEllipse } from "./ellipse.ts";
import {
  angleContains,
  circleLineIntersections,
  distance,
  MIN_SEGMENT_IN,
  normalizeAngle,
  pointOnCircle,
  projectOnSegment,
  segmentsIntersect,
  sweepCcw,
  type Point,
} from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { fitCubics, flattenCubics } from "./ink.ts";
import {
  defaultHeads,
  geomSegments,
  type ArcGeom,
  type CircleGeom,
  type Shape,
  type ShapeGeom,
} from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

export function isTrimmableKind(kind: ShapeGeom["kind"]): boolean {
  return (
    kind === "line" ||
    kind === "arrow" ||
    kind === "polyline" ||
    kind === "rectangle" ||
    kind === "circle" ||
    kind === "arc" ||
    kind === "curve" ||
    kind === "cloud"
  );
}

function refuseLocked(sheet: Sheet): void {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers to trim.");
  }
}

type CutterCircle = {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly startRad?: number;
  readonly endRad?: number;
};

function cuttersOf(shape: Shape): { segments: [Point, Point][]; circles: CutterCircle[] } {
  const geom = shape.geom;
  if (geom.kind === "circle") {
    return { segments: [], circles: [{ cx: geom.cx, cy: geom.cy, r: geom.r }] };
  }
  if (geom.kind === "arc") {
    return {
      segments: [],
      circles: [{ cx: geom.cx, cy: geom.cy, r: geom.r, startRad: geom.startRad, endRad: geom.endRad }],
    };
  }
  return { segments: geomSegments(geom), circles: [] };
}

function onCutterCircle(point: Point, circle: CutterCircle): boolean {
  if (Math.abs(distance(point, { xIn: circle.cx, yIn: circle.cy }) - circle.r) > 0.04) {
    return false;
  }
  if (circle.startRad === undefined || circle.endRad === undefined) {
    return true;
  }
  return angleContains(circle.startRad, circle.endRad, Math.atan2(point.yIn - circle.cy, point.xIn - circle.cx));
}

function intersectionsOnSegment(a: Point, b: Point, others: readonly Shape[]): Point[] {
  const hits: Point[] = [];
  for (const other of others) {
    const cutter = cuttersOf(other);
    for (const [c, d] of cutter.segments) {
      const hit = segmentsIntersect(a, b, c, d);
      if (hit) {
        hits.push(hit);
      }
    }
    for (const circle of cutter.circles) {
      for (const hit of circleLineIntersections(circle.cx, circle.cy, circle.r, a, b)) {
        if (onCutterCircle(hit, circle)) {
          hits.push(hit);
        }
      }
    }
  }
  return hits;
}

function uniqueAlong(points: readonly Point[], tol = 0.02): Point[] {
  const next: Point[] = [];
  for (const point of points) {
    if (!next.some((seen) => distance(seen, point) <= tol)) {
      next.push(point);
    }
  }
  return next;
}

function splitOpenPoints(points: readonly Point[], others: readonly Shape[]): Point[][] {
  const pieces: Point[][] = [];
  let current: Point[] = points[0] ? [points[0]] : [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const hits = uniqueAlong(
      intersectionsOnSegment(a, b, others)
        .map((hit) => ({ hit, t: projectOnSegment(hit, a, b).t }))
        .filter((item) => item.t >= -1e-6 && item.t <= 1 + 1e-6)
        .sort((left, right) => left.t - right.t)
        .map((item) => item.hit),
    ).filter((hit) => distance(hit, a) > 0.015);
    for (const hit of hits) {
      current.push(hit);
      if (current.length >= 2) {
        pieces.push(current);
      }
      current = [hit];
    }
    current.push(b);
  }
  if (current.length >= 2) {
    pieces.push(current);
  }
  return pieces.filter((piece) => piece.length >= 2 && distance(piece[0]!, piece[piece.length - 1]!) >= MIN_SEGMENT_IN);
}

function splitClosedPoints(points: readonly Point[], others: readonly Shape[]): Point[][] {
  const start = points[0];
  const end = points[points.length - 1];
  const ring = start && end && distance(start, end) < 0.02 ? points.slice(0, -1) : [...points];
  if (ring.length < 3) {
    return [];
  }
  const firstPoint = ring[0];
  if (!firstPoint) {
    return [];
  }
  const open = [...ring, firstPoint];
  const split = splitOpenPoints(open, others);
  if (split.length < 2) {
    return split;
  }
  const firstPiece = split[0]!;
  const lastPiece = split[split.length - 1]!;
  if (distance(firstPiece[0]!, lastPiece[lastPiece.length - 1]!) <= 0.03) {
    const merged = [...lastPiece, ...firstPiece.slice(1)];
    return [merged, ...split.slice(1, -1)].filter((piece) => piece.length >= 2);
  }
  return split;
}

function nearestPiece(point: Point, pieces: readonly Point[][], maxDist = 0.22): number {
  let best = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  pieces.forEach((piece, index) => {
    for (let i = 0; i < piece.length - 1; i += 1) {
      const dist = projectOnSegment(point, piece[i]!, piece[i + 1]!).distance;
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    }
  });
  if (best < 0 || bestDist > maxDist) {
    throw new Error("Click the part of an Annotation to throw away");
  }
  return best;
}

function polylineGeomFromPoints(points: readonly Point[], closed: boolean): ShapeGeom {
  return { kind: "polyline", points: [...points], closed };
}

function lineLikeFromPoints(source: Shape, points: readonly Point[]): ShapeGeom {
  const a = points[0]!;
  const b = points[points.length - 1]!;
  if (source.geom.kind === "arrow") {
    const keepEnd = distance(b, source.geom.b) < 0.04;
    const keepStart = distance(a, source.geom.a) < 0.04;
    if (keepEnd || keepStart) {
      return {
        kind: "arrow",
        a,
        b,
        mid: points.length === 3 ? points[1]! : null,
        heads: defaultHeads({
          start: keepStart && source.geom.heads.start,
          end: keepEnd && source.geom.heads.end,
          sizeIn: source.geom.heads.sizeIn,
          startStyle: source.geom.heads.startStyle,
          endStyle: source.geom.heads.endStyle,
        }),
      };
    }
  }
  if (points.length === 2) {
    return { kind: "line", a, b, mid: null };
  }
  if (points.length === 3 && source.geom.kind === "line") {
    return { kind: "line", a, b, mid: points[1]! };
  }
  return polylineGeomFromPoints(points, false);
}

function circleHits(geom: CircleGeom | ArcGeom, others: readonly Shape[]): Point[] {
  const hits: Point[] = [];
  const dummyA = { xIn: geom.cx - geom.r, yIn: geom.cy };
  const dummyB = { xIn: geom.cx + geom.r, yIn: geom.cy };
  const dummyC = { xIn: geom.cx, yIn: geom.cy - geom.r };
  const dummyD = { xIn: geom.cx, yIn: geom.cy + geom.r };
  for (const other of others) {
    const cutter = cuttersOf(other);
    for (const [a, b] of cutter.segments) {
      for (const hit of circleLineIntersections(geom.cx, geom.cy, geom.r, a, b)) {
        hits.push(hit);
      }
    }
    for (const circle of cutter.circles) {
      for (const chord of [
        [dummyA, dummyB],
        [dummyC, dummyD],
      ] as const) {
        for (const hit of circleLineIntersections(circle.cx, circle.cy, circle.r, chord[0], chord[1])) {
          if (Math.abs(distance(hit, { xIn: geom.cx, yIn: geom.cy }) - geom.r) <= 0.04 && onCutterCircle(hit, circle)) {
            hits.push(hit);
          }
        }
      }
      const pts = circleCircleIntersections(geom.cx, geom.cy, geom.r, circle.cx, circle.cy, circle.r);
      for (const hit of pts) {
        if (onCutterCircle(hit, circle)) {
          hits.push(hit);
        }
      }
    }
  }
  return uniqueAlong(hits);
}

function circleCircleIntersections(
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number,
): Point[] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-8 || dist > r0 + r1 + 1e-6 || dist < Math.abs(r0 - r1) - 1e-6) {
    return [];
  }
  const a = (r0 * r0 - r1 * r1 + dist * dist) / (2 * dist);
  const h2 = r0 * r0 - a * a;
  if (h2 < 0) {
    return [];
  }
  const h = Math.sqrt(Math.max(0, h2));
  const mx = x0 + (dx * a) / dist;
  const my = y0 + (dy * a) / dist;
  const rx = (-dy * h) / dist;
  const ry = (dx * h) / dist;
  if (h < 1e-8) {
    return [{ xIn: mx, yIn: my }];
  }
  return [
    { xIn: mx + rx, yIn: my + ry },
    { xIn: mx - rx, yIn: my - ry },
  ];
}

function splitCircleOrArc(geom: CircleGeom | ArcGeom, others: readonly Shape[], point: Point): ShapeGeom[] {
  const hits = circleHits(geom, others).filter((hit) => {
    const rad = Math.atan2(hit.yIn - geom.cy, hit.xIn - geom.cx);
    return geom.kind === "circle" || angleContains(geom.startRad, geom.endRad, rad);
  });
  if (hits.length < 1 && geom.kind === "arc") {
    throw new Error("Nothing to trim against");
  }
  if (hits.length < 2 && geom.kind === "circle") {
    throw new Error("Nothing to trim against");
  }
  const start = geom.kind === "circle" ? Math.atan2(hits[0]!.yIn - geom.cy, hits[0]!.xIn - geom.cx) : geom.startRad;
  const end = geom.kind === "circle" ? start + Math.PI * 2 - 1e-9 : geom.endRad;
  const angles = uniqueAlong(hits)
    .map((hit) => normalizeAngle(Math.atan2(hit.yIn - geom.cy, hit.xIn - geom.cx)))
    .sort((left, right) => {
      const a = normalizeAngle(left - normalizeAngle(start));
      const b = normalizeAngle(right - normalizeAngle(start));
      return a - b;
    });
  const bounds = geom.kind === "circle" ? angles : [normalizeAngle(start), ...angles, normalizeAngle(end)];
  const uniqueBounds: number[] = [];
  for (const rad of bounds) {
    if (!uniqueBounds.some((seen) => Math.abs(normalizeAngle(rad - seen)) < 1e-3 || Math.abs(rad - seen) < 1e-3)) {
      uniqueBounds.push(rad);
    }
  }
  if (geom.kind === "circle" && uniqueBounds.length >= 2) {
    uniqueBounds.push(uniqueBounds[0]!);
  }
  if (uniqueBounds.length < 2) {
    throw new Error("Nothing to trim against");
  }
  const pieces: ArcGeom[] = [];
  for (let i = 0; i < uniqueBounds.length - 1; i += 1) {
    const a = uniqueBounds[i]!;
    const b = uniqueBounds[i + 1]!;
    if (sweepCcw(a, b) < 1e-3) {
      continue;
    }
    pieces.push({
      kind: "arc",
      cx: geom.cx,
      cy: geom.cy,
      r: geom.r,
      startRad: a,
      endRad: b,
      construction: "cse",
    });
  }
  if (pieces.length < 2) {
    throw new Error("Nothing to trim against");
  }
  let best = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  pieces.forEach((piece, index) => {
    const midRad = normalizeAngle(piece.startRad) + sweepCcw(piece.startRad, piece.endRad) / 2;
    const mid = pointOnCircle(piece.cx, piece.cy, piece.r, midRad);
    const dist = distance(point, mid);
    const radial = Math.abs(distance(point, { xIn: piece.cx, yIn: piece.cy }) - piece.r);
    const around = angleContains(piece.startRad, piece.endRad, Math.atan2(point.yIn - piece.cy, point.xIn - piece.cx));
    const score = around ? radial : dist + 0.5;
    if (score < bestDist) {
      bestDist = score;
      best = index;
    }
  });
  if (bestDist > 0.28) {
    throw new Error("Click the part of an Annotation to throw away");
  }
  return pieces.filter((_, index) => index !== best);
}

function pathPoints(shape: Shape): { points: Point[]; closed: boolean } | null {
  const geom = shape.geom;
  if (geom.kind === "line" || geom.kind === "arrow") {
    return { points: geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], closed: false };
  }
  if (geom.kind === "polyline") {
    return { points: [...geom.points], closed: geom.closed };
  }
  if (geom.kind === "rectangle" || geom.kind === "cloud") {
    const segs = geomSegments(geom);
    const points = segs.map((seg) => seg[0]);
    return { points, closed: true };
  }
  if (geom.kind === "pen") {
    return { points: [...geom.points], closed: false };
  }
  if (isEllipse(geom)) {
    return { points: ellipseRing(geom), closed: true };
  }
  if (geom.kind === "curve") {
    return { points: flattenCubics(geom.cubics), closed: false };
  }
  return null;
}

function geomsFromPieces(source: Shape, pieces: readonly Point[][], closed: boolean): ShapeGeom[] {
  return pieces.map((points) => {
    if (source.geom.kind === "curve") {
      try {
        return { kind: "curve" as const, cubics: fitCubics(points) };
      } catch {
        return polylineGeomFromPoints(points, false);
      }
    }
    if (source.geom.kind === "line" || source.geom.kind === "arrow") {
      return lineLikeFromPoints(source, points);
    }
    return polylineGeomFromPoints(points, closed && pieces.length === 1);
  });
}

export function trimShapeOn(sheet: Sheet, input: { shapeId: string; point: Point; apertureIn?: number }): Sheet {
  refuseLocked(sheet);
  const current = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!current) {
    throw new Error("That Annotation is not on this Page");
  }
  if (current.geom.kind === "pen") {
    throw new Error("Trim skips Pen. Swipe with Erase to carve it.");
  }
  if (current.geom.kind === "text" || current.geom.kind === "callout") {
    throw new Error("Trim cuts Annotations only");
  }
  if (!isTrimmableKind(current.geom.kind)) {
    throw new Error("Trim cuts Annotations only");
  }
  const others = sheet.shapes.filter((shape) => shape.id !== current.id);
  if (others.length === 0) {
    throw new Error("Trim needs another Annotation to cut against");
  }
  let nextGeoms: ShapeGeom[];
  if (current.geom.kind === "circle" || current.geom.kind === "arc") {
    nextGeoms = splitCircleOrArc(current.geom, others, input.point);
  } else {
    const path = pathPoints(current);
    if (!path) {
      throw new Error("Trim cuts Annotations only");
    }
    const pieces = path.closed ? splitClosedPoints(path.points, others) : splitOpenPoints(path.points, others);
    if (pieces.length < 2) {
      throw new Error("Nothing to trim against");
    }
    const discard = nearestPiece(input.point, pieces, input.apertureIn ?? 0.22);
    nextGeoms = geomsFromPieces(
      current,
      pieces.filter((_, index) => index !== discard),
      false,
    );
  }
  if (nextGeoms.length === 0) {
    return { ...sheet, shapes: sheet.shapes.filter((shape) => shape.id !== current.id) };
  }
  const replacements: Shape[] = nextGeoms.map((geom, index) => ({
    ...current,
    id: index === 0 ? current.id : crypto.randomUUID(),
    geom,
  }));
  const shapes: Shape[] = [];
  for (const shape of sheet.shapes) {
    if (shape.id === current.id) {
      shapes.push(...replacements);
    } else {
      shapes.push(shape);
    }
  }
  return { ...sheet, shapes };
}
