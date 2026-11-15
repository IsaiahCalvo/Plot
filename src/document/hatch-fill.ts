import { cloudOutline } from "./cloud.ts";
import type { Point } from "./geom.ts";
import { boundaryIn, regionGraph, type Boundary, type RegionGraph } from "./hatch-region.ts";
import { cleanFillStyle, FILL_GRAY, HATCH_COLOR, type FillStyle } from "./fill-style.ts";
import { isLayerHidden, isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { defaultStroke, geomSegments, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { wallFaceRings } from "./wall-geometry.ts";
import type { WallGeom } from "./walls.ts";

/**
 * AutoCAD's HATCH "pick internal point": click inside any area closed by
 * lines, polylines, rectangles, circles, arcs, clouds or Walls, and Plot finds
 * its edge and the islands inside it (hatch-region.ts, ported from cadcraft),
 * then lays a hatch region there: a closed Polyline with `region: "hatch"` and
 * holes, painting only its Fill. It does not follow its edges after it is
 * made (docs/spec/v2/typicals-decisions.md, "Hatch regions are not tied to
 * their edges"): move a line and click again.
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
      const ring = cloudOutline(geom.a, geom.b, geom.points);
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
  const found = hatchBoundaryAt(sheet, at);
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
      ...(found.islands.length > 0 ? { holes: found.islands.map((island) => cleanRing(island.outline)) } : {}),
    },
    fill,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}
