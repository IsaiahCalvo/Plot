import { insideRing } from "./camera-area.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * The area a site job's cameras cover, read off the plan when the plan draws it (blind test 5 job 01, Red Bank Marine
 * Park, round 5 gap 2: the coverage area was an outline typed by hand in Viewport inches, though the bid plan's CAD
 * layers draw the lot lines). A plain rule, no guessing:
 *
 * - Only lines on a layer whose name says it is a site's edge count: a property line, parcel, boundary, limit of work or
 *   limit of disturbance first, a fence after. That is how civil sets name them (the National CAD Standard's C-PROP and
 *   V-PROP-LINE, AutoCAD Civil 3D's parcel layers; the Red Bank bid plan keeps "parcels" and "EX-FENC-L").
 * - Pieces join end to end only where exactly two meet, so a line that branches never closes a ring by a choice Plot made.
 * - The ring offered is the smallest closed one that holds every camera on the Sheet. None: Plot offers nothing and says
 *   in one line what to trace. Red Bank's park spans several tax lots, so no one lot line holds all its cameras.
 */

/** A stroked run on the plan, in Viewport inches, and the CAD layer it is drawn on. */
export type LayerRun = { readonly layer: string; readonly points: readonly ConePoint[] };
export type PlanBoundary = { readonly layer: string; readonly kind: "line" | "fence"; readonly ring: ConePoint[]; readonly sqIn: number };

const LINE_LAYER = /PROP(?:ERTY)?[\s_-]*(?:LINE|LN)|V-PROP|C-PROP|PARCEL|BOUNDARY|BNDRY|BNDY|LIMIT[\s_-]*OF[\s_-]*(?:WORK|DISTURB)|(?:^|[\s_|-])(?:LOW|LOD|PL)(?:$|[\s_-])/i;
const FENCE_LAYER = /FENC/i;

/** "line" for a property line, parcel or limit layer, "fence" for a fence, else null. */
export function boundaryLayerKind(layer: string): "line" | "fence" | null {
  const name = layer.split("|").pop() ?? layer;
  if (LINE_LAYER.test(name)) return "line";
  return FENCE_LAYER.test(name) ? "fence" : null;
}

/** Ends this close (Viewport inches) are one point: CAD lines that meet at a corner. */
const SNAP_IN = 0.02;

const near = (a: ConePoint, b: ConePoint): boolean => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn) <= SNAP_IN;

/** Area of a ring, square Viewport inches. */
export function ringSqIn(ring: readonly ConePoint[]): number {
  let sum = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    sum += a.xIn * b.yIn - b.xIn * a.yIn;
  });
  return Math.abs(sum / 2);
}

/** Closed rings from runs: a run that closes on itself, or runs joined end to end where exactly two ends meet. */
export function closedRings(runs: readonly (readonly ConePoint[])[]): ConePoint[][] {
  const open: ConePoint[][] = [];
  const rings: ConePoint[][] = [];
  for (const run of runs) {
    if (run.length < 2) continue;
    if (run.length >= 4 && near(run[0]!, run[run.length - 1]!)) rings.push(run.slice(0, -1));
    else open.push([...run]);
  }
  // How many open ends sit at a point: a join only where exactly two meet.
  const endsAt = (p: ConePoint): number => open.reduce((n, run) => n + (near(run[0]!, p) ? 1 : 0) + (near(run[run.length - 1]!, p) ? 1 : 0), 0);
  const used = new Set<number>();
  for (let i = 0; i < open.length; i += 1) {
    if (used.has(i)) continue;
    used.add(i);
    let chain = [...open[i]!];
    for (let grow = true; grow && !near(chain[0]!, chain[chain.length - 1]!); ) {
      grow = false;
      const end = chain[chain.length - 1]!;
      if (endsAt(end) !== 2) break;
      for (let j = 0; j < open.length; j += 1) {
        if (used.has(j)) continue;
        const run = open[j]!;
        if (near(run[0]!, end)) chain = [...chain, ...run.slice(1)];
        else if (near(run[run.length - 1]!, end)) chain = [...chain, ...[...run].reverse().slice(1)];
        else continue;
        used.add(j);
        grow = true;
        break;
      }
    }
    if (chain.length >= 4 && near(chain[0]!, chain[chain.length - 1]!)) rings.push(chain.slice(0, -1));
  }
  return rings;
}

/** Drop points that lie within `tol` of the line through their neighbors (Douglas-Peucker on a closed ring). */
function simplify(ring: readonly ConePoint[], tol = 0.03): ConePoint[] {
  const line = (pts: readonly ConePoint[]): ConePoint[] => {
    if (pts.length < 3) return [...pts];
    const a = pts[0]!;
    const b = pts[pts.length - 1]!;
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn) || 1;
    let far = 0;
    let at = 0;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const d = Math.abs((b.xIn - a.xIn) * (a.yIn - pts[i]!.yIn) - (a.xIn - pts[i]!.xIn) * (b.yIn - a.yIn)) / len;
      if (d > far) [far, at] = [d, i];
    }
    if (far <= tol) return [a, b];
    return [...line(pts.slice(0, at + 1)).slice(0, -1), ...line(pts.slice(at))];
  };
  const out = line([...ring, ring[0]!]).slice(0, -1);
  return out.length >= 3 ? out : [...ring];
}

const round2 = (p: ConePoint): ConePoint => ({ xIn: Math.round(p.xIn * 100) / 100, yIn: Math.round(p.yIn * 100) / 100 });

/**
 * The site's edge on the plan: the smallest closed ring on a property line, parcel or limit layer that holds every
 * camera, else the smallest on a fence layer, else null.
 */
export function planBoundary(runs: readonly LayerRun[], cameras: readonly ConePoint[]): PlanBoundary | null {
  if (cameras.length === 0) return null;
  for (const kind of ["line", "fence"] as const) {
    const byLayer = new Map<string, ConePoint[][]>();
    for (const run of runs) if (boundaryLayerKind(run.layer) === kind) byLayer.set(run.layer, [...(byLayer.get(run.layer) ?? []), [...run.points]]);
    let best: PlanBoundary | null = null;
    for (const [layer, list] of byLayer) {
      for (const ring of closedRings(list)) {
        if (!cameras.every((p) => insideRing(p, ring))) continue;
        const sqIn = ringSqIn(ring);
        if (!best || sqIn < best.sqIn) best = { layer, kind, ring: simplify(ring).map(round2), sqIn: Math.round(sqIn * 100) / 100 };
      }
    }
    if (best) return best;
  }
  return null;
}

/** The outline as `--area` takes it: "x,y x,y x,y". */
export const ringText = (ring: readonly ConePoint[]): string => ring.map((p) => `${p.xIn},${p.yIn}`).join(" ");
