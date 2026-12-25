import { cloudOutline } from "./cloud.ts";
import { fillOf } from "./fill-style.ts";
import { segmentsIntersect, type Point } from "./geom.ts";
import { geomSegments, shapeContainsPoint, type Box, type Shape } from "./shapes.ts";

/** One straight piece of an outline. */
export type Seg = readonly [Point, Point];

export function boxCorners(box: Box): Point[] {
  return [
    { xIn: box.xIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
    { xIn: box.xIn, yIn: box.yIn + box.heightIn },
  ];
}

/** A closed ring's sides. */
export const ringSegs = (ring: readonly Point[]): Seg[] => ring.map((p, i): Seg => [p, ring[(i + 1) % ring.length]!]);

function roundSegs(cx: number, cy: number, r: number, start: number, sweep: number): Seg[] {
  const steps = Math.max(8, Math.ceil((sweep / (Math.PI * 2)) * 48));
  const at = (i: number): Point => {
    const t = start + (sweep * i) / steps;
    return { xIn: cx + Math.cos(t) * r, yIn: cy + Math.sin(t) * r };
  };
  return Array.from({ length: steps }, (_, i): Seg => [at(i), at(i + 1)]);
}

/** A Shape's drawn line as straight pieces: its sides, and its curves as fine chords. */
export function shapeSegs(shape: Shape): Seg[] {
  const g = shape.geom;
  if (g.kind === "circle") return roundSegs(g.cx, g.cy, g.r, 0, Math.PI * 2);
  if (g.kind === "arc") {
    let sweep = g.endRad - g.startRad;
    while (sweep <= 0) sweep += Math.PI * 2;
    return roundSegs(g.cx, g.cy, g.r, g.startRad, sweep);
  }
  if (g.kind === "cloud") {
    const ring = cloudOutline(g.a, g.b, g.points, shape.stroke.bumpIn);
    return ring.map((point, i): Seg => [point, ring[(i + 1) % ring.length]!]);
  }
  return geomSegments(g);
}

/** Is the point inside the ring? */
export function insideRing(point: Point, ring: readonly Point[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) hit = !hit;
  }
  return hit;
}

export const segsCross = (segs: readonly Seg[], path: readonly Seg[]): boolean => segs.some(([a, b]) => path.some(([c, d]) => segmentsIntersect(a, b, c, d)));

/**
 * Has the Shape a middle a press can land on? Survey gives a filled mark one
 * and a hollow mark none (SVGAnnotationLayer.jsx, pointer events "all" or
 * "stroke"). Words, pictures, symbols, Zones and Walls are filled by nature.
 */
export function hasSolidMiddle(shape: Shape): boolean {
  const g = shape.geom;
  if (g.kind === "text" || g.kind === "callout" || g.kind === "image" || g.kind === "symbol" || g.kind === "zone" || g.kind === "wall") return true;
  if (g.kind === "polyline" && g.region === "hatch") return true;
  return fillOf(shape).kind !== "none";
}

/** Does a crossing box or ring touch what the Shape draws: its line, or its fill when it has one? */
export function shapeTouchesRing(shape: Shape, ring: readonly Point[]): boolean {
  const segs = shapeSegs(shape);
  if (segs.length === 0) return true;
  if (segs.some(([a]) => insideRing(a, ring)) || segsCross(segs, ringSegs(ring))) return true;
  return hasSolidMiddle(shape) && ring.some((point) => shapeContainsPoint(shape, point));
}
