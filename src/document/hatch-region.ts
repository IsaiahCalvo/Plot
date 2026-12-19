// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// Source: crates/geom/src/region.rs (v0.6.2). See vendor/hatch-patterns/README.md.
import type { Point } from "./geom.ts";

/**
 * Planar regions: the closed boundary around a point from a soup of curves
 * (AutoCAD's HATCH "pick internal point"). The curves arrive as polylines.
 * Segments are split at every crossing, vertices merged within a tolerance,
 * and the face to the left of the edge a ray from the point hits is traced by
 * always taking the sharpest left turn.
 *
 * Islands are the connected groups of curves inside that face that do not
 * touch its boundary. Each gives the outline of its outside, so a square drawn
 * as four separate lines is as much an island as a closed polyline.
 *
 * Plot feeds page inches (y down). The math does not care which way y runs:
 * every turn is mirrored together, so the same face comes back.
 */

/** Most input segments (keeps the split bounded on huge input). */
export const MAX_REGION_SEGMENTS = 60_000;
/** Most islands reported for one boundary. */
export const MAX_ISLANDS = 4096;
const MAX_GAP_ENDS = 50_000;
const MAX_GAP_PAIRS = 5_000_000;
const MAX_PAIR_TESTS = 20_000_000;
const EPS = 1e-9;
const TAU = Math.PI * 2;

export type Island = { readonly outline: Point[]; readonly sources: number[] };
/** `outer` and every island outline run counter-clockwise in y-up terms (positive `shoelace`). */
export type Boundary = { readonly outer: Point[]; readonly islands: Island[]; readonly outerSources: number[] };

type V = { x: number; y: number };
type Graph = { pts: V[]; adj: number[][]; src: [number, number][]; edgeSrc: Map<number, number> };

const EDGE_KEY = 4_194_304;
const edgeKey = (u: number, v: number): number => Math.min(u, v) * EDGE_KEY + Math.max(u, v);
const finite = (p: V): boolean => Number.isFinite(p.x) && Number.isFinite(p.y);
const sub = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: V, b: V): number => a.x * b.y - a.y * b.x;
const dist = (a: V, b: V): number => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a: V, b: V, tol: number): boolean => Number.isFinite(tol) && tol >= 0 && dist(a, b) <= tol;
const toV = (p: Point): V => ({ x: p.xIn, y: p.yIn });
const toP = (v: V): Point => ({ xIn: v.x, yIn: v.y });

function normAngle(a: number): number {
  if (!Number.isFinite(a)) return 0;
  const r = ((a % TAU) + TAU) % TAU;
  return r >= TAU ? 0 : r;
}
const angleOfV = (v: V): number => normAngle(Math.atan2(v.y, v.x));

/** Signed area, positive counter-clockwise (y up), measured about the first point. */
export function shoelace(pts: readonly Point[]): number {
  if (pts.length < 3) return 0;
  const o = pts[0]!;
  let s = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    s += (a.xIn - o.xIn) * (b.yIn - o.yIn) - (a.yIn - o.yIn) * (b.xIn - o.xIn);
  }
  return s / 2;
}

/** Even-odd point in polygon. */
export function pointInPolygon(poly: readonly Point[], p: Point): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.yIn > p.yIn !== b.yIn > p.yIn) {
      const x = ((b.xIn - a.xIn) * (p.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn;
      if (p.xIn < x) inside = !inside;
    }
  }
  return inside;
}

type Box = { minX: number; minY: number; maxX: number; maxY: number };
function boundsOf(pts: readonly V[]): Box {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const p of pts) {
    if (!finite(p)) continue;
    b.minX = Math.min(b.minX, p.x);
    b.minY = Math.min(b.minY, p.y);
    b.maxX = Math.max(b.maxX, p.x);
    b.maxY = Math.max(b.maxY, p.y);
  }
  return b;
}
const boxEmpty = (b: Box): boolean => !(b.minX <= b.maxX && b.minY <= b.maxY);
const boxHas = (b: Box, p: V): boolean => p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY;
const boxHasBox = (b: Box, o: Box): boolean => !boxEmpty(o) && boxHas(b, { x: o.minX, y: o.minY }) && boxHas(b, { x: o.maxX, y: o.maxY });

/** Where two finite segments cross (both ends included, a hair of slack), or null. */
function lineLine(a1: V, a2: V, b1: V, b2: V): V | null {
  const r = sub(a2, a1);
  const s = sub(b2, b1);
  const den = cross(r, s);
  if (Math.abs(den) < 1e-14 * Math.max(Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y), 1e-300)) return null;
  const t = cross(sub(b1, a1), s) / den;
  const u = cross(sub(b1, a1), r) / den;
  const tol = 1e-9;
  return t >= -tol && t <= 1 + tol && u >= -tol && u <= 1 + tol ? { x: a1.x + r.x * t, y: a1.y + r.y * t } : null;
}

function paramOf(a: V, b: V, p: V): number {
  const d = sub(b, a);
  const l2 = d.x * d.x + d.y * d.y;
  return l2 <= EPS * EPS ? 0 : ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2;
}
function build(polys: readonly (readonly Point[])[], tol: number): Graph | null {
  const segs: [V, V][] = [];
  const owner: number[] = [];
  for (let k = 0; k < polys.length; k += 1) {
    const pl = polys[k]!;
    for (let i = 0; i + 1 < pl.length; i += 1) {
      const a = toV(pl[i]!);
      const b = toV(pl[i + 1]!);
      if (finite(a) && finite(b) && !near(a, b, tol)) {
        segs.push([a, b]);
        owner.push(k);
      }
    }
    if (segs.length > MAX_REGION_SEGMENTS) return null;
  }
  if (segs.length === 0) return null;
  // Split points per segment (parameters), found with a uniform grid.
  const bb = boundsOf(segs.flat());
  const n = segs.length;
  const cells = Math.min(512, Math.max(1, Math.ceil(Math.sqrt(n))));
  const cw = Math.max((bb.maxX - bb.minX) / cells, 1e-12);
  const ch = Math.max((bb.maxY - bb.minY) / cells, 1e-12);
  const clampCell = (v: number): number => Math.min(cells - 1, Math.max(0, Math.floor(v)));
  const grid = new Map<number, number[]>();
  const cellsOf: number[][] = segs.map(() => []);
  const put = (gx: number, gy: number, i: number): void => {
    const key = gx * 1024 + gy;
    const list = grid.get(key);
    if (!list) grid.set(key, [i]);
    else if (list[list.length - 1] !== i) list.push(i);
    else return;
    cellsOf[i]!.push(key);
  };
  segs.forEach(([a, b], i) => {
    const x0 = clampCell((Math.min(a.x, b.x) - bb.minX) / cw);
    const y0 = clampCell((Math.min(a.y, b.y) - bb.minY) / ch);
    const x1 = clampCell((Math.max(a.x, b.x) - bb.minX) / cw);
    const y1 = clampCell((Math.max(a.y, b.y) - bb.minY) / ch);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 4096) {
      for (let gx = x0; gx <= x1; gx += 1) for (let gy = y0; gy <= y1; gy += 1) put(gx, gy, i);
      return;
    }
    // A long slanted segment: the cells along it and their neighbours, not its whole box.
    // (cadcraft samples a coarse band of its box there, which can miss a crossing.)
    const steps = Math.ceil(Math.max(Math.abs(b.x - a.x) / cw, Math.abs(b.y - a.y) / ch) * 2) + 1;
    const seen = new Set<number>();
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const cx = clampCell((a.x + (b.x - a.x) * t - bb.minX) / cw);
      const cy = clampCell((a.y + (b.y - a.y) * t - bb.minY) / ch);
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          const gx = cx + dx;
          const gy = cy + dy;
          if (gx < 0 || gy < 0 || gx >= cells || gy >= cells || seen.has(gx * 1024 + gy)) continue;
          seen.add(gx * 1024 + gy);
          put(gx, gy, i);
        }
      }
    }
  });
  const splits: number[][] = segs.map(() => [0, 1]);
  // Each pair once: segment i meets every later j sharing a cell, stamped so a second shared cell skips it.
  const stamp = new Int32Array(n).fill(-1);
  let tests = 0;
  for (let i = 0; i < n; i += 1) {
    const [ia, ib] = segs[i]!;
    for (const cell of cellsOf[i]!) {
      for (const j of grid.get(cell)!) {
        if (j <= i || stamp[j] === i) continue;
        stamp[j] = i;
        tests += 1;
        const [ja, jb] = segs[j]!;
        const x = lineLine(ia, ib, ja, jb);
        if (x) {
          splits[i]!.push(Math.min(1, Math.max(0, paramOf(ia, ib, x))));
          splits[j]!.push(Math.min(1, Math.max(0, paramOf(ja, jb, x))));
        }
      }
      if (tests > MAX_PAIR_TESTS) return null;
    }
  }
  const g: Graph = { pts: [], adj: [], src: [], edgeSrc: new Map() };
  const index = new Map<number | string, number>();
  // Tolerance-sized bins from the bounds' corner; a number key while it fits, else text.
  const span = Math.max(bb.maxX - bb.minX, bb.maxY - bb.minY) / tol;
  const numeric = span < 4e7;
  const vid = (p: V): number => {
    const kx = Math.round((p.x - bb.minX) / tol);
    const ky = Math.round((p.y - bb.minY) / tol);
    const key = numeric ? kx * 1e8 + ky : `${kx},${ky}`;
    let id = index.get(key);
    if (id === undefined) {
      id = g.pts.length;
      index.set(key, id);
      g.pts.push(p);
      g.adj.push([]);
    }
    return id;
  };
  segs.forEach(([a, b], i) => {
    const ts = [...splits[i]!].sort((l, r) => l - r).filter((t, k, all) => k === 0 || Math.abs(t - all[k - 1]!) >= 1e-12);
    const at = (t: number): V => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    g.src.push([vid(a), owner[i]!]);
    for (let k = 0; k + 1 < ts.length; k += 1) {
      const u = vid(at(ts[k]!));
      const v = vid(at(ts[k + 1]!));
      if (u === v) continue;
      if (!g.edgeSrc.has(edgeKey(u, v))) g.edgeSrc.set(edgeKey(u, v), owner[i]!);
      if (!g.adj[u]!.includes(v)) g.adj[u]!.push(v);
      if (!g.adj[v]!.includes(u)) g.adj[v]!.push(u);
    }
  });
  return g;
}
/** The graph with gaps of up to `gap` between open ends bridged: each open end joins the nearest other open end in reach. */
function buildGap(polys: readonly (readonly Point[])[], tol: number, gap: number): Graph | null {
  const g = build(polys, Math.max(tol, 1e-12));
  if (!g || !(Number.isFinite(gap) && gap > tol)) return g;
  const ends: [V, number][] = [];
  g.adj.forEach((ns, u) => {
    if (ns.length === 1 && ends.length < MAX_GAP_ENDS) ends.push([g.pts[u]!, u]);
  });
  ends.sort((a, b) => a[0].x - b[0].x);
  const joined = ends.map(() => false);
  let budget = MAX_GAP_PAIRS;
  for (let i = 0; i < ends.length; i += 1) {
    if (joined[i]) continue;
    const [pu, u] = ends[i]!;
    let lo = 0;
    let hi = ends.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ends[mid]![0].x < pu.x - gap) lo = mid + 1;
      else hi = mid;
    }
    let best: [number, number] | null = null;
    for (let j = lo; j < ends.length; j += 1) {
      const [pv, v] = ends[j]!;
      if (pv.x > pu.x + gap || budget === 0) break;
      budget -= 1;
      if (j === i || joined[j] || g.adj[u]!.includes(v)) continue;
      const d = dist(pu, pv);
      if (d <= gap && (!best || d < best[0])) best = [d, j];
    }
    if (!best) continue;
    const j = best[1];
    const v = ends[j]![1];
    const first = g.adj[u]![0];
    const owner = first === undefined ? undefined : g.edgeSrc.get(edgeKey(u, first));
    g.adj[u]!.push(v);
    g.adj[v]!.push(u);
    if (owner !== undefined) g.edgeSrc.set(edgeKey(u, v), owner);
    joined[i] = true;
    joined[j] = true;
  }
  return g;
}

/** The face left of half-edge u→v, as vertex ids; null after `maxSteps` edges. */
function trace(g: Graph, u0: number, v0: number, maxSteps: number): number[] | null {
  let u = u0;
  let v = v0;
  const out = [u];
  for (let step = 0; step < maxSteps; step += 1) {
    out.push(v);
    const pv = g.pts[v]!;
    const back = angleOfV(sub(g.pts[u]!, pv));
    const ns = g.adj[v]!;
    let best: [number, number] | null = null;
    for (const w of ns) {
      if (w === u && ns.length > 1) continue;
      let cw = normAngle(back - angleOfV(sub(g.pts[w]!, pv)));
      if (cw < 1e-12) cw = TAU;
      if (!best || cw < best[0]) best = [cw, w];
    }
    if (!best) return null;
    u = v;
    v = best[1];
    if (u === u0 && v === v0) {
      out.pop();
      return out;
    }
  }
  return null;
}

const pointsOf = (g: Graph, ids: readonly number[]): Point[] => ids.map((i) => toP(g.pts[i]!));

/** The face around `p`, counter-clockwise vertex ids, trying ray hits to +x from the nearest out. */
function outerFace(g: Graph, p: V): number[] | null {
  const hits: [number, number, number][] = [];
  g.adj.forEach((ns, u) => {
    for (const v of ns) {
      if (u >= v) continue;
      const a = g.pts[u]!;
      const b = g.pts[v]!;
      if (a.y > p.y !== b.y > p.y) {
        const x = a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y);
        if (x > p.x) hits.push([x, u, v]);
      }
    }
  });
  hits.sort((l, r) => l[0] - r[0]);
  const maxSteps = Math.max(16, g.pts.length * 2);
  for (const [, a, b] of hits.slice(0, 64)) {
    const pa = g.pts[a]!;
    const pb = g.pts[b]!;
    const [u, v] = cross(sub(pb, pa), sub(p, pa)) > 0 ? [a, b] : [b, a];
    const ids = trace(g, u, v, maxSteps);
    if (!ids || ids.length < 3) continue;
    const lp = pointsOf(g, ids);
    if (shoelace(lp) > 0 && pointInPolygon(lp, toP(p))) return ids;
  }
  return null;
}
/** Connected component id of every vertex. */
function components(g: Graph): number[] {
  const comp = g.pts.map(() => -1);
  let next = 0;
  for (let start = 0; start < g.pts.length; start += 1) {
    if (comp[start] !== -1) continue;
    const stack = [start];
    while (stack.length > 0) {
      const u = stack.pop()!;
      if (comp[u] !== -1) continue;
      comp[u] = next;
      stack.push(...g.adj[u]!);
    }
    next += 1;
  }
  return comp;
}

/** The graph without dangling ends: degree-one vertices go until none remain, so only edges on cycles stay. */
function prune(g: Graph): Graph {
  const adj = g.adj.map((ns) => [...ns]);
  const stack = adj.flatMap((ns, u) => (ns.length === 1 ? [u] : []));
  while (stack.length > 0) {
    const u = stack.pop()!;
    if (adj[u]!.length !== 1) continue;
    const ns = adj[u]!;
    adj[u] = [];
    for (const v of ns) {
      adj[v] = adj[v]!.filter((w) => w !== u);
      if (adj[v]!.length === 1) stack.push(v);
    }
  }
  return { pts: g.pts, adj, src: [], edgeSrc: new Map() };
}

/** The outline of the outside of a group on cycles, counter-clockwise from its leftmost (then lowest) vertex `u`. */
function outside(core: Graph, u: number, steps: number): Point[] | null {
  const pu = core.pts[u]!;
  let best: [number, number] | null = null;
  for (const w of core.adj[u]!) {
    const a = angleOfV(sub(core.pts[w]!, pu));
    const signed = a > Math.PI ? a - TAU : a;
    if (!best || signed > best[0]) best = [signed, w];
  }
  if (!best) return null;
  const ids = trace(core, u, best[1], steps);
  return ids ? pointsOf(core, ids).reverse() : null;
}

const leftLow = (q: V, b: V): boolean => q.x < b.x || (q.x === b.x && q.y < b.y);

type Group = { start: number; edges: number; sources: number[]; outline?: Point[] | null };
type Groups = { comp: number[]; core: Graph; groups: Map<number, Group> };
const groupCache = new WeakMap<Graph, Groups>();

/** Each connected group of curves on cycles, with its leftmost (then lowest) vertex: worked out once per graph. */
function groupsOf(g: Graph): Groups {
  const hit = groupCache.get(g);
  if (hit) return hit;
  const comp = components(g);
  const core = prune(g);
  const groups = new Map<number, Group>();
  core.adj.forEach((ns, u) => {
    if (ns.length === 0) return;
    const c = comp[u]!;
    const group = groups.get(c);
    if (!group) groups.set(c, { start: u, edges: ns.length, sources: [] });
    else {
      group.edges += ns.length;
      if (leftLow(core.pts[u]!, core.pts[group.start]!)) group.start = u;
    }
  });
  for (const [v, k] of g.src) groups.get(comp[v]!)?.sources.push(k);
  for (const group of groups.values()) group.sources = [...new Set(group.sources)].sort((l, r) => l - r);
  const out = { comp, core, groups };
  groupCache.set(g, out);
  return out;
}

/** Outlines of the groups of curves inside the face `outer` (vertex ids into `g`). */
function islandsOf(g: Graph, outer: readonly number[], p: V): Island[] {
  const { comp, core, groups } = groupsOf(g);
  const outerComp = new Set(outer.map((i) => comp[i]!));
  const outerPts = pointsOf(g, outer);
  const ob = boundsOf(outer.map((i) => g.pts[i]!));
  const out: Island[] = [];
  const pp = toP(p);
  for (const [c, group] of [...groups.entries()].sort((l, r) => l[0] - r[0])) {
    if (out.length >= MAX_ISLANDS) break;
    if (outerComp.has(c)) continue;
    const pu = core.pts[group.start]!;
    if (!boxHas(ob, pu) || !pointInPolygon(outerPts, toP(pu))) continue;
    if (group.outline === undefined) group.outline = outside(core, group.start, group.edges + 4);
    const lp = group.outline;
    if (!lp || lp.length < 3) continue;
    const area = shoelace(lp);
    if (!Number.isFinite(area) || area <= 0 || !boxHasBox(ob, boundsOf(lp.map(toV))) || pointInPolygon(lp, pp)) continue;
    out.push({ outline: lp, sources: group.sources });
  }
  return out;
}

/** The curves as a planar graph, split at every crossing, gaps up to `gap` bridged. Build once, then ask `boundaryIn` many times. */
export type RegionGraph = { readonly graph: Graph | null };

export function regionGraph(polys: readonly (readonly Point[])[], tol: number, gap = 0): RegionGraph {
  return { graph: buildGap(polys, tol, gap) };
}

/** The closed loop around `p` and the islands inside it, in a graph `regionGraph` built; null when `p` is not enclosed. */
export function boundaryIn(region: RegionGraph, p: Point): Boundary | null {
  const g = region.graph;
  if (!g || !finite(toV(p))) return null;
  const ids = outerFace(g, toV(p));
  if (!ids) return null;
  const outerSources = [...new Set(ids.flatMap((u, i) => {
    const k = g.edgeSrc.get(edgeKey(u, ids[(i + 1) % ids.length]!));
    return k === undefined ? [] : [k];
  }))].sort((l, r) => l - r);
  return { outer: pointsOf(g, ids), islands: islandsOf(g, ids, toV(p)), outerSources };
}

/** The closed loop around `p`, counter-clockwise, or null. */
export function enclosingLoop(polys: readonly (readonly Point[])[], p: Point, tol: number, gap = 0): Point[] | null {
  const g = buildGap(polys, tol, gap);
  const ids = g ? outerFace(g, toV(p)) : null;
  return g && ids ? pointsOf(g, ids) : null;
}

/** The closed loop around `p` and the islands inside it; null when `p` is not enclosed. Gaps up to `gap` close (HPGAPTOL). */
export function boundaryAt(polys: readonly (readonly Point[])[], p: Point, tol: number, gap = 0): Boundary | null {
  if (!finite(toV(p))) return null;
  return boundaryIn(regionGraph(polys, tol, gap), p);
}

/** The outside outline of curves that together close an area, or null when they close nothing or form more than one group. */
export function outline(polys: readonly (readonly Point[])[], tol: number, gap = 0): Point[] | null {
  const g = buildGap(polys, tol, gap);
  if (!g) return null;
  const core = prune(g);
  const comp = components(core);
  let startAt: number | null = null;
  let group: number | null = null;
  let edges = 0;
  for (let u = 0; u < core.adj.length; u += 1) {
    const ns = core.adj[u]!;
    if (ns.length === 0) continue;
    if (group !== null && group !== comp[u]) return null;
    group = comp[u]!;
    edges += ns.length;
    if (startAt === null || leftLow(core.pts[u]!, core.pts[startAt]!)) startAt = u;
  }
  if (startAt === null) return null;
  const lp = outside(core, startAt, edges + 4);
  return lp && lp.length >= 3 && shoelace(lp) > 0 ? lp : null;
}

/** A point strictly inside a closed polygon (either way round): the middle of the widest span of a level line through it. */
export function interiorPoint(poly: readonly Point[]): Point | null {
  const b = boundsOf(poly.map(toV));
  if (poly.length < 3 || boxEmpty(b) || b.maxY - b.minY <= 0) return null;
  let best: [number, Point] | null = null;
  for (const f of [0.5, 0.381966, 0.618034, 0.25, 0.75]) {
    const y = b.minY + (b.maxY - b.minY) * f;
    const xs: number[] = [];
    poly.forEach((a, i) => {
      const c = poly[(i + 1) % poly.length]!;
      if (a.yIn > y !== c.yIn > y) xs.push(a.xIn + ((c.xIn - a.xIn) * (y - a.yIn)) / (c.yIn - a.yIn));
    });
    xs.sort((l, r) => l - r);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const width = xs[k + 1]! - xs[k]!;
      if (Number.isFinite(width) && (!best || width > best[0])) best = [width, { xIn: (xs[k]! + xs[k + 1]!) / 2, yIn: y }];
    }
  }
  return best && best[0] > 0 ? best[1] : null;
}
