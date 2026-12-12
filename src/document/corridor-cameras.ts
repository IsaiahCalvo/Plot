import type { CameraSpot } from "./camera-area.ts";
import { insideRing } from "./camera-area.ts";
import { distinctRuns, feetAlong, type MeasuredCorridor } from "./corridor-walk.ts";
import type { Device } from "./device.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * Which cameras count for a corridor measured off the plan's lines, and how many heads each gives it (KAL-612 set 7
 * fixes 121). A corridor takes one camera for each 50 ft (camera-room-rules.ts CORRIDOR_FT_EACH), and the real designs
 * meet that count in heads, not in cameras:
 * - The engineer's school designs hang dual heads along their corridors and 3-head and 4-head cameras where corridors
 *   meet. Blind test 7 job 04 (St. Joseph High School, T106A to T107E): about 2,600 ft of named corridor carry some 35
 *   cameras but about 75 heads; job 03 (T101 to T105B): about 2,800 ft carry some 48 cameras and about 85 heads. One
 *   head each 50 ft asks 72 and 73 heads there, near the designs; counted as cameras it asked twice the cameras they hang.
 * - Schneider's Galaxy level 9 (blind test 7 job 01, SEC-B01W and B01E p.4 to p.5) hangs single domes, 3 down each core
 *   corridor of about 100 to 130 ft, one at each end and one between: as the 50 ft rule asks.
 * So each head that looks down the corridor counts: a dual head aimed along it counts 2, a multisensor where corridors
 * meet counts the heads that face each one, for each corridor (T106A: a CM5 at a T, a CM7 at a crossing).
 */

/** A head looks down a corridor when its view takes in the corridor's line this far from the camera or farther, in feet. */
export const FACING_FT = 10;

/**
 * A stretch of its own shorter than this, in feet, that opens off another named corridor, is a stub of that corridor and
 * takes no count of its own: the cameras at its mouth see into it. Job 04 leaves 10 of its 12 named stubs of 13 to 29 ft
 * with no camera (B105 at 13 ft, off South Corridor B103; the 25 ft stubs on T107B), job 01 its 15 and 25 ft ones (p.7).
 */
export const CORRIDOR_STUB_FT = 30;

/**
 * How far, wall to wall, a stretch shorter than CORRIDOR_STUB_FT may stand from another named corridor and still be its
 * side stub, in feet (KAL-612 set 7 fixes 125). The real designs leave such side stretches to the cameras of the corridor
 * beside them: job 03's 19 ft HALLWAY on T105B (B06) stands 21 ft from CORR. and 28 ft from its crossing camera, job 04's
 * 29 ft stretch on T106A (B01) 4 ft from its corridor, and job 01's 25 and 15 ft stretches by the level 10 kitchen (p.7)
 * 26 and 27 ft from theirs; none carries a camera. The short stretches that do carry one stand 47 ft (job 04 T107A, a CM9)
 * and 72 ft (job 03 T101, a CM1) from any other named corridor: corridors of their own.
 */
export const STUB_NEAR_FT = 30;

/**
 * How far past half a measured corridor's width a camera may stand and still hang in it, in feet: a camera on the
 * corridor's wall, as job 04's C-1-52 hangs 4.8 ft off the line of the 7.1 ft wide Hallway C181 (B01).
 */
export const WALL_FT = 2;

/** A placed camera and its spot. */
type PlacedCamera = { readonly device: Device; readonly p: ConePoint };

/** What a corridor counts: its size, or none for a stretch another name measured, a stub or a twin counted elsewhere. */
export type CorridorCount = {
  readonly at: ConePoint;
  readonly size?: { readonly sqFt: number; readonly longFt: number };
  /** Heads that look down it, all told. */
  readonly heads: number;
  /** The cameras counted, each once, with the heads each gives. */
  readonly cameras: readonly CountedCamera[];
  /** A stub of another corridor: no count of its own. */
  readonly stub?: boolean;
  /** Its own stretch, a point each foot or so: where a dual head would hang (corridor-dual-heads.ts). */
  readonly line?: readonly ConePoint[];
};

/** A camera a corridor counted: `hung` when it hangs in this corridor (the one it stands nearest), `single` for one head. */
export type CountedCamera = { readonly device: Device; readonly heads: number; readonly at?: ConePoint; readonly hung?: boolean; readonly single?: boolean };

const dist = (a: ConePoint, b: ConePoint) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
const nearest = (p: ConePoint, points: readonly ConePoint[]) => points.reduce((best, q) => Math.min(best, dist(p, q)), Infinity);

/**
 * Each measured corridor's own stretch (corridor-walk.ts distinctRuns) and the heads that count for it. A camera counts
 * for a corridor when it stands along its line (within half its width and WALL_FT), on the stretch another name walked,
 * or within a corridor's width (10 ft at the least) past either end of its walk, as a camera where corridors meet does.
 * Of such a camera, each head whose view takes in the corridor's floor FACING_FT or farther away counts. A camera that
 * stands along a corridor counts for the corridor it stands nearest at the least once, as before, and a dual head or
 * more twice, whatever its aim, unless its heads were aimed one by one: then each counts only where it looks (#656).
 * One camera can count for every corridor its heads look down.
 */
export function corridorCounts(corridors: readonly MeasuredCorridor[], placed: readonly PlacedCamera[], spots: readonly CameraSpot[], perFt: number | null, edge: number): CorridorCount[] {
  if (!perFt || corridors.length === 0) return [];
  const own = distinctRuns(corridors.map((one) => one.run), perFt);
  const paths = corridors.map((one) => feetAlong(one.run.path, perFt));
  const cones = new Map(spots.map((spot) => [spot.device.id, spot.cone]));
  // A width read off the lines can be a foot short, so a camera hung on the corridor's wall stands up to WALL_FT past it.
  const reachOf = (i: number) => (corridors[i]!.run.widthFt / 2) * perFt + Math.max(edge, WALL_FT * perFt);
  // The corridor each camera stands nearest, of those it stands along: where a camera that faces none counts.
  const home = new Map<string, number>();
  for (const cam of placed) {
    let best = -1;
    let bestD = Infinity;
    own.forEach((part, i) => {
      if (!part) return;
      const d = nearest(cam.p, part.points);
      if (d <= reachOf(i) && d < bestD) [best, bestD] = [i, d];
    });
    if (best >= 0) home.set(cam.device.id, best);
  }
  return corridors.map((one, i): CorridorCount => {
    const part = own[i];
    if (!part || (one.twin && !one.twin.counted)) return { at: one.at, heads: 0, cameras: [] };
    const width = one.run.widthFt;
    const size = { sqFt: Math.round(part.lengthFt * width), longFt: part.lengthFt };
    // A short stretch that opens off another named corridor is that corridor's stub.
    // One that stands within STUB_NEAR_FT of another named corridor is that corridor's side stub (fixes 125).
    const opensOff = own.some((other, j) => other && j !== i && part.points.some((p) => nearest(p, other.points) <= ((width + corridors[j]!.run.widthFt) / 2 + STUB_NEAR_FT) * perFt));
    if (part.lengthFt < CORRIDOR_STUB_FT && opensOff) return { at: one.at, size, heads: 0, cameras: [], stub: true };
    const reach = reachOf(i);
    const ends = [paths[i]![0], paths[i]![paths[i]!.length - 1]].filter((p): p is ConePoint => !!p);
    const pastEnd = Math.max(width, FACING_FT) * perFt + edge;
    const far = FACING_FT * perFt;
    const floor = acrossPoints(part.points, width * perFt);
    const cameras = placed.flatMap((cam) => {
      const along = nearest(cam.p, part.points) <= reach;
      const near = along || nearest(cam.p, paths[i]!) <= reach || ends.some((p) => dist(cam.p, p) <= pastEnd);
      if (!near) return [];
      const rings = cones.get(cam.device.id) ?? [];
      const facing = rings.filter((ring) => floor.some((p) => dist(p, cam.p) >= far && insideRing(p, ring))).length;
      // A camera hung in the corridor counts once at the least, and a dual head or more twice: it looks both ways down
      // the corridor it hangs in, as the dual head offered under `or` stands for two domes.
      // Heads he aimed one by one (`device view --heads`) count only where they look: two heads set across the corridor
      // look at its walls (tester report #656).
      const aimed = (cam.device.view?.headOffsetsDeg?.length ?? 0) > 1;
      const least = along && home.get(cam.device.id) === i && !aimed ? Math.min(2, Math.max(1, rings.length)) : 0;
      const heads = Math.max(facing, least);
      const hung = along && home.get(cam.device.id) === i;
      return heads > 0 ? [{ device: cam.device, heads, at: cam.p, ...(hung ? { hung } : {}), ...(rings.length <= 1 ? { single: true } : {}) }] : [];
    });
    return { at: one.at, size, heads: cameras.reduce((sum, cam) => sum + cam.heads, 0), cameras, line: part.points };
  });
}

/**
 * The corridor's floor as points a head may see: its line, and a line each side of it a third of its width out (a head
 * of a camera hung where corridors meet sees the corridor's side, not always its middle).
 */
function acrossPoints(points: readonly ConePoint[], widthIn: number): ConePoint[] {
  const out: ConePoint[] = [...points];
  points.forEach((p, k) => {
    const [a, b] = [points[Math.max(0, k - 1)]!, points[Math.min(points.length - 1, k + 1)]!];
    const len = dist(a, b);
    if (!(len > 0)) return;
    const [nx, ny] = [-(b.yIn - a.yIn) / len, (b.xIn - a.xIn) / len];
    for (const side of [-1, 1]) out.push({ xIn: p.xIn + (side * nx * widthIn) / 3, yIn: p.yIn + (side * ny * widthIn) / 3 });
  });
  return out;
}

/** A counted camera as a row names it: its tag, and its heads when it gives more than one. */
export const countedTag = (cam: Pick<CountedCamera, "device" | "heads">): string => (cam.heads > 1 ? `${cam.device.name} (${cam.heads} heads)` : cam.device.name);
