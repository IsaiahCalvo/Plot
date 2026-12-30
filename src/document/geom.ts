export type Point = {
  readonly xIn: number;
  readonly yIn: number;
};

export const SHIFT_STEP_DEG = 15;
/** The Shift snap angles Settings offers, as Survey's. */
export const SHIFT_STEP_CHOICES: readonly number[] = [15, 45, 90];
let shiftStep = SHIFT_STEP_DEG;

/** Settings > Annotations, Shift snap angle: the steps Shift keeps lines, sides and turns on. */
export function setShiftStepDeg(deg: number | undefined): void {
  shiftStep = deg !== undefined && SHIFT_STEP_CHOICES.includes(deg) ? deg : SHIFT_STEP_DEG;
}

export function shiftStepDeg(): number {
  return shiftStep;
}
export const MIN_SEGMENT_IN = 1e-4;
export const SNAP_APERTURE_PX = 16;
export const STRAIGHT_SNAP_PX = 10;
export const MAX_POLY_POINTS = 2000;

export function requireFinite(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} needs a number.`);
  }
  return value;
}

export function requirePoint(value: unknown, label: string): Point {
  if (typeof value !== "object" || value === null) {
    throw new Error(`Plot can't read the ${label}.`);
  }
  const record = value as { xIn?: unknown; yIn?: unknown };
  return {
    xIn: requireFinite(record.xIn as number, `${label} X`),
    yIn: requireFinite(record.yIn as number, `${label} Y`),
  };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
}

export function midpoint(a: Point, b: Point): Point {
  return { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
}

export function add(a: Point, dx: number, dy: number): Point {
  return { xIn: a.xIn + dx, yIn: a.yIn + dy };
}

export function samePoint(a: Point, b: Point, tol = MIN_SEGMENT_IN): boolean {
  return distance(a, b) <= tol;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function angleOf(from: Point, to: Point): number {
  return Math.atan2(to.yIn - from.yIn, to.xIn - from.xIn);
}

export function constrainSegmentTo15(from: Point, to: Point, shiftHeld: boolean): Point {
  if (!shiftHeld) {
    return to;
  }
  const length = distance(from, to);
  if (length < MIN_SEGMENT_IN) {
    return to;
  }
  const step = degToRad(shiftStep);
  const snapped = Math.round(angleOf(from, to) / step) * step;
  return {
    xIn: from.xIn + Math.cos(snapped) * length,
    yIn: from.yIn + Math.sin(snapped) * length,
  };
}

export function pointOnSegment(a: Point, b: Point, t: number): Point {
  return { xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t };
}

export function projectOnSegment(point: Point, a: Point, b: Point): { point: Point; t: number; distance: number } {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  if (len2 < MIN_SEGMENT_IN * MIN_SEGMENT_IN) {
    return { point: a, t: 0, distance: distance(point, a) };
  }
  const t = Math.min(1, Math.max(0, ((point.xIn - a.xIn) * dx + (point.yIn - a.yIn) * dy) / len2));
  const on = pointOnSegment(a, b, t);
  return { point: on, t, distance: distance(point, on) };
}

export function distanceToSegment(point: Point, a: Point, b: Point): number {
  return projectOnSegment(point, a, b).distance;
}

export function distanceToLine(point: Point, a: Point, b: Point): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len = Math.hypot(dx, dy);
  if (len < MIN_SEGMENT_IN) {
    return distance(point, a);
  }
  return Math.abs((point.xIn - a.xIn) * dy - (point.yIn - a.yIn) * dx) / len;
}

export function snapStraight(a: Point, b: Point, mid: Point, zoom: number, pixelTolerance = STRAIGHT_SNAP_PX): Point | null {
  const inchesPerPx = 1 / (96 * Math.max(zoom, 0.04));
  const tol = pixelTolerance * inchesPerPx;
  return distanceToLine(mid, a, b) <= tol ? null : mid;
}

export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): Point | null {
  const den = (b.xIn - a.xIn) * (d.yIn - c.yIn) - (b.yIn - a.yIn) * (d.xIn - c.xIn);
  if (Math.abs(den) < 1e-12) {
    return null;
  }
  const u = ((c.xIn - a.xIn) * (d.yIn - c.yIn) - (c.yIn - a.yIn) * (d.xIn - c.xIn)) / den;
  const v = ((c.xIn - a.xIn) * (b.yIn - a.yIn) - (c.yIn - a.yIn) * (b.xIn - a.xIn)) / den;
  if (u < -1e-9 || u > 1 + 1e-9 || v < -1e-9 || v > 1 + 1e-9) {
    return null;
  }
  return pointOnSegment(a, b, u);
}

export function perpendicularFoot(from: Point, a: Point, b: Point): Point | null {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  if (len2 < MIN_SEGMENT_IN * MIN_SEGMENT_IN) {
    return null;
  }
  const t = ((from.xIn - a.xIn) * dx + (from.yIn - a.yIn) * dy) / len2;
  if (t < -1e-9 || t > 1 + 1e-9) {
    return null;
  }
  return pointOnSegment(a, b, t);
}

export function circleFrom2Points(a: Point, b: Point): { cx: number; cy: number; r: number } {
  const r = distance(a, b) / 2;
  if (r < MIN_SEGMENT_IN) {
    throw new Error("Circle needs two different points");
  }
  const mid = midpoint(a, b);
  return { cx: mid.xIn, cy: mid.yIn, r };
}

export function circleFrom3Points(a: Point, b: Point, c: Point): { cx: number; cy: number; r: number } {
  const d = 2 * (a.xIn * (b.yIn - c.yIn) + b.xIn * (c.yIn - a.yIn) + c.xIn * (a.yIn - b.yIn));
  if (Math.abs(d) < 1e-10) {
    throw new Error("Those three points are in a line");
  }
  const a2 = a.xIn * a.xIn + a.yIn * a.yIn;
  const b2 = b.xIn * b.xIn + b.yIn * b.yIn;
  const c2 = c.xIn * c.xIn + c.yIn * c.yIn;
  const cx = (a2 * (b.yIn - c.yIn) + b2 * (c.yIn - a.yIn) + c2 * (a.yIn - b.yIn)) / d;
  const cy = (a2 * (c.xIn - b.xIn) + b2 * (a.xIn - c.xIn) + c2 * (b.xIn - a.xIn)) / d;
  const r = Math.hypot(a.xIn - cx, a.yIn - cy);
  if (r < MIN_SEGMENT_IN) {
    throw new Error("Circle is too small");
  }
  return { cx, cy, r };
}

export function normalizeAngle(rad: number): number {
  let next = rad % (Math.PI * 2);
  if (next < 0) {
    next += Math.PI * 2;
  }
  return next;
}

export function sweepCcw(startRad: number, endRad: number): number {
  const start = normalizeAngle(startRad);
  const end = normalizeAngle(endRad);
  const sweep = end - start;
  return sweep <= 0 ? sweep + Math.PI * 2 : sweep;
}

export function pointOnCircle(cx: number, cy: number, r: number, rad: number): Point {
  return { xIn: cx + Math.cos(rad) * r, yIn: cy + Math.sin(rad) * r };
}

export function angleContains(startRad: number, endRad: number, rad: number): boolean {
  const start = normalizeAngle(startRad);
  const rel = normalizeAngle(rad - start);
  return rel <= sweepCcw(startRad, endRad) + 1e-9;
}

export function nearestOnCircle(point: Point, cx: number, cy: number, r: number): Point {
  const dx = point.xIn - cx;
  const dy = point.yIn - cy;
  const len = Math.hypot(dx, dy);
  if (len < MIN_SEGMENT_IN) {
    return { xIn: cx + r, yIn: cy };
  }
  return { xIn: cx + (dx / len) * r, yIn: cy + (dy / len) * r };
}

export function nearestOnArc(point: Point, cx: number, cy: number, r: number, startRad: number, endRad: number): Point {
  const on = nearestOnCircle(point, cx, cy, r);
  const rad = Math.atan2(on.yIn - cy, on.xIn - cx);
  if (angleContains(startRad, endRad, rad)) {
    return on;
  }
  const start = pointOnCircle(cx, cy, r, startRad);
  const end = pointOnCircle(cx, cy, r, endRad);
  return distance(point, start) <= distance(point, end) ? start : end;
}

export function arcBbox(cx: number, cy: number, r: number, startRad: number, endRad: number): {
  xIn: number;
  yIn: number;
  widthIn: number;
  heightIn: number;
} {
  const pts: Point[] = [pointOnCircle(cx, cy, r, startRad), pointOnCircle(cx, cy, r, endRad)];
  for (const cardinal of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    if (angleContains(startRad, endRad, cardinal)) {
      pts.push(pointOnCircle(cx, cy, r, cardinal));
    }
  }
  const xs = pts.map((point) => point.xIn);
  const ys = pts.map((point) => point.yIn);
  const xIn = Math.min(...xs);
  const yIn = Math.min(...ys);
  return { xIn, yIn, widthIn: Math.max(...xs) - xIn, heightIn: Math.max(...ys) - yIn };
}

export function circleLineIntersections(
  cx: number,
  cy: number,
  r: number,
  a: Point,
  b: Point,
): Point[] {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const fx = a.xIn - cx;
  const fy = a.yIn - cy;
  const A = dx * dx + dy * dy;
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - r * r;
  const disc = B * B - 4 * A * C;
  if (disc < 0 || A < 1e-16) {
    return [];
  }
  const hits: Point[] = [];
  const sqrt = Math.sqrt(disc);
  for (const t of [(-B - sqrt) / (2 * A), (-B + sqrt) / (2 * A)]) {
    if (t >= -1e-9 && t <= 1 + 1e-9) {
      hits.push(pointOnSegment(a, b, t));
    }
  }
  return hits;
}

/** Paper inches between the two faces of a Wall. 1/8 in reads as a wall on the sheet. */
export const DEFAULT_WALL_THICKNESS_IN = 0.125;

/**
 * A copy of the segment, shifted along its left normal by `distanceIn`.
 * A negative distance shifts the other way. The copy keeps the same length.
 */
export function offsetSegment(a: Point, b: Point, distanceIn: number): { a: Point; b: Point } {
  const len = distance(a, b);
  if (len < MIN_SEGMENT_IN) {
    throw new Error("Type an offset above 0");
  }
  const nx = -(b.yIn - a.yIn) / len;
  const ny = (b.xIn - a.xIn) / len;
  return {
    a: { xIn: a.xIn + nx * distanceIn, yIn: a.yIn + ny * distanceIn },
    b: { xIn: b.xIn + nx * distanceIn, yIn: b.yIn + ny * distanceIn },
  };
}

/** The two faces of a wall, centered on the segment. */
export function wallEdges(
  a: Point,
  b: Point,
  thicknessIn = DEFAULT_WALL_THICKNESS_IN,
): { left: { a: Point; b: Point }; right: { a: Point; b: Point } } {
  const half = thicknessIn / 2;
  return { left: offsetSegment(a, b, half), right: offsetSegment(a, b, -half) };
}

/** Signed distance from the segment to a point. Positive is the left normal. */
export function signedOffset(a: Point, b: Point, point: Point): number {
  const len = distance(a, b);
  if (len < MIN_SEGMENT_IN) {
    throw new Error("Type an offset above 0");
  }
  const nx = -(b.yIn - a.yIn) / len;
  const ny = (b.xIn - a.xIn) / len;
  return (point.xIn - a.xIn) * nx + (point.yIn - a.yIn) * ny;
}

export function uniquePoints(points: readonly Point[], tol = 1e-7): Point[] {
  // A grid of cells far wider than `tol`: a point meets the ones in its own cell, and in the next one
  // only when it lies on the edge between them. A detached page's 50,000 snap points take a few ms.
  const cell = Math.max(tol, 1e-9) * 1000;
  const grid = new Map<number, Point[]>();
  const next: Point[] = [];
  // Two cells may share a key: their points are compared, and found apart.
  const keyOf = (ix: number, iy: number): number => ix * 1_000_003 + iy;
  for (const point of points) {
    const x0 = Math.floor((point.xIn - tol) / cell);
    const x1 = Math.floor((point.xIn + tol) / cell);
    const y0 = Math.floor((point.yIn - tol) / cell);
    const y1 = Math.floor((point.yIn + tol) / cell);
    let seen = false;
    for (let ix = x0; ix <= x1 && !seen; ix += 1) {
      for (let iy = y0; iy <= y1 && !seen; iy += 1) {
        seen = grid.get(keyOf(ix, iy))?.some((other) => samePoint(other, point, tol)) === true;
      }
    }
    if (seen) continue;
    next.push(point);
    const key = keyOf(Math.floor(point.xIn / cell), Math.floor(point.yIn / cell));
    const list = grid.get(key);
    if (list) list.push(point);
    else grid.set(key, [point]);
  }
  return next;
}
