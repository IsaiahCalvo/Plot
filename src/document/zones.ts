import { MAX_POLY_POINTS, requirePoint, type Point } from "./geom.ts";
import { LAYER_ZONES } from "./layers.ts";
import polylabel from "polylabel";

export { LAYER_ZONES };

/**
 * A Zone is Rayon's room: a named closed area that shows its own area. One
 * click inside a closed loop of Walls takes the loop's inside faces as the
 * outline (wall-geometry.ts finds those as the holes of the merged walls).
 * It is a Shape (`geom.kind === "zone"`) on the Zones Layer.
 */

export const ZONE_NAME_MAX = 60;
/** A room number is a short mark: 104, B-12, 2041A. */
export const ZONE_NUMBER_MAX = 10;

export type ZoneGeom = {
  readonly kind: "zone";
  readonly points: readonly Point[];
  readonly name: string;
  /** The architect's room number, shown under the name. Absent when he set none. */
  readonly number?: string;
};

/** Shoelace area in paper square inches. */
export function ringArea(points: readonly Point[]): number {
  let sum = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    sum += p.xIn * q.yIn - q.xIn * p.yIn;
  });
  return Math.abs(sum / 2);
}

/**
 * Where the name and area sit: the point inside the room farthest from every
 * wall (Mapbox's polylabel, ISC), so the tag never lands on a partition or
 * outside an L-shaped room the way a centroid can.
 */
export function zoneLabelPoint(points: readonly Point[]): Point {
  if (points.length < 3) {
    return ringCentroid(points);
  }
  const span = Math.max(...points.map((p) => p.xIn)) - Math.min(...points.map((p) => p.xIn));
  const best = polylabel([points.map((p) => [p.xIn, p.yIn])], Math.max(span / 200, 1e-4));
  const [xIn, yIn] = best;
  return Number.isFinite(xIn) && Number.isFinite(yIn) ? { xIn: xIn!, yIn: yIn! } : ringCentroid(points);
}

/** The area centroid. */
export function ringCentroid(points: readonly Point[]): Point {
  let a = 0;
  let cx = 0;
  let cy = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    const cross = p.xIn * q.yIn - q.xIn * p.yIn;
    a += cross;
    cx += (p.xIn + q.xIn) * cross;
    cy += (p.yIn + q.yIn) * cross;
  });
  if (Math.abs(a) < 1e-12) {
    const n = Math.max(points.length, 1);
    return { xIn: points.reduce((s, p) => s + p.xIn, 0) / n, yIn: points.reduce((s, p) => s + p.yIn, 0) / n };
  }
  return { xIn: cx / (3 * a), yIn: cy / (3 * a) };
}

/**
 * The area as he reads it. With a Drawing Scale it is square feet of building;
 * without one it is square inches of paper, said plainly so nobody mistakes it.
 */
export function zoneAreaLabel(points: readonly Point[], paperInPerWorldIn: number | null): string {
  const paper = ringArea(points);
  if (paperInPerWorldIn && paperInPerWorldIn > 0) {
    const sqft = paper / (paperInPerWorldIn * paperInPerWorldIn) / 144;
    return `${sqft >= 100 ? Math.round(sqft).toLocaleString("en-US") : sqft.toFixed(1)} sq ft`;
  }
  return `${paper.toFixed(2)} sq in on paper`;
}

/**
 * Rayon's Zone divider (DV): a thin line on the Zones Layer that bounds Zones
 * the way a Wall's face does, without being a wall. It splits an open office
 * from its lobby when the architect drew no wall between them, so each gets
 * its own name for the schedules' Location column. It draws as a thin dashed
 * guide on screen and does not print: Rayon shows it only as an editing guide,
 * and the two Zones' own edges and tags already show the split on paper.
 */
export type DividerGeom = {
  readonly kind: "divider";
  readonly a: Point;
  readonly b: Point;
};

export function parseDividerGeom(value: Record<string, unknown>): DividerGeom {
  return { kind: "divider", a: requirePoint(value.a, "Location divider start"), b: requirePoint(value.b, "Location divider end") };
}

/**
 * The room a point sits in, as the schedules' Location reads it: the smallest
 * Zone that holds it, so a room inside a room wins, named "NAME NUMBER".
 */
export function zoneNameAt(shapes: readonly { readonly geom: { readonly kind: string } }[], point: Point): string {
  let best: ZoneGeom | null = null;
  let bestArea = Number.POSITIVE_INFINITY;
  for (const shape of shapes) {
    if (shape.geom.kind !== "zone") continue;
    const zone = shape.geom as ZoneGeom;
    if (!zoneRoomLabel(zone) || !insideRing(point, zone.points)) continue;
    const area = ringArea(zone.points);
    if (area < bestArea) {
      best = zone;
      bestArea = area;
    }
  }
  return best ? zoneRoomLabel(best) : "";
}

function insideRing(point: Point, ring: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn && point.xIn < ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) {
      inside = !inside;
    }
  }
  return inside;
}

export function cleanZoneName(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, ZONE_NAME_MAX);
}

/** A typed room number, tidied and cut to fit its tag. Empty means none. */
export function cleanZoneNumber(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, ZONE_NUMBER_MAX).trim() : "";
}

/** How the schedules name the room: "OFFICE 104" with a number, the name alone without one. */
export function zoneRoomLabel(zone: Pick<ZoneGeom, "name" | "number">): string {
  return [zone.name, zone.number ?? ""].map((part) => part.trim()).filter(Boolean).join(" ");
}

export function parseZoneGeom(value: Record<string, unknown>): ZoneGeom {
  if (!Array.isArray(value.points) || value.points.length < 3 || value.points.length > MAX_POLY_POINTS) {
    throw new Error("A Location is damaged.");
  }
  const number = cleanZoneNumber(value.number);
  return {
    kind: "zone",
    points: value.points.map((point, index) => requirePoint(point, `Location point ${index + 1}`)),
    name: typeof value.name === "string" ? cleanZoneName(value.name) : "",
    ...(number ? { number } : {}),
  };
}
