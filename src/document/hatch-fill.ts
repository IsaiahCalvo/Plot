import { cloudOutline } from "./cloud.ts";
import type { Point } from "./geom.ts";
import { boundaryIn, regionGraph, type Boundary, type RegionGraph } from "./hatch-region.ts";
import { cleanFillStyle, FILL_GRAY, HATCH_COLOR, type FillStyle } from "./fill-style.ts";
import { isLayerHidden, isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { defaultStroke, geomSegments, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { pointInRing, wallFaceRings, wallPieces } from "./wall-geometry.ts";
import type { WallGeom } from "./walls.ts";

/**
 * AutoCAD's HATCH "pick internal point": click inside any area closed by
 * lines, polylines, rectangles, circles, arcs, clouds or Walls, and Plot finds
 * its edge and the islands inside it (hatch-region.ts, ported from cadcraft),
 * then lays a hatch region there: a closed Polyline with `region: "hatch"` and
 * holes, painting only its Fill. It keeps the ids of the Shapes it was traced
 * from (`boundBy`), and when one of them is moved, resized or reshaped it is
 * traced again inside them, as AutoCAD's associative hatch (UI audit KAL-798,
 * D#7; this replaces the 2026-10-13 "not tied to their edges" call). Only
 * those Shapes are traced, never the whole Sheet, so it stays quick.
 */

/** Points within this on paper are one corner (paper inches). */
export const HATCH_TOL_IN = 0.0005;
/** A first try finds no closed area: ends this close count as touching (AutoCAD's HPGAPTOL). */
export const HATCH_GAP_IN = 1 / 32;
const CIRCLE_SIDES = 96;

/** A new region's Fill when none is given: ANSI31 in the hatch gray at a shape's scale. */
export const DEFAULT_REGION_FILL: FillStyle = cleanFillStyle({ kind: "hatch" }, { kind: "none" }, { scale: 0.5, solid: FILL_GRAY, hatch: HATCH_COLOR });

function arcPoints(cx: number, cy: number, r: number, start: number, sweep: number): Point[] {
  const n = Math.max(4, Math.ceil((CIRCLE_SIDES * Math.abs(sweep)) / (Math.PI * 2)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = start + (sweep * i) / n;
    return { xIn: cx + Math.cos(a) * r, yIn: cy + Math.sin(a) * r };
  });
}

/** The edges a Shape gives the tracer, as open polylines. Text, Dimensions, Zones and other regions give none. */
function edgesOf(shape: Shape): Point[][] {
  const geom = shape.geom;
  switch (geom.kind) {
    case "circle":
      return [arcPoints(geom.cx, geom.cy, geom.r, 0, Math.PI * 2)];
    case "arc": {
      let sweep = geom.endRad - geom.startRad;
      if (sweep <= 0) sweep += Math.PI * 2;
      return [arcPoints(geom.cx, geom.cy, geom.r, geom.startRad, sweep)];
    }
    case "cloud": {
      const ring = cloudOutline(geom.a, geom.b, geom.points, shape.stroke.bumpIn);
      return ring.length >= 3 ? [[...ring, ring[0]!]] : [];
    }
    case "polyline":
      if (geom.region === "hatch") return [];
      return geomSegments(geom);
    case "line":
    case "arrow":
    case "rectangle":
    case "pen":
    case "curve":
    case "divider":
      return geomSegments(geom);
    default:
      return [];
  }
}

export type HatchEdges = { readonly polys: Point[][]; readonly owners: string[] };

/** Every edge on the Sheet a Hatch click can stop at, each with the id of the Shape it came from. Hidden Layers give none. */
export function hatchEdges(sheet: Sheet): HatchEdges {
  const polys: Point[][] = [];
  const owners: string[] = [];
  const shown = sheet.shapes.filter((shape) => !isLayerHidden(sheet.layerStates, shape.layerId));
  for (const shape of shown) {
    for (const poly of edgesOf(shape)) {
      polys.push(poly);
      owners.push(shape.id);
    }
  }
  const walls = shown.filter((shape): shape is Shape & { geom: WallGeom } => shape.geom.kind === "wall");
  for (const ring of wallFaceRings(walls.map((wall) => ({ id: wall.id, geom: wall.geom })))) {
    if (ring.length < 3) continue;
    polys.push([...ring, ring[0]!]);
    owners.push("walls");
  }
  return { polys, owners };
}

/** The planar graphs of a set of edges, built once: tight first, then with tiny gaps closed. */
const graphCache = new WeakMap<HatchEdges, { tight: RegionGraph; gap?: RegionGraph }>();

function graphsOf(edges: HatchEdges): { tight: RegionGraph; gap?: RegionGraph } {
  let hit = graphCache.get(edges);
  if (!hit) {
    hit = { tight: regionGraph(edges.polys, HATCH_TOL_IN) };
    graphCache.set(edges, hit);
  }
  return hit;
}

/** The closed area around `at` and its islands, or null. Tries a tight fit first, then forgives tiny gaps. */
export function hatchBoundaryAt(sheet: Sheet, at: Point, edges: HatchEdges = hatchEdges(sheet)): Boundary | null {
  const graphs = graphsOf(edges);
  const tight = boundaryIn(graphs.tight, at);
  if (tight) return tight;
  graphs.gap ??= regionGraph(edges.polys, HATCH_TOL_IN, HATCH_GAP_IN);
  return boundaryIn(graphs.gap, at);
}

const round = (value: number): number => Math.round(value * 1e5) / 1e5;

/** A ring without repeated or straight-through corners, rounded to a hundred-thousandth of an inch. */
export function cleanRing(ring: readonly Point[]): Point[] {
  let pts = ring.map((p) => ({ xIn: round(p.xIn), yIn: round(p.yIn) }));
  for (let changed = true; changed && pts.length > 3; ) {
    changed = false;
    for (let i = 0; i < pts.length && pts.length > 3; i += 1) {
      const a = pts[(i + pts.length - 1) % pts.length]!;
      const p = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      const cross = (p.xIn - a.xIn) * (b.yIn - p.yIn) - (p.yIn - a.yIn) * (b.xIn - p.xIn);
      const dot = (p.xIn - a.xIn) * (b.xIn - p.xIn) + (p.yIn - a.yIn) * (b.yIn - p.yIn);
      const same = Math.abs(p.xIn - a.xIn) < 1e-9 && Math.abs(p.yIn - a.yIn) < 1e-9;
      if (same || (Math.abs(cross) < 1e-9 && dot > 0)) {
        pts = pts.filter((_, k) => k !== i);
        changed = true;
        i -= 1;
      }
    }
  }
  return pts;
}

/** Lay a hatch region inside the closed area around `at`, on the Shapes Layer. Throws plain words when there is none. */
export function drawHatchOn(sheet: Sheet, input: { at: Point; id?: string; fill?: FillStyle }): Sheet {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers to hatch.");
  }
  const at = requireViewportPoint(sheet, input.at, "Hatch");
  const fill = input.fill ? cleanFillStyle(input.fill) : DEFAULT_REGION_FILL;
  if (fill.kind === "none") throw new Error("Pick Solid or a hatch pattern first. A hatch with no fill shows nothing.");
  const edges = hatchEdges(sheet);
  const found = hatchBoundaryAt(sheet, at, edges);
  if (!found) throw new Error("Click inside an area that lines, walls or arcs close on every side.");
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: defaultStroke(),
    geom: {
      kind: "polyline",
      points: cleanRing(found.outer),
      closed: true,
      region: "hatch",
      ...boundByOf(found, edges),
      ...(found.islands.length > 0 ? { holes: found.islands.map((island) => cleanRing(island.outline)) } : {}),
    },
    fill,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/** The Shapes a traced area came from: its outer edge's and its islands'. */
function boundByOf(found: Boundary, edges: HatchEdges): { boundBy?: string[] } {
  const ids = [...new Set([...found.outerSources, ...found.islands.flatMap((island) => island.sources)].map((k) => edges.owners[k]).filter((id): id is string => !!id))];
  return ids.length > 0 && ids.length <= 200 ? { boundBy: ids } : {};
}

type Box = { x0: number; y0: number; x1: number; y1: number };

function boxOf(points: readonly Point[]): Box | null {
  if (points.length === 0) return null;
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function insideRing(ring: readonly Point[], p: Point): boolean {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a.yIn > p.yIn !== b.yIn > p.yIn && p.xIn < ((b.xIn - a.xIn) * (p.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) on = !on;
  }
  return on;
}

/** A point inside a region's Fill (inside its outline, out of its holes), or null. */
export function regionInteriorPoint(points: readonly Point[], holes: readonly (readonly Point[])[] = []): Point | null {
  const box = boxOf(points);
  if (!box) return null;
  const fills = (p: Point): boolean => insideRing(points, p) && !holes.some((hole) => insideRing(hole, p));
  const mid = { xIn: (box.x0 + box.x1) / 2, yIn: (box.y0 + box.y1) / 2 };
  if (fills(mid)) return mid;
  // Across rows of the box, the middle of the widest stretch that is filled.
  for (let row = 1; row < 16; row += 1) {
    const y = box.y0 + ((box.y1 - box.y0) * row) / 16;
    const xs: number[] = [];
    for (const ring of [points, ...holes]) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const a = ring[i]!;
        const b = ring[j]!;
        if (a.yIn > y !== b.yIn > y) xs.push(((b.xIn - a.xIn) * (y - a.yIn)) / (b.yIn - a.yIn) + a.xIn);
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const p = { xIn: (xs[k]! + xs[k + 1]!) / 2, yIn: y };
      if (xs[k + 1]! - xs[k]! > HATCH_TOL_IN * 4 && fills(p)) return p;
    }
  }
  return null;
}

function unbound(shape: Shape): Shape {
  if (shape.geom.kind !== "polyline" || !shape.geom.boundBy) return shape;
  const { boundBy: _gone, ...geom } = shape.geom;
  return { ...shape, geom };
}

function samePoints(a: readonly Point[], b: readonly Point[]): boolean {
  return a === b || (a.length === b.length && a.every((p, i) => p.xIn === b[i]!.xIn && p.yIn === b[i]!.yIn));
}

function sameRegionGeom(a: Extract<Shape["geom"], { kind: "polyline" }>, b: Extract<Shape["geom"], { kind: "polyline" }>): boolean {
  if (!samePoints(a.points, b.points)) return false;
  const ah = a.holes ?? [];
  const bh = b.holes ?? [];
  return ah.length === bh.length && ah.every((ring, i) => samePoints(ring, bh[i]!));
}

function boxesTouch(a: Box, b: Box, pad: number): boolean {
  return a.x0 <= b.x1 + pad && a.x1 >= b.x0 - pad && a.y0 <= b.y1 + pad && a.y1 >= b.y0 - pad;
}

function wallBounds(geom: WallGeom): Box {
  const half = geom.thicknessIn / 2;
  return {
    x0: Math.min(geom.a.xIn, geom.b.xIn) - half,
    y0: Math.min(geom.a.yIn, geom.b.yIn) - half,
    x1: Math.max(geom.a.xIn, geom.b.xIn) + half,
    y1: Math.max(geom.a.yIn, geom.b.yIn) + half,
  };
}

function mapSeed(seed: Point, was: Box, is: Box): Point {
  const along = (v: number, a0: number, a1: number, b0: number, b1: number): number =>
    a1 - a0 > 1e-9 ? b0 + ((v - a0) / (a1 - a0)) * (b1 - b0) : v + (b0 - a0);
  return {
    xIn: along(seed.xIn, was.x0, was.x1, is.x0, is.x1),
    yIn: along(seed.yIn, was.y0, was.y1, is.y0, is.y1),
  };
}

/**
 * AutoCAD's associative hatch: a region whose edges changed is traced again inside them. Its own inside point is
 * carried along with its edges' box (a Rectangle grown from a corner takes the point with it), then the area
 * around it is found among those edges alone. When the area is gone (an edge deleted, the shape opened, the region
 * moved off its edges) the region keeps its last outline and lets go of them, as AutoCAD drops associativity.
 */
export function followBoundHatches(before: Sheet, after: Sheet): Sheet {
  if (before.shapes === after.shapes) return after;
  if (!after.shapes.some((shape) => shape.geom.kind === "polyline" && shape.geom.boundBy)) return after;
  const old = new Map(before.shapes.map((shape) => [shape.id, shape]));
  const now = new Map(after.shapes.map((shape) => [shape.id, shape]));
  const wallsOf = (sheet: Sheet): (Shape & { readonly geom: WallGeom })[] =>
    sheet.shapes.filter(
      (shape): shape is Shape & { readonly geom: WallGeom } =>
        shape.geom.kind === "wall" && !isLayerHidden(sheet.layerStates, shape.layerId),
    );
  const oldWalls = wallsOf(before);
  const newWalls = wallsOf(after);
  const oldWallById = new Map(oldWalls.map((wall) => [wall.id, wall]));
  const newWallById = new Map(newWalls.map((wall) => [wall.id, wall]));
  const wallsMoved = oldWalls.length !== newWalls.length || newWalls.some((wall) => oldWallById.get(wall.id)?.geom !== wall.geom);
  let wallSolids: Point[][] | null = null;
  const inWallBody = (pt: Point): boolean => {
    if (!wallSolids) {
      const { pieces, hubs } = wallPieces(newWalls.map((wall) => ({ id: wall.id, geom: wall.geom })));
      wallSolids = [...pieces.values(), ...hubs].filter((ring) => ring.length >= 3);
    }
    return wallSolids.some((ring) => pointInRing(pt, ring));
  };
  let changed = false;
  const shapes = after.shapes.map((shape) => {
    const geom = shape.geom;
    if (geom.kind !== "polyline" || !geom.boundBy) return shape;
    const prev = old.get(shape.id);
    if (!prev || prev.geom.kind !== "polyline") return shape;
    const by = geom.boundBy;
    const moved = by.some((id) => (id === "walls" ? wallsMoved : old.get(id)?.geom !== now.get(id)?.geom));
    if (!moved) {
      // Moved, cut or reshaped by itself: it is no longer the area inside its edges.
      if (!sameRegionGeom(prev.geom, geom)) {
        changed = true;
        return unbound(shape);
      }
      return shape;
    }
    changed = true;
    if (by.some((id) => id !== "walls" && !now.has(id))) return unbound(shape);
    const seed0 = regionInteriorPoint(prev.geom.points, prev.geom.holes);
    if (!seed0) return unbound(shape);
    const hasWalls = by.includes("walls");
    const nonWallPts = (from: Map<string, Shape>): Point[] =>
      by.flatMap((id) => (id === "walls" ? [] : from.get(id) ? edgesOf(from.get(id)!).flat() : []));
    const seeds: Point[] = [];
    if (!hasWalls) {
      const was = boxOf(nonWallPts(old));
      const is = boxOf(nonWallPts(now));
      if (was && is) {
        if (seed0.xIn < was.x0 || seed0.xIn > was.x1 || seed0.yIn < was.y0 || seed0.yIn > was.y1) return unbound(shape);
        seeds.push(mapSeed(seed0, was, is));
      } else {
        seeds.push(seed0);
      }
    } else {
      const prevBox = boxOf(prev.geom.points);
      const roomWallIds = prevBox
        ? oldWalls.filter((wall) => boxesTouch(wallBounds(wall.geom), prevBox, HATCH_GAP_IN + 0.01)).map((wall) => wall.id)
        : [];
      const roomPts = (wallMap: Map<string, Shape & { readonly geom: WallGeom }>, shapeMap: Map<string, Shape>): Point[] => [
        ...nonWallPts(shapeMap),
        ...roomWallIds.flatMap((id) => {
          const wall = wallMap.get(id);
          return wall ? [wall.geom.a, wall.geom.b] : [];
        }),
      ];
      const was = boxOf(roomPts(oldWallById, old));
      const is = boxOf(roomPts(newWallById, now));
      if (was && is && seed0.xIn >= was.x0 && seed0.xIn <= was.x1 && seed0.yIn >= was.y0 && seed0.yIn <= was.y1) {
        seeds.push(mapSeed(seed0, was, is));
      }
      seeds.push(seed0);
    }
    const polys: Point[][] = [];
    const owners: string[] = [];
    for (const id of by) {
      if (id === "walls") continue;
      for (const poly of edgesOf(now.get(id)!)) {
        polys.push(poly);
        owners.push(id);
      }
    }
    if (hasWalls) {
      for (const ring of wallFaceRings(newWalls.map((wall) => ({ id: wall.id, geom: wall.geom })))) {
        if (ring.length < 3) continue;
        polys.push([...ring, ring[0]!]);
        owners.push("walls");
      }
    }
    const edges: HatchEdges = { polys, owners };
    const validSeeds = hasWalls ? seeds.filter((pt) => !inWallBody(pt)) : seeds;
    const tight = regionGraph(polys, HATCH_TOL_IN);
    let found: Boundary | null = null;
    for (const seed of validSeeds) {
      found = boundaryIn(tight, seed);
      if (found) break;
    }
    if (!found && validSeeds.length > 0) {
      const gap = regionGraph(polys, HATCH_TOL_IN, HATCH_GAP_IN);
      for (const seed of validSeeds) {
        found = boundaryIn(gap, seed);
        if (found) break;
      }
    }
    if (!found) return unbound(shape);
    const { holes: _holes, boundBy: _by, ...rest } = geom;
    return {
      ...shape,
      geom: {
        ...rest,
        points: cleanRing(found.outer),
        ...boundByOf(found, edges),
        ...(found.islands.length > 0 ? { holes: found.islands.map((island) => cleanRing(island.outline)) } : {}),
      },
    };
  });
  return changed ? { ...after, shapes } : after;
}
