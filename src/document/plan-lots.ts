import { insideRing } from "./camera-area.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * Lots that touch, joined into one site edge (blind test 5 job 01, Red Bank Marine Park, round 6 gap 2: the park spans
 * several tax lots, so no one closed line on the bid plan's "parcels" layer holds every camera, and the coverage area
 * stayed an outline typed by hand). A plain geometry rule, no guessing:
 *
 * - The lines on one lot line layer are cut where they meet or cross, and lines that lead nowhere (a lot line running off
 *   the cropped plan) are dropped. What is left splits the plan into lots: the faces of the drawing, as a planar map
 *   reads them.
 * - Each camera stands in the smallest lot round it. Lots that hold cameras join where they share an edge.
 * - They are offered only when every camera stands in a lot and the joined lots make one closed outline. Lots that meet
 *   at a corner only, or stand apart (a street between them), make no outline, and the caller says what to trace.
 * - A lot with no camera that the joined lots wrap all round (a building's own lot in the park) is inside the outline.
 *
 * EDC's Red Bank layout (RB MARINE PARK Layout 7/30/2025, p.1) covers the park and both of its lots as one site.
 */

type P = ConePoint;

/** Points this close (Viewport inches) are one point: CAD lines that meet at a corner (plan-boundary.ts SNAP_IN). */
const SNAP = 0.02;

/** Every run cut into segments, each cut where another segment meets or crosses it. */
function cutSegments(runs: readonly (readonly P[])[]): [P, P][] {
  const segs: [P, P][] = [];
  for (const run of runs) for (let i = 1; i < run.length; i += 1) if (Math.hypot(run[i]!.xIn - run[i - 1]!.xIn, run[i]!.yIn - run[i - 1]!.yIn) > 1e-9) segs.push([run[i - 1]!, run[i]!]);
  const cuts: number[][] = segs.map(() => []);
  const box = segs.map(([a, b]) => [Math.min(a.xIn, b.xIn) - SNAP, Math.min(a.yIn, b.yIn) - SNAP, Math.max(a.xIn, b.xIn) + SNAP, Math.max(a.yIn, b.yIn) + SNAP] as const);
  /** Where `p` falls along segment i, 0 to 1, when it lies on it (within SNAP), else null. */
  const along = (i: number, p: P): number | null => {
    const [a, b] = segs[i]!;
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const t = ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / (dx * dx + dy * dy);
    if (t <= 0 || t >= 1) return null;
    return Math.hypot(p.xIn - (a.xIn + t * dx), p.yIn - (a.yIn + t * dy)) <= SNAP ? t : null;
  };
  for (let i = 0; i < segs.length; i += 1) {
    const [a, b] = segs[i]!;
    const bi = box[i]!;
    for (let j = i + 1; j < segs.length; j += 1) {
      const bj = box[j]!;
      if (bj[0] > bi[2] || bj[2] < bi[0] || bj[1] > bi[3] || bj[3] < bi[1]) continue;
      const [c, d] = segs[j]!;
      // An end of one on the other's middle (a T where lot lines meet).
      for (const [k, p] of [[i, c], [i, d], [j, a], [j, b]] as const) {
        const t = along(k, p);
        if (t !== null) cuts[k]!.push(t);
      }
      // A crossing in both middles.
      const den = (b.xIn - a.xIn) * (d.yIn - c.yIn) - (b.yIn - a.yIn) * (d.xIn - c.xIn);
      if (Math.abs(den) < 1e-12) continue;
      const t = ((c.xIn - a.xIn) * (d.yIn - c.yIn) - (c.yIn - a.yIn) * (d.xIn - c.xIn)) / den;
      const u = ((c.xIn - a.xIn) * (b.yIn - a.yIn) - (c.yIn - a.yIn) * (b.xIn - a.xIn)) / den;
      if (t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9) {
        cuts[i]!.push(t);
        cuts[j]!.push(u);
      }
    }
  }
  const out: [P, P][] = [];
  segs.forEach(([a, b], i) => {
    const ts = [0, ...cuts[i]!.sort((x, y) => x - y), 1];
    for (let k = 1; k < ts.length; k += 1) {
      const at = (t: number): P => ({ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t });
      out.push([at(ts[k - 1]!), at(ts[k]!)]);
    }
  });
  return out;
}

/** The plan's lines as a graph: points within SNAP made one, each edge once, lines that lead nowhere dropped. */
function lotGraph(runs: readonly (readonly P[])[]): { nodes: P[]; next: Set<number>[] } {
  const nodes: P[] = [];
  const grid = new Map<string, number[]>();
  const cell = (v: number) => Math.floor(v / SNAP);
  const nodeAt = (p: P): number => {
    const cx = cell(p.xIn);
    const cy = cell(p.yIn);
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      for (let y = cy - 1; y <= cy + 1; y += 1) {
        for (const n of grid.get(`${x},${y}`) ?? []) if (Math.hypot(nodes[n]!.xIn - p.xIn, nodes[n]!.yIn - p.yIn) <= SNAP) return n;
      }
    }
    nodes.push(p);
    grid.set(`${cx},${cy}`, [...(grid.get(`${cx},${cy}`) ?? []), nodes.length - 1]);
    return nodes.length - 1;
  };
  const next: Set<number>[] = [];
  for (const [a, b] of cutSegments(runs)) {
    const u = nodeAt(a);
    const v = nodeAt(b);
    while (next.length < nodes.length) next.push(new Set());
    if (u === v) continue;
    next[u]!.add(v);
    next[v]!.add(u);
  }
  while (next.length < nodes.length) next.push(new Set());
  // A line that leads nowhere bounds no lot: drop its ends until every point left joins two lines or more.
  const loose = next.flatMap((set, n) => (set.size === 1 ? [n] : []));
  while (loose.length) {
    const n = loose.pop()!;
    if (next[n]!.size !== 1) continue;
    const [m] = next[n]!;
    next[n]!.clear();
    next[m!]!.delete(n);
    if (next[m!]!.size === 1) loose.push(m!);
  }
  return { nodes, next };
}

/** Signed area: positive for the lots the walk below traces, negative for the outside of each group of lots. */
function signedSqIn(ring: readonly P[]): number {
  let sum = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    sum += a.xIn * b.yIn - b.xIn * a.yIn;
  });
  return sum / 2;
}

export type Lot = { readonly ring: P[]; readonly sqIn: number; /** Its edges, as "u,v" with u < v, node numbers. */ readonly edges: readonly string[] };

const edgeKey = (u: number, v: number): string => (u < v ? `${u},${v}` : `${v},${u}`);

/**
 * The lots the lines close: each bounded face of the drawing, walked with the lot on its left (at each point the walk
 * turns onto the next line clockwise from the one it came in on). The outside of each group of lots walks the other way,
 * so its area is negative, and it is left out.
 */
export function planLots(runs: readonly (readonly P[])[]): Lot[] {
  return lotsOf(runs).lots;
}

function lotsOf(runs: readonly (readonly P[])[]): { nodes: P[]; lots: Lot[] } {
  const { nodes, next } = lotGraph(runs);
  const angle = (u: number, v: number) => Math.atan2(nodes[v]!.yIn - nodes[u]!.yIn, nodes[v]!.xIn - nodes[u]!.xIn);
  const around = next.map((set, u) => [...set].sort((a, b) => angle(u, a) - angle(u, b)));
  const seen = new Set<string>();
  const lots: Lot[] = [];
  for (let u0 = 0; u0 < nodes.length; u0 += 1) {
    for (const v0 of around[u0]!) {
      if (seen.has(`${u0}>${v0}`)) continue;
      const walk: number[] = [];
      const edges: string[] = [];
      let [u, v] = [u0, v0];
      for (let guard = 0; guard < 100000 && !seen.has(`${u}>${v}`); guard += 1) {
        seen.add(`${u}>${v}`);
        walk.push(u);
        edges.push(edgeKey(u, v));
        const list = around[v]!;
        const at = list.indexOf(u);
        const w = list[(at - 1 + list.length) % list.length]!;
        [u, v] = [v, w];
      }
      const ring = walk.map((n) => nodes[n]!);
      const sqIn = signedSqIn(ring);
      if (sqIn > 1e-6) lots.push({ ring, sqIn, edges });
    }
  }
  return { nodes, lots };
}

/** Joined lots: the outline, how many lots it joins, or why it made none. */
export type JoinedLots = { readonly ring: P[]; readonly lots: number } | { readonly ring: null; readonly lots: number; readonly why: "noLot" | "apart" };

/**
 * The lots that hold the cameras, joined where they share an edge, as one closed outline: the edges only one of them
 * has, chained end to end. Null `ring` when a camera stands in no lot, or the lots make no one outline round every camera.
 */
export function joinLots(runs: readonly (readonly P[])[], cameras: readonly P[]): JoinedLots | null {
  if (cameras.length === 0) return null;
  const { nodes, lots } = lotsOf(runs);
  if (lots.length === 0) return null;
  const picked = new Set<Lot>();
  for (const camera of cameras) {
    const round = lots.filter((lot) => insideRing(camera, lot.ring)).sort((a, b) => a.sqIn - b.sqIn)[0];
    if (!round) return { ring: null, lots: picked.size, why: "noLot" };
    picked.add(round);
  }
  // An edge two picked lots share is inside the joined outline; one only one has is on it.
  const count = new Map<string, number>();
  for (const lot of picked) for (const key of lot.edges) count.set(key, (count.get(key) ?? 0) + 1);
  const outer = [...count].filter(([, n]) => n === 1).map(([key]) => key.split(",").map(Number) as [number, number]);
  const ends = new Map<number, number[]>();
  for (const [u, v] of outer) {
    ends.set(u, [...(ends.get(u) ?? []), v]);
    ends.set(v, [...(ends.get(v) ?? []), u]);
  }
  // Lots that meet at a corner only pinch the outline into two: no one outline, so nothing is offered.
  if ([...ends.values()].some((list) => list.length !== 2)) return { ring: null, lots: picked.size, why: "apart" };
  const used = new Set<number>();
  const rings: P[][] = [];
  for (const start of ends.keys()) {
    if (used.has(start)) continue;
    const ring: number[] = [start];
    used.add(start);
    for (let at = start, from = -1; ; ) {
      const to = ends.get(at)!.find((n) => n !== from && !used.has(n));
      if (to === undefined) break;
      ring.push(to);
      used.add(to);
      [from, at] = [at, to];
    }
    rings.push(ring.map((n) => nodes[n]!));
  }
  // The one outline round every camera; any other is a lot the joined lots wrap (a hole), inside the outline.
  const round = rings.filter((ring) => cameras.every((p) => insideRing(p, ring)));
  if (round.length !== 1) return { ring: null, lots: picked.size, why: "apart" };
  return { ring: round[0]!, lots: picked.size };
}
