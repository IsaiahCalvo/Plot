// Bulge maths ported from CADCraft v0.6.2 crates/geom/src/curve.rs (bulge_to_arc, arc_to_bulge, LwPolyline::area)
// and crates/engine/src/cmd/draw/line_pline.rs (tangent, tangent_bulge), MIT OR Apache-2.0 (vendor/cadcraft/README.md).
import type { Point } from "./geom.ts";

/**
 * Arc segments in a Polyline, as AutoCAD's PLINE draws them. Each vertex may
 * carry a bulge for the segment that leaves it, as DXF stores it: tan(θ/4),
 * θ the arc's included angle. A plus bulge turns the way Plot's angles grow
 * (clockwise on the page, y down); the DXF file flips y, so it writes the
 * sign the other way. No bulges, or a list of the wrong length, is all straight.
 */

export type BulgedPolyline = { readonly points: readonly Point[]; readonly closed: boolean; readonly bulges?: readonly number[] };

/** One segment: from `a` to `b`, straight when `bulge` is 0. */
export type PolySeg = { readonly a: Point; readonly b: Point; readonly bulge: number; readonly index: number };

/** An arc as Plot's Arc stores it: from `startRad` growing to `endRad`. */
export type SegArc = { readonly cx: number; readonly cy: number; readonly r: number; readonly startRad: number; readonly endRad: number; readonly sweep: number };

const STRAIGHT = 1e-9;
/** Past this a segment is nearly a whole circle; the arc tool and the grips stop there. */
export const MAX_BULGE = 50;

export function clampBulge(bulge: number): number {
  if (!Number.isFinite(bulge) || Math.abs(bulge) < STRAIGHT) return 0;
  return Math.max(-MAX_BULGE, Math.min(MAX_BULGE, bulge));
}

/** The bulges, one per point, or null when every segment is straight. */
export function bulgesOf(geom: BulgedPolyline): readonly number[] | null {
  const list = geom.bulges;
  if (!list || list.length !== geom.points.length) return null;
  return list.some((b) => b !== 0) ? list : null;
}

export function hasArcs(geom: BulgedPolyline): boolean {
  return bulgesOf(geom) !== null;
}

/** The segments in order, the closing one last on a closed Polyline. */
export function polySegments(geom: BulgedPolyline): PolySeg[] {
  const bulges = bulgesOf(geom);
  const pts = geom.points;
  const out: PolySeg[] = [];
  const count = geom.closed && pts.length > 2 ? pts.length : pts.length - 1;
  for (let i = 0; i < count; i += 1) out.push({ a: pts[i]!, b: pts[(i + 1) % pts.length]!, bulge: bulges?.[i] ?? 0, index: i });
  return out;
}

/** The arc of a bulged segment, or null for a straight one. */
export function bulgeArc(a: Point, b: Point, bulge: number): SegArc | null {
  const chord = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
  if (Math.abs(bulge) < STRAIGHT || !Number.isFinite(bulge) || chord < 1e-9) return null;
  const theta = 4 * Math.atan(bulge);
  if (Math.abs(theta) <= 1e-9) return null;
  const r = chord / (2 * Math.abs(Math.sin(theta / 2)));
  const ux = (b.xIn - a.xIn) / chord;
  const uy = (b.yIn - a.yIn) / chord;
  // Toward the center for a minor arc that grows from a to b.
  const px = -uy;
  const py = ux;
  const h = r * Math.abs(Math.cos(theta / 2));
  const sign = bulge > 0 ? 1 : -1;
  const side = Math.abs(theta) < Math.PI ? h * sign : -h * sign;
  const cx = (a.xIn + b.xIn) / 2 + px * side;
  const cy = (a.yIn + b.yIn) / 2 + py * side;
  const sa = Math.atan2(a.yIn - cy, a.xIn - cx);
  const ea = Math.atan2(b.yIn - cy, b.xIn - cx);
  return bulge > 0 ? { cx, cy, r, startRad: sa, endRad: ea, sweep: theta } : { cx, cy, r, startRad: ea, endRad: sa, sweep: theta };
}

/** The bulge of an arc that sweeps `sweep` radians (plus: the way angles grow). */
export function sweepToBulge(sweep: number): number {
  return clampBulge(Math.tan(sweep / 4));
}

/** The point halfway along a segment: the chord's middle, or the arc's. */
export function segMidpoint(a: Point, b: Point, bulge: number): Point {
  const mx = (a.xIn + b.xIn) / 2;
  const my = (a.yIn + b.yIn) / 2;
  if (Math.abs(bulge) < STRAIGHT) return { xIn: mx, yIn: my };
  // The sagitta runs away from the center: (uy, -ux) times bulge × half the chord.
  return { xIn: mx + (b.yIn - a.yIn) * bulge / 2, yIn: my - (b.xIn - a.xIn) * bulge / 2 };
}

/** The segment's length along the line or the arc. */
export function segLength(a: Point, b: Point, bulge: number): number {
  const arc = bulgeArc(a, b, bulge);
  return arc ? arc.r * Math.abs(arc.sweep) : Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
}

export function polylineLength(geom: BulgedPolyline): number {
  return polySegments(geom).reduce((sum, seg) => sum + segLength(seg.a, seg.b, seg.bulge), 0);
}

/** The bulge of the arc from `a` to `b` that passes through `through`. Straight when the three are in a line. */
export function bulgeThrough(a: Point, through: Point, b: Point): number {
  const ax = a.xIn - through.xIn;
  const ay = a.yIn - through.yIn;
  const bx = b.xIn - through.xIn;
  const by = b.yIn - through.yIn;
  const cross = ax * by - ay * bx;
  const dot = ax * bx + ay * by;
  if (Math.abs(cross) < 1e-12 * Math.max(1, Math.abs(dot))) return 0;
  // The angle at `through` is π − θ/2; the side of the chord it sits on gives the sign.
  const atThrough = Math.atan2(Math.abs(cross), dot);
  const theta = 2 * (Math.PI - atThrough);
  const ux = b.xIn - a.xIn;
  const uy = b.yIn - a.yIn;
  const away = uy * (through.xIn - a.xIn) - ux * (through.yIn - a.yIn);
  return clampBulge(Math.tan(theta / 4) * (away >= 0 ? 1 : -1));
}

/** Which way the path runs as it arrives at `b` along this segment (a unit vector). */
export function endTangent(a: Point, b: Point, bulge: number): Point | null {
  const arc = bulgeArc(a, b, bulge);
  if (!arc) {
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    return len < 1e-9 ? null : { xIn: (b.xIn - a.xIn) / len, yIn: (b.yIn - a.yIn) / len };
  }
  const rx = (b.xIn - arc.cx) / arc.r;
  const ry = (b.yIn - arc.cy) / arc.r;
  // Growing angles run along (−ry, rx).
  return bulge > 0 ? { xIn: -ry, yIn: rx } : { xIn: ry, yIn: -rx };
}

/** The bulge of the arc from `from` to `to` that leaves `from` running along `dir`, AutoCAD's default PLINE arc. */
export function tangentBulge(from: Point, dir: Point, to: Point): number {
  const cx = to.xIn - from.xIn;
  const cy = to.yIn - from.yIn;
  if (Math.hypot(cx, cy) < 1e-9) return 0;
  const angle = Math.atan2(dir.xIn * cy - dir.yIn * cx, dir.xIn * cx + dir.yIn * cy);
  return sweepToBulge(2 * angle);
}

/** Points along a segment after `a`, up to and with `b`: one for a straight one, enough for a smooth arc. */
export function segPoints(a: Point, b: Point, bulge: number, stepRad = Math.PI / 36): Point[] {
  const arc = bulgeArc(a, b, bulge);
  if (!arc) return [b];
  const n = Math.max(2, Math.ceil(Math.abs(arc.sweep) / stepRad));
  const from = bulge > 0 ? arc.startRad : arc.endRad;
  const out: Point[] = [];
  for (let i = 1; i < n; i += 1) {
    const t = from + (arc.sweep * i) / n;
    out.push({ xIn: arc.cx + Math.cos(t) * arc.r, yIn: arc.cy + Math.sin(t) * arc.r });
  }
  out.push(b);
  return out;
}

/** The Polyline as straight pieces, arcs cut fine: for fills, picks, areas and anything that reads a ring. */
export function polylinePath(geom: BulgedPolyline, stepRad?: number): Point[] {
  if (!hasArcs(geom)) return [...geom.points];
  const first = geom.points[0];
  if (!first) return [];
  const out: Point[] = [first];
  for (const seg of polySegments(geom)) out.push(...segPoints(seg.a, seg.b, seg.bulge, stepRad));
  // A closed ring ends where it started; the ring readers close it themselves.
  if (geom.closed && geom.points.length > 2) out.pop();
  return out;
}

/** SVG path data, `px` to the inch: a straight segment is L, an arc is A, so the desk draws true arcs. */
export function polylineSvgPath(geom: BulgedPolyline, px: number): string {
  const first = geom.points[0];
  if (!first) return "";
  const at = (p: Point): string => `${p.xIn * px} ${p.yIn * px}`;
  let d = `M${at(first)}`;
  for (const seg of polySegments(geom)) {
    const arc = bulgeArc(seg.a, seg.b, seg.bulge);
    if (!arc) {
      d += ` L${at(seg.b)}`;
      continue;
    }
    // SVG's sweep flag 1 is the way angles grow on a y-down page.
    d += ` A${arc.r * px} ${arc.r * px} 0 ${Math.abs(arc.sweep) > Math.PI ? 1 : 0} ${seg.bulge > 0 ? 1 : 0} ${at(seg.b)}`;
  }
  return geom.closed && geom.points.length > 2 ? `${d} Z` : d;
}

/** The nearest point on one segment. */
export function nearestOnSeg(point: Point, a: Point, b: Point, bulge: number): Point {
  const arc = bulgeArc(a, b, bulge);
  if (arc) {
    const ang = Math.atan2(point.yIn - arc.cy, point.xIn - arc.cx);
    const span = Math.abs(arc.sweep);
    const along = (((ang - arc.startRad) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (along <= span) return { xIn: arc.cx + Math.cos(ang) * arc.r, yIn: arc.cy + Math.sin(ang) * arc.r };
    const da = Math.hypot(point.xIn - a.xIn, point.yIn - a.yIn);
    const db = Math.hypot(point.xIn - b.xIn, point.yIn - b.yIn);
    return da <= db ? a : b;
  }
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len2 = dx * dx + dy * dy;
  const t = len2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((point.xIn - a.xIn) * dx + (point.yIn - a.yIn) * dy) / len2));
  return { xIn: a.xIn + dx * t, yIn: a.yIn + dy * t };
}

/** How far a point is from the Polyline's line, arcs and all. */
export function distanceToBulged(point: Point, geom: BulgedPolyline): number {
  let best = Number.POSITIVE_INFINITY;
  for (const seg of polySegments(geom)) {
    const on = nearestOnSeg(point, seg.a, seg.b, seg.bulge);
    best = Math.min(best, Math.hypot(point.xIn - on.xIn, point.yIn - on.yIn));
  }
  return best;
}

/** The area inside a closed Polyline, with each arc's own piece added (CADCraft's LwPolyline::area). */
export function bulgedArea(geom: BulgedPolyline): number {
  const pts = geom.points;
  const first = pts[0];
  if (!first || pts.length < 2) return 0;
  let twice = 0;
  for (const seg of polySegments({ ...geom, closed: true })) {
    twice += (seg.a.xIn - first.xIn) * (seg.b.yIn - first.yIn) - (seg.b.xIn - first.xIn) * (seg.a.yIn - first.yIn);
    const arc = bulgeArc(seg.a, seg.b, seg.bulge);
    if (arc) twice += arc.r * arc.r * (arc.sweep - Math.sin(arc.sweep));
  }
  return Math.abs(twice / 2);
}

/** The geometry with this bulge list, the field dropped when every segment is straight, so old files read as before. */
export function withBulges<T extends BulgedPolyline>(geom: T, bulges: readonly number[] | null): T {
  const { bulges: _was, ...rest } = geom;
  const list = bulges && bulges.length === geom.points.length ? bulges.map(clampBulge) : null;
  // The last vertex of an open Polyline leads nowhere: its bulge means nothing.
  if (list && !geom.closed) list[list.length - 1] = 0;
  return (list && list.some((b) => b !== 0) ? { ...rest, bulges: list } : rest) as T;
}

/** Segment `index` made an arc with `bulge` (0 makes it straight again). */
export function setSegBulge<T extends BulgedPolyline>(geom: T, index: number, bulge: number): T {
  const list = [...(bulgesOf(geom) ?? geom.points.map(() => 0))];
  if (index < 0 || index >= list.length) return geom;
  list[index] = bulge;
  return withBulges(geom, list);
}

/** A vertex put in on segment `index` at `point`: an arc splits into two arcs on the same circle. */
export function insertVertexBulges(geom: BulgedPolyline, index: number, point: Point): number[] | null {
  const list = bulgesOf(geom);
  if (!list) return null;
  const a = geom.points[index]!;
  const b = geom.points[(index + 1) % geom.points.length]!;
  const bulge = list[index] ?? 0;
  const arc = bulgeArc(a, b, bulge);
  let first = 0;
  let second = 0;
  if (arc) {
    const angOf = (p: Point): number => Math.atan2(p.yIn - arc.cy, p.xIn - arc.cx);
    const full = 2 * Math.PI;
    const from = bulge > 0 ? angOf(a) : angOf(b);
    const part = (((angOf(point) - from) % full) + full) % full;
    const total = Math.abs(arc.sweep);
    const toPoint = bulge > 0 ? part : total - part;
    first = sweepToBulge(Math.sign(bulge) * Math.min(total, toPoint));
    second = sweepToBulge(Math.sign(bulge) * Math.max(0, total - toPoint));
  }
  return [...list.slice(0, index), first, second, ...list.slice(index + 1)];
}

/** The bulges after vertex `index` is taken out: the segment that now joins its neighbours is straight. */
export function removeVertexBulges(geom: BulgedPolyline, index: number): number[] | null {
  const list = bulgesOf(geom);
  if (!list) return null;
  const out = list.filter((_, i) => i !== index);
  const before = index - 1 >= 0 ? index - 1 : geom.closed ? out.length - 1 : -1;
  if (before >= 0 && before < out.length) out[before] = 0;
  return out;
}

/** The bulges of the same path run the other way. */
export function reversedBulges(geom: BulgedPolyline): number[] | null {
  const list = bulgesOf(geom);
  if (!list) return null;
  const n = list.length;
  if (!geom.closed) return list.slice(0, n - 1).reverse().map((b) => -b).concat(0);
  // Closed: point i becomes n-1-i, and segment i (i to i+1) becomes the one leaving n-2-i.
  return list.map((_, j) => -(list[(((n - 2 - j) % n) + n) % n] ?? 0));
}

/** The bulges after the points are carried by `map`: a mirror turns every arc the other way. */
export function mappedBulges(geom: BulgedPolyline, map: (point: Point) => Point): readonly number[] | undefined {
  const list = bulgesOf(geom);
  if (!list) return undefined;
  const o = map({ xIn: 0, yIn: 0 });
  const x = map({ xIn: 1, yIn: 0 });
  const y = map({ xIn: 0, yIn: 1 });
  const det = (x.xIn - o.xIn) * (y.yIn - o.yIn) - (x.yIn - o.yIn) * (y.xIn - o.xIn);
  return det < 0 ? list.map((b) => -b) : list;
}

/** Parses a saved bulge list: one finite number per point, else none. */
export function parseBulges(value: unknown, pointCount: number): readonly number[] | undefined {
  if (!Array.isArray(value) || value.length !== pointCount) return undefined;
  const list = value.map((b) => (typeof b === "number" ? clampBulge(b) : 0));
  return list.some((b) => b !== 0) ? list : undefined;
}

/** How far `point` sits off the Polyline, plus on the left of its run (the way angles grow), minus on the right. */
export function signedSideOfBulged(geom: BulgedPolyline, point: Point): number {
  let best = { gap: Number.POSITIVE_INFINITY, signed: 0 };
  for (const seg of polySegments(geom)) {
    const arc = bulgeArc(seg.a, seg.b, seg.bulge);
    const on = nearestOnSeg(point, seg.a, seg.b, seg.bulge);
    const gap = Math.hypot(point.xIn - on.xIn, point.yIn - on.yIn);
    if (gap >= best.gap) continue;
    let signed: number;
    if (arc) signed = Math.sign(seg.bulge) * (arc.r - Math.hypot(point.xIn - arc.cx, point.yIn - arc.cy));
    else {
      const len = Math.hypot(seg.b.xIn - seg.a.xIn, seg.b.yIn - seg.a.yIn) || 1;
      signed = ((point.xIn - seg.a.xIn) * -(seg.b.yIn - seg.a.yIn) + (point.yIn - seg.a.yIn) * (seg.b.xIn - seg.a.xIn)) / len;
    }
    best = { gap, signed };
  }
  return best.signed;
}

/**
 * The Polyline moved `d` to the left of its run (minus: right), AutoCAD's OFFSET: a line moves square to
 * itself, an arc keeps its center and its bulge and grows or shrinks. Where two moved pieces still meet
 * they share the point; lines that part meet at their crossing; a gap beside an arc closes with a short line.
 */
export function offsetBulged(geom: BulgedPolyline, d: number): { points: Point[]; bulges: number[] } {
  type Piece = { a: Point; b: Point; bulge: number };
  const pieces: Piece[] = [];
  for (const seg of polySegments(geom)) {
    if (Math.hypot(seg.b.xIn - seg.a.xIn, seg.b.yIn - seg.a.yIn) < 1e-9) continue;
    const arc = bulgeArc(seg.a, seg.b, seg.bulge);
    if (arc) {
      const r = arc.r - d * Math.sign(seg.bulge);
      if (r <= 1e-6) throw new Error("That offset is wider than an arc's radius. Try a smaller distance or the other side.");
      const out = (p: Point): Point => ({ xIn: arc.cx + ((p.xIn - arc.cx) * r) / arc.r, yIn: arc.cy + ((p.yIn - arc.cy) * r) / arc.r });
      pieces.push({ a: out(seg.a), b: out(seg.b), bulge: seg.bulge });
    } else {
      const len = Math.hypot(seg.b.xIn - seg.a.xIn, seg.b.yIn - seg.a.yIn);
      const nx = (-(seg.b.yIn - seg.a.yIn) / len) * d;
      const ny = ((seg.b.xIn - seg.a.xIn) / len) * d;
      pieces.push({ a: { xIn: seg.a.xIn + nx, yIn: seg.a.yIn + ny }, b: { xIn: seg.b.xIn + nx, yIn: seg.b.yIn + ny }, bulge: 0 });
    }
  }
  if (pieces.length === 0) throw new Error("That Polyline has no length to offset");
  const points: Point[] = [];
  const bulges: number[] = [];
  const close = geom.closed && geom.points.length > 2;
  const join = (p: Piece, q: Piece): { at: Point } | { gap: [Point, Point] } => {
    if (Math.hypot(p.b.xIn - q.a.xIn, p.b.yIn - q.a.yIn) < 1e-7) return { at: p.b };
    if (p.bulge === 0 && q.bulge === 0) {
      const rx = p.b.xIn - p.a.xIn, ry = p.b.yIn - p.a.yIn, sx = q.b.xIn - q.a.xIn, sy = q.b.yIn - q.a.yIn;
      const cross = rx * sy - ry * sx;
      if (Math.abs(cross) > 1e-12) {
        const t = ((q.a.xIn - p.a.xIn) * sy - (q.a.yIn - p.a.yIn) * sx) / cross;
        return { at: { xIn: p.a.xIn + rx * t, yIn: p.a.yIn + ry * t } };
      }
    }
    return { gap: [p.b, q.a] };
  };
  pieces.forEach((piece, i) => {
    const prev = i > 0 ? pieces[i - 1]! : close ? pieces[pieces.length - 1]! : null;
    const meet = prev ? join(prev, piece) : null;
    if (meet && "gap" in meet) {
      if (i > 0) {
        points.push(meet.gap[0]);
        bulges.push(0);
      }
      points.push(meet.gap[1]);
    } else points.push(meet ? meet.at : piece.a);
    bulges.push(piece.bulge);
  });
  if (!close) {
    points.push(pieces[pieces.length - 1]!.b);
    bulges.push(0);
  } else {
    // The closing join from the last piece to the first: a gap there adds the last piece's own end.
    const meet = join(pieces[pieces.length - 1]!, pieces[0]!);
    if ("gap" in meet) {
      points.push(meet.gap[0]);
      bulges.push(0);
    }
  }
  return { points, bulges };
}
