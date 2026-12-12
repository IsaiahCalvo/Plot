// Angle math ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// (crates/engine/src/cmd/utility.rs: `vertex_angle` and `lines_vertex`, MEASUREGEOM's Angle option;
// crates/engine/src/cmd/inquiry.rs: AREA's Add and Subtract running total).

import { polygonAreaIn2 } from "./dimension-format.ts";
import type { Point } from "./geom.ts";
import type { PlanVectors } from "./underlay-vectors.ts";
import type { Underlay } from "./underlay.ts";

/**
 * The geometry behind Measure's Angle, Area total and Quick modes. Nothing
 * here touches the document: it reads points and lines and gives numbers.
 */

export type Seg = { readonly a: Point; readonly b: Point };

/** The angle at `v` between the directions to `a` and `b`, in degrees from 0 to 180. */
export function angleAtVertex(v: Point, a: Point, b: Point): number {
  const ta = Math.atan2(a.yIn - v.yIn, a.xIn - v.xIn);
  const tb = Math.atan2(b.yIn - v.yIn, b.xIn - v.xIn);
  let deg = (((tb - ta) * 180) / Math.PI) % 360;
  if (deg < 0) deg += 360;
  return deg > 180 ? 360 - deg : deg;
}

/** Where two lines meet when both run on past their ends; null when they are parallel. */
export function lineCrossing(l1: Seg, l2: Seg): Point | null {
  const d1x = l1.b.xIn - l1.a.xIn, d1y = l1.b.yIn - l1.a.yIn;
  const d2x = l2.b.xIn - l2.a.xIn, d2y = l2.b.yIn - l2.a.yIn;
  const den = d1x * d2y - d1y * d2x;
  const scale = Math.hypot(d1x, d1y) * Math.hypot(d2x, d2y);
  if (scale < 1e-12 || Math.abs(den) / scale < 1e-9) return null;
  const t = ((l2.a.xIn - l1.a.xIn) * d2y - (l2.a.yIn - l1.a.yIn) * d2x) / den;
  return { xIn: l1.a.xIn + t * d1x, yIn: l1.a.yIn + t * d1y };
}

/** The point on the endless line through `seg` nearest `p`. */
function onLine(seg: Seg, p: Point): Point {
  const dx = seg.b.xIn - seg.a.xIn, dy = seg.b.yIn - seg.a.yIn;
  const len2 = dx * dx + dy * dy || 1;
  const t = ((p.xIn - seg.a.xIn) * dx + (p.yIn - seg.a.yIn) * dy) / len2;
  return { xIn: seg.a.xIn + t * dx, yIn: seg.a.yIn + t * dy };
}

/**
 * The angle between two picked lines, on the side he clicked: each arm runs from where the lines
 * meet toward his click on that line. A click right on the corner falls back to the line's far end,
 * as CADCraft's `lines_vertex` does. Null for parallel lines.
 */
export function angleBetweenLines(l1: Seg, pick1: Point, l2: Seg, pick2: Point): { vertex: Point; a: Point; b: Point; deg: number } | null {
  const vertex = lineCrossing(l1, l2);
  if (!vertex) return null;
  const arm = (seg: Seg, pick: Point): Point => {
    const p = onLine(seg, pick);
    if (Math.hypot(p.xIn - vertex.xIn, p.yIn - vertex.yIn) > 1e-6) return p;
    const da = Math.hypot(seg.a.xIn - vertex.xIn, seg.a.yIn - vertex.yIn);
    const db = Math.hypot(seg.b.xIn - vertex.xIn, seg.b.yIn - vertex.yIn);
    return da > db ? seg.a : seg.b;
  };
  const a = arm(l1, pick1);
  const b = arm(l2, pick2);
  return { vertex, a, b, deg: angleAtVertex(vertex, a, b) };
}

/** One closed outline in an Area run: added (+1) or taken away (-1). */
export type AreaPiece = { readonly points: readonly Point[]; readonly sign: 1 | -1 };

/** The running total of an Area run, square paper inches. It can go below zero, as AutoCAD's does. */
export function areaTotalIn2(pieces: readonly AreaPiece[]): number {
  return pieces.reduce((sum, piece) => sum + piece.sign * polygonAreaIn2(piece.points), 0);
}

/** A circle or arc as snap.ts keeps one: radians from +x toward +y (down the page). */
export type Ring = { readonly cx: number; readonly cy: number; readonly r: number; readonly startRad?: number; readonly endRad?: number };

/** Where lines cross the level line (xs) and the upright line (ys) through the pointer. */
export type Crossings = { xs: number[]; ys: number[] };

/** Where straight pieces cross the level and upright lines through `p`. A piece lying along one is skipped. */
export function segmentCrossings(segs: readonly Seg[], p: Point, out: Crossings = { xs: [], ys: [] }): Crossings {
  for (const { a, b } of segs) {
    if (a.yIn !== b.yIn && (a.yIn - p.yIn) * (b.yIn - p.yIn) <= 0) out.xs.push(a.xIn + ((p.yIn - a.yIn) * (b.xIn - a.xIn)) / (b.yIn - a.yIn));
    if (a.xIn !== b.xIn && (a.xIn - p.xIn) * (b.xIn - p.xIn) <= 0) out.ys.push(a.yIn + ((p.xIn - a.xIn) * (b.yIn - a.yIn)) / (b.xIn - a.xIn));
  }
  return out;
}

function onArc(ring: Ring, x: number, y: number): boolean {
  if (ring.startRad === undefined || ring.endRad === undefined) return true;
  const turn = Math.PI * 2;
  const t = (((Math.atan2(y - ring.cy, x - ring.cx) - ring.startRad) % turn) + turn) % turn;
  const sweep = (((ring.endRad - ring.startRad) % turn) + turn) % turn || turn;
  return t <= sweep + 1e-9;
}

/** Where circles and arcs cross the level and upright lines through `p`. */
export function ringCrossings(rings: readonly Ring[], p: Point, out: Crossings = { xs: [], ys: [] }): Crossings {
  for (const ring of rings) {
    const dy = p.yIn - ring.cy;
    if (Math.abs(dy) <= ring.r) {
      const w = Math.sqrt(ring.r * ring.r - dy * dy);
      for (const x of [ring.cx - w, ring.cx + w]) if (onArc(ring, x, p.yIn)) out.xs.push(x);
    }
    const dx = p.xIn - ring.cx;
    if (Math.abs(dx) <= ring.r) {
      const h = Math.sqrt(ring.r * ring.r - dx * dx);
      for (const y of [ring.cy - h, ring.cy + h]) if (onArc(ring, p.xIn, y)) out.ys.push(y);
    }
  }
  return out;
}

/**
 * Where the floor plan's own lines cross the level and upright lines through `p`, in Viewport inches.
 * The page's grid row under the pointer holds every piece that can cross the level line, and its
 * column every piece that can cross the upright one, so a dense plan stays quick. Crossings in the
 * cropped-off part of the page do not count.
 */
export function planCrossings(vec: PlanVectors, underlay: Pick<Underlay, "placement" | "source" | "clip">, p: Point, out: Crossings = { xs: [], ys: [] }): Crossings {
  const { placement, source } = underlay;
  if (!(placement.widthIn > 0 && placement.heightIn > 0 && source.width > 0 && source.height > 0)) return out;
  const sx = placement.widthIn / source.width;
  const sy = placement.heightIn / source.height;
  const ku = vec.width / source.width;
  const kv = vec.height / source.height;
  const pu = ((p.xIn - placement.xIn) / sx) * ku;
  const pv = ((p.yIn - placement.yIn) / sy) * kv;
  const clip = underlay.clip ?? { x0: 0, y0: 0, x1: source.width, y1: source.height };
  const shown = (x: number, y: number) => x / ku >= clip.x0 && y / kv >= clip.y0 && x / ku <= clip.x1 && y / kv <= clip.y1;
  const row = Math.floor(pv / vec.cell);
  const col = Math.floor(pu / vec.cell);
  if (row >= 0 && row < vec.rows) {
    const seen = new Set<number>();
    for (let c = 0; c < vec.cols; c += 1) {
      for (const i of vec.cells[row * vec.cols + c]!) {
        if (seen.has(i)) continue;
        seen.add(i);
        const x0 = vec.seg[i * 4]!, y0 = vec.seg[i * 4 + 1]!, x1 = vec.seg[i * 4 + 2]!, y1 = vec.seg[i * 4 + 3]!;
        if (y0 === y1 || (y0 - pv) * (y1 - pv) > 0) continue;
        const x = x0 + ((pv - y0) * (x1 - x0)) / (y1 - y0);
        if (shown(x, pv)) out.xs.push(placement.xIn + (x / ku) * sx);
      }
    }
  }
  if (col >= 0 && col < vec.cols) {
    const seen = new Set<number>();
    for (let r = 0; r < vec.rows; r += 1) {
      for (const i of vec.cells[r * vec.cols + col]!) {
        if (seen.has(i)) continue;
        seen.add(i);
        const x0 = vec.seg[i * 4]!, y0 = vec.seg[i * 4 + 1]!, x1 = vec.seg[i * 4 + 2]!, y1 = vec.seg[i * 4 + 3]!;
        if (x0 === x1 || (x0 - pu) * (x1 - pu) > 0) continue;
        const y = y0 + ((pu - x0) * (y1 - y0)) / (x1 - x0);
        if (shown(pu, y)) out.ys.push(placement.yIn + (y / kv) * sy);
      }
    }
  }
  return out;
}

/** The nearest line on each side of the pointer, as the spot where it crosses; null on a side with none. */
export type QuickSides = { left: Point | null; right: Point | null; up: Point | null; down: Point | null };

/**
 * Quick's four readings: the nearest crossing left, right, above and below `p`, within `bounds`.
 * A line right under the pointer (closer than `touchIn`) is skipped, so a pointer on a wall still
 * reads the room on both sides of it.
 */
export function nearestSides(p: Point, cross: Crossings, bounds: { x0: number; y0: number; x1: number; y1: number }, touchIn = 1e-3): QuickSides {
  let left = -Infinity, right = Infinity, up = -Infinity, down = Infinity;
  for (const x of cross.xs) {
    if (x < bounds.x0 || x > bounds.x1) continue;
    if (x < p.xIn - touchIn && x > left) left = x;
    if (x > p.xIn + touchIn && x < right) right = x;
  }
  for (const y of cross.ys) {
    if (y < bounds.y0 || y > bounds.y1) continue;
    if (y < p.yIn - touchIn && y > up) up = y;
    if (y > p.yIn + touchIn && y < down) down = y;
  }
  return {
    left: Number.isFinite(left) ? { xIn: left, yIn: p.yIn } : null,
    right: Number.isFinite(right) ? { xIn: right, yIn: p.yIn } : null,
    up: Number.isFinite(up) ? { xIn: p.xIn, yIn: up } : null,
    down: Number.isFinite(down) ? { xIn: p.xIn, yIn: down } : null,
  };
}
