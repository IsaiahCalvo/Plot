import polygonClipping, { type MultiPolygon, type Polygon, type Ring } from "polygon-clipping";
import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import type { WallFill, WallGeom } from "./walls.ts";
import { fillKey, WALL_SOLID_GRAY, type PaintFill } from "./fill-style.ts";

/**
 * Joined wall outlines. Two open-source pieces, no invented kernel:
 *
 * - Corners are mitred the way every plan tool joins walls (react-planner,
 *   Blender Archipack, FreeCAD Arch): at a node the walls are sorted by angle
 *   and each neighboring pair meets where one wall's face line crosses the
 *   next wall's opposite face line. A node of three or more gets a hub polygon
 *   through those corners.
 * - The pieces are merged with polygon-clipping (MIT, mfogel/polygon-clipping,
 *   the Martinez-Rueda sweep that turf uses), and each door or window hole is
 *   subtracted from the merged body. What comes back is one outline with no
 *   overlapping strokes, so an L, a T and a cross all read clean.
 *
 * The screen and the issued PDF both paint what this returns.
 */

/** `paint`: the wall's own Fill style (fill-style.ts `fillOf`). Absent paints its `geom.fill` the old way. */
export type WallInput = { readonly id: string; readonly geom: WallGeom; readonly paint?: PaintFill | { readonly kind: "none" } };

/** One edge of a merged outline and the Stroke weight of the wall it is a face of. */
/** One outline edge, with its own wall's Stroke weight, dash (paper inches; empty is solid) and color. */
export type WallEdge = { readonly a: Point; readonly b: Point; readonly weightIn: number; readonly dash?: readonly number[]; readonly color?: string };

/** One merged piece of wall: the outer ring first, then any holes (the rooms). */
export type WallBody = {
  readonly rings: readonly (readonly Point[])[];
  readonly filled: boolean;
  /** The heaviest Stroke weight of the walls merged into this body, paper inches (wall-scene.ts). */
  readonly weightIn?: number;
  /** The walls' Outline color when they share one (wall-scene.ts); missing reads as the scene's. */
  readonly color?: string;
  /** Set only when the joined walls differ in weight or color, or any is dashed: each outline edge with its own wall's look. */
  readonly edges?: readonly WallEdge[];
};

/**
 * The part of the merged walls one fill covers: each wall paints its own Fill,
 * so one hollow wall in a closed room stays hollow. Outer ring first, holes after.
 */
export type WallFillArea = { readonly fill: Exclude<WallFill, "none">; readonly rings: readonly (readonly Point[])[]; readonly paint?: PaintFill };

export type WallOutline = {
  readonly bodies: readonly WallBody[];
  /** Where Solid and Hatch paint, under the merged outline's stroke. */
  readonly fills: readonly WallFillArea[];
  /** Closed rooms: the inside faces of walls that close a loop, before doors are cut. */
  readonly rooms: readonly (readonly Point[])[];
};

/** Two wall ends this close on paper are one corner. Drawing snaps them exactly. */
export const JOIN_TOL_IN = 0.01;
const MITER_LIMIT = 4;

type Dir = { readonly theta: number; readonly d: Point; readonly n: Point; readonly h: number; readonly wallId: string | null; readonly end: "a" | "b" | null };

function unit(from: Point, to: Point): Point {
  const len = Math.max(distance(from, to), MIN_SEGMENT_IN);
  return { xIn: (to.xIn - from.xIn) / len, yIn: (to.yIn - from.yIn) / len };
}

function dirOf(d: Point, h: number, wallId: string | null, end: "a" | "b" | null): Dir {
  return { theta: Math.atan2(d.yIn, d.xIn), d, n: { xIn: -d.yIn, yIn: d.xIn }, h, wallId, end };
}

function along(p: Point, v: Point, s: number): Point {
  return { xIn: p.xIn + v.xIn * s, yIn: p.yIn + v.yIn * s };
}

/** Where wall i's left face meets wall j's right face, both lines running out of the node. */
function corner(node: Point, i: Dir, j: Dir): Point {
  const p = along(node, i.n, i.h);
  const q = along(node, j.n, -j.h);
  const cross = i.d.xIn * j.d.yIn - i.d.yIn * j.d.xIn;
  if (Math.abs(cross) < 1e-6) {
    return p;
  }
  const t = ((q.xIn - p.xIn) * j.d.yIn - (q.yIn - p.yIn) * j.d.xIn) / cross;
  const hit = along(p, i.d, t);
  return distance(hit, node) > MITER_LIMIT * Math.max(i.h, j.h) ? p : hit;
}

/** True when the point sits on the segment's run, clear of both its ends. */
function onInterior(point: Point, a: Point, b: Point, tol: number): boolean {
  const len = distance(a, b);
  if (len < MIN_SEGMENT_IN) {
    return false;
  }
  const d = unit(a, b);
  const s = (point.xIn - a.xIn) * d.xIn + (point.yIn - a.yIn) * d.yIn;
  const off = Math.abs((point.xIn - a.xIn) * -d.yIn + (point.yIn - a.yIn) * d.xIn);
  return off <= tol && s > tol && s < len - tol;
}

type Cap = { readonly plus: Point; readonly minus: Point };

/** The directions meeting at one wall end: every wall end there, and a wall passing through (a T). */
function nodeDirs(walls: readonly WallInput[], node: Point): Dir[] {
  const dirs: Dir[] = [];
  for (const wall of walls) {
    const h = wall.geom.thicknessIn / 2;
    const { a, b } = wall.geom;
    if (distance(a, node) <= JOIN_TOL_IN) {
      dirs.push(dirOf(unit(a, b), h, wall.id, "a"));
    } else if (distance(b, node) <= JOIN_TOL_IN) {
      dirs.push(dirOf(unit(b, a), h, wall.id, "b"));
    } else if (onInterior(node, a, b, JOIN_TOL_IN)) {
      dirs.push(dirOf(unit(a, b), h, null, null), dirOf(unit(b, a), h, null, null));
    }
  }
  return dirs.sort((l, r) => l.theta - r.theta);
}

function capsAt(walls: readonly WallInput[], node: Point): { caps: Map<string, Cap>; hub: Point[] | null } {
  const dirs = nodeDirs(walls, node);
  const caps = new Map<string, Cap>();
  if (dirs.length === 0) {
    return { caps, hub: null };
  }
  const corners = dirs.map((dir, index) => corner(node, dir, dirs[(index + 1) % dirs.length]!));
  dirs.forEach((dir, index) => {
    if (!dir.wallId || !dir.end) {
      return;
    }
    const plus = dirs.length === 1 ? along(node, dir.n, dir.h) : corners[index]!;
    const minus = dirs.length === 1 ? along(node, dir.n, -dir.h) : corners[(index - 1 + dirs.length) % dirs.length]!;
    caps.set(`${dir.wallId}:${dir.end}`, { plus, minus });
  });
  const ends = dirs.filter((dir) => dir.wallId).length;
  const hub = ends >= 3 && ends === dirs.length ? corners : null;
  return { caps, hub };
}

function capFor(caps: Map<string, Cap>, wall: WallInput, end: "a" | "b"): Cap {
  const found = caps.get(`${wall.id}:${end}`);
  if (found) {
    return found;
  }
  const from = end === "a" ? wall.geom.a : wall.geom.b;
  const to = end === "a" ? wall.geom.b : wall.geom.a;
  const dir = dirOf(unit(from, to), wall.geom.thicknessIn / 2, wall.id, end);
  return { plus: along(from, dir.n, dir.h), minus: along(from, dir.n, -dir.h) };
}

function toRing(points: readonly Point[]): Ring {
  const ring = points.map((p): [number, number] => [p.xIn, p.yIn]);
  ring.push([points[0]!.xIn, points[0]!.yIn]);
  return ring;
}

function fromRing(ring: Ring): Point[] {
  const points = ring.map(([xIn, yIn]) => ({ xIn, yIn }));
  const first = points[0];
  const last = points[points.length - 1];
  if (first && last && distance(first, last) < 1e-9) {
    points.pop();
  }
  return points;
}

/** Each wall's own outline with its corners mitred into its neighbors, plus the hubs. */
export function wallPieces(walls: readonly WallInput[]): { pieces: Map<string, Point[]>; hubs: Point[][] } {
  const caps = new Map<string, Cap>();
  const hubs: Point[][] = [];
  const seen: Point[] = [];
  for (const wall of walls) {
    for (const node of [wall.geom.a, wall.geom.b]) {
      if (seen.some((point) => distance(point, node) <= JOIN_TOL_IN)) {
        continue;
      }
      seen.push(node);
      const at = capsAt(walls, node);
      at.caps.forEach((cap, key) => caps.set(key, cap));
      if (at.hub) {
        hubs.push(at.hub);
      }
    }
  }
  const pieces = new Map<string, Point[]>();
  for (const wall of walls) {
    if (distance(wall.geom.a, wall.geom.b) < MIN_SEGMENT_IN) {
      continue;
    }
    const start = capFor(caps, wall, "a");
    const end = capFor(caps, wall, "b");
    pieces.set(wall.id, [start.plus, end.minus, end.plus, start.minus]);
  }
  return { pieces, hubs };
}

/** The hole each door or window cuts: its width along the wall, the full thickness across. */
export function openingCut(geom: WallGeom, offsetIn: number, widthIn: number): Point[] {
  const d = unit(geom.a, geom.b);
  const n = { xIn: -d.yIn, yIn: d.xIn };
  const h = geom.thicknessIn / 2 + Math.max(1e-4, geom.thicknessIn * 0.02);
  const s0 = along(geom.a, d, offsetIn - widthIn / 2);
  const s1 = along(geom.a, d, offsetIn + widthIn / 2);
  return [along(s0, n, h), along(s1, n, h), along(s1, n, -h), along(s0, n, -h)];
}

/** A point inside the wall's solid run, clear of its holes, to learn whether a merged body is filled. */
export function solidSample(geom: WallGeom): Point {
  const length = distance(geom.a, geom.b);
  const cuts = geom.openings.map((o) => [o.offsetIn - o.widthIn / 2, o.offsetIn + o.widthIn / 2] as const).sort((l, r) => l[0] - r[0]);
  let best: [number, number] = [0, length];
  let from = 0;
  let bestLen = -1;
  for (const [s0, s1] of [...cuts, [length, length] as const]) {
    if (s0 - from > bestLen) {
      bestLen = s0 - from;
      best = [from, s0];
    }
    from = Math.max(from, s1);
  }
  return along(geom.a, unit(geom.a, geom.b), (best[0] + best[1]) / 2);
}

export function pointInRing(point: Point, ring: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > point.yIn !== b.yIn > point.yIn) {
      const x = ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn;
      if (point.xIn < x) {
        inside = !inside;
      }
    }
  }
  return inside;
}

function safeUnion(polys: readonly Polygon[]): MultiPolygon {
  if (polys.length === 0) {
    return [];
  }
  try {
    return polygonClipping.union(polys[0]!, ...polys.slice(1));
  } catch {
    return polys.map((poly) => poly);
  }
}

/**
 * A Zone divider as the thin solid Zone detection sees: half this wide each
 * side, and reaching this far past each end, so a divider clicked on a wall's
 * face (or a hair short of it) still closes against the wall.
 */
export const DIVIDER_HALF_IN = 0.002;
export const DIVIDER_REACH_IN = 0.03;

export type DividerInput = { readonly a: Point; readonly b: Point };

export function dividerStrip(divider: DividerInput): Point[] {
  const d = unit(divider.a, divider.b);
  const n = { xIn: -d.yIn, yIn: d.xIn };
  const a = along(divider.a, d, -DIVIDER_REACH_IN);
  const b = along(divider.b, d, DIVIDER_REACH_IN);
  return [along(a, n, DIVIDER_HALF_IN), along(b, n, DIVIDER_HALF_IN), along(b, n, -DIVIDER_HALF_IN), along(a, n, -DIVIDER_HALF_IN)];
}

/**
 * The closed rooms Zone detection finds: the holes left by the Walls and the
 * Zone dividers together. A divider bounds a room exactly as a Wall's face
 * does, but it is not merged into the painted walls (`wallOutline`).
 */
export function zoneRooms(walls: readonly WallInput[], dividers: readonly DividerInput[]): Point[][] {
  if (dividers.length === 0) {
    return wallOutline(walls).rooms.map((ring) => [...ring]);
  }
  const { pieces, hubs } = walls.length > 0 ? wallPieces(walls) : { pieces: new Map<string, Point[]>(), hubs: [] };
  const rings = [...pieces.values(), ...hubs, ...dividers.filter((d) => distance(d.a, d.b) >= MIN_SEGMENT_IN).map(dividerStrip)];
  const polys: Polygon[] = rings.filter((ring) => ring.length >= 3).map((ring) => [toRing(ring)]);
  return safeUnion(polys).flatMap((poly) => poly.slice(1).map(fromRing));
}

/** A closed ring cut apart by a divider: the pieces, largest first. Fewer than two means it did not cross. */
export function splitRing(ring: readonly Point[], divider: DividerInput): Point[][] {
  if (ring.length < 3 || distance(divider.a, divider.b) < MIN_SEGMENT_IN) return [[...ring]];
  let out: MultiPolygon;
  try {
    out = polygonClipping.difference([toRing(ring)], [toRing(dividerStrip(divider))]);
  } catch {
    return [[...ring]];
  }
  const whole = Math.abs(signedArea(ring));
  const pieces = out
    .map((poly) => fromRing(poly[0]!))
    .filter((piece) => piece.length >= 3 && Math.abs(signedArea(piece)) > Math.max(1e-4, whole * 0.002));
  return pieces.sort((l, r) => Math.abs(signedArea(r)) - Math.abs(signedArea(l)));
}

function signedArea(ring: readonly Point[]): number {
  let sum = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    sum += p.xIn * q.yIn - q.xIn * p.yIn;
  });
  return sum / 2;
}

/** Each fill's area: its walls' own pieces, plus the hubs they meet at, less the door and window holes. Solid wins a shared hub. */
function paintOf(wall: WallInput): PaintFill | null {
  if (wall.paint) return wall.paint.kind === "none" ? null : wall.paint;
  if (wall.geom.fill === "solid") return { kind: "solid", color: WALL_SOLID_GRAY };
  return wall.geom.fill === "hatch" ? { kind: "hatch", pattern: "ANSI31", color: "#131313", scale: 0.06 / Math.SQRT2 / 0.125, angleDeg: 0 } : null;
}

function fillAreas(walls: readonly WallInput[], pieces: Map<string, Point[]>, hubs: readonly Point[][], cuts: readonly Polygon[]): WallFillArea[] {
  // One area per look. Solids first, so a shared hub goes to a solid wall.
  const looks = new Map<string, PaintFill>();
  for (const wall of walls) {
    const paint = paintOf(wall);
    if (paint) looks.set(fillKey(paint), paint);
  }
  const order = [...looks.entries()].sort((l, r) => (l[1].kind === r[1].kind ? 0 : l[1].kind === "solid" ? -1 : 1));
  const taken = new Set<number>();
  return order.flatMap(([key, paint]) => {
    const mine = walls.filter((wall) => {
      const own = paintOf(wall);
      return own !== null && fillKey(own) === key;
    });
    const polys: Polygon[] = mine.flatMap((wall) => {
      const piece = pieces.get(wall.id);
      return piece && piece.length >= 3 ? [[toRing(piece)]] : [];
    });
    hubs.forEach((hub, index) => {
      if (!taken.has(index) && hub.length >= 3 && mine.some((wall) => pointInRing(wall.geom.a, hub) || pointInRing(wall.geom.b, hub))) {
        taken.add(index);
        polys.push([toRing(hub)]);
      }
    });
    if (polys.length === 0) return [];
    let area: MultiPolygon = safeUnion(polys);
    if (cuts.length > 0) {
      try {
        area = polygonClipping.difference(area, ...cuts);
      } catch {
        // Keep the uncut area: a fill over a door beats no fill.
      }
    }
    return area.map((poly) => ({ fill: paint.kind, rings: poly.map(fromRing), paint }));
  });
}

/**
 * Every face of the Walls as closed rings, merged and not cut by doors or
 * windows (as Zones read rooms): the edges a Hatch click traces (hatch-fill.ts).
 */
export function wallFaceRings(walls: readonly WallInput[]): Point[][] {
  if (walls.length === 0) return [];
  const { pieces, hubs } = wallPieces(walls);
  const polys: Polygon[] = [...pieces.values(), ...hubs].filter((ring) => ring.length >= 3).map((ring) => [toRing(ring)]);
  return safeUnion(polys).flatMap((poly) => poly.map(fromRing));
}

/** Every wall on a Sheet as merged, holed outlines, plus the closed rooms they make. */
export function wallOutline(walls: readonly WallInput[]): WallOutline {
  if (walls.length === 0) {
    return { bodies: [], rooms: [], fills: [] };
  }
  const { pieces, hubs } = wallPieces(walls);
  const polys: Polygon[] = [...pieces.values(), ...hubs].filter((ring) => ring.length >= 3).map((ring) => [toRing(ring)]);
  const merged = safeUnion(polys);
  const rooms = merged.flatMap((poly) => poly.slice(1).map(fromRing));
  const cuts: Polygon[] = walls.flatMap((wall) =>
    wall.geom.openings.map((opening) => [toRing(openingCut(wall.geom, opening.offsetIn, opening.widthIn))]),
  );
  let cut: MultiPolygon = merged;
  if (cuts.length > 0) {
    try {
      cut = polygonClipping.difference(merged, ...cuts);
    } catch {
      cut = merged;
    }
  }
  const fills = fillAreas(walls, pieces, hubs, cuts);
  const samples = walls.filter((wall) => wall.geom.fill !== "none").map((wall) => solidSample(wall.geom));
  const bodies = cut.map((poly): WallBody => {
    const rings = poly.map(fromRing);
    const outer = rings[0] ?? [];
    const filled = samples.some((sample) => pointInRing(sample, outer) && !rings.slice(1).some((hole) => pointInRing(sample, hole)));
    return { rings, filled };
  });
  return { bodies, rooms, fills };
}
