import type { Point } from "./geom.ts";

/**
 * Geometry for two drafting constructions Rayon added in June 2026, both as
 * AutoCAD draws them: RECTANG by three points (one side, then the height) and
 * POLYGON (a regular polygon about a center, Inscribed or Circumscribed).
 * Page coordinates: x right, y down, as every Shape's points are.
 */

export const MIN_POLYGON_SIDES = 3;
export const MAX_POLYGON_SIDES = 64;
export const DEFAULT_POLYGON_SIDES = 6;

/** Inscribed: the radius runs to a corner. Circumscribed: it runs to the middle of a side. */
export type PolygonFit = "inscribed" | "circumscribed";

/** A typed side count as a whole number from 3 to 64, or null. */
export function parseSides(text: string): number | null {
  const value = Number(text.trim());
  return Number.isInteger(value) && value >= MIN_POLYGON_SIDES && value <= MAX_POLYGON_SIDES ? value : null;
}

/** How far `point` sits from the line through `a` and `b`: plus on the side the right hand turns to, page y down. */
export function signedHeight(a: Point, b: Point, point: Point): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const length = Math.hypot(dx, dy);
  if (length === 0) return 0;
  return ((point.yIn - a.yIn) * dx - (point.xIn - a.xIn) * dy) / length;
}

/** The point square off `b`, `height` from the line `a`–`b`, on the side `toward` is on (a typed height). */
export function heightPoint(a: Point, b: Point, toward: Point | null, height: number): Point {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const length = Math.hypot(dx, dy) || 1;
  const side = toward && signedHeight(a, b, toward) < 0 ? -1 : 1;
  const h = Math.abs(height) * side;
  return { xIn: b.xIn - (dy / length) * h, yIn: b.yIn + (dx / length) * h };
}

export type ThreePointRectangle = {
  /** The corners in drawing order: the side's two ends, then the two the height adds. */
  readonly corners: readonly [Point, Point, Point, Point];
  /** Opposite corners, the first click and the corner across from it. */
  readonly a: Point;
  readonly b: Point;
  /** The first side's direction, degrees clockwise from the right on the page, 0 to 360. */
  readonly sideDeg: number;
  readonly length: number;
  readonly height: number;
};

/**
 * RECTANG by three points: `p1` and `p2` are one side (its length and angle), and
 * `p3` sets the height, square to that side, on either side of it.
 */
export function threePointRectangle(p1: Point, p2: Point, p3: Point): ThreePointRectangle {
  const dx = p2.xIn - p1.xIn;
  const dy = p2.yIn - p1.yIn;
  const length = Math.hypot(dx, dy);
  const h = signedHeight(p1, p2, p3);
  const nx = length ? -dy / length : 0;
  const ny = length ? dx / length : 0;
  const c3 = { xIn: p2.xIn + nx * h, yIn: p2.yIn + ny * h };
  const c4 = { xIn: p1.xIn + nx * h, yIn: p1.yIn + ny * h };
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { corners: [p1, p2, c3, c4], a: p1, b: c3, sideDeg: ((deg % 360) + 360) % 360, length, height: Math.abs(h) };
}

/**
 * POLYGON's corners: `sides` corners about `center`. Inscribed puts a corner on
 * `through`; Circumscribed puts the middle of a side there. The distance from
 * `center` to `through` is the radius, and its direction turns the polygon.
 */
export function regularPolygonPoints(center: Point, through: Point, sides: number, fit: PolygonFit): Point[] {
  const n = Math.max(MIN_POLYGON_SIDES, Math.min(MAX_POLYGON_SIDES, Math.round(sides)));
  const reach = Math.hypot(through.xIn - center.xIn, through.yIn - center.yIn);
  const toward = Math.atan2(through.yIn - center.yIn, through.xIn - center.xIn);
  const half = Math.PI / n;
  const radius = fit === "inscribed" ? reach : reach / Math.cos(half);
  const start = fit === "inscribed" ? toward : toward + half;
  return Array.from({ length: n }, (_, i) => {
    const angle = start + (2 * Math.PI * i) / n;
    return { xIn: center.xIn + radius * Math.cos(angle), yIn: center.yIn + radius * Math.sin(angle) };
  });
}
