import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { paperInPerFt } from "./range-resolve.ts";
import type { Sheet } from "./sheet.ts";
import type { ConePoint } from "./view-cone-geometry.ts";
import { viewCone } from "./view-cone-geometry.ts";
import { purposeOf, type ViewPurpose } from "./view-cone.ts";
import { aimOptics, planWalls, sheetPlanScale } from "./view-cone-resolve.ts";
import { lensForModel } from "./typical-gen/camera-lens.ts";

/**
 * How much of an area a plan's cameras see, and how many cameras it takes (blind test 5 job 01, Red Bank Marine Park,
 * gap 2: paging has `paging coverage --area` for horns, cameras had nothing, so a park and two lots could not be shown
 * covered). Each camera's cone is the one the plan draws, at its full reach: the lens's field of view (its maker's data
 * sheet, camera-lens.ts), aimed as he set it, out to where it still gives its purpose's pixels on the floor (Observe,
 * 62 px/m, IEC 62676-4), stopped at traced Walls. A hint only: Plot changes nothing.
 */

export type CameraSpot = { readonly device: Device; readonly product: string; readonly reachFt: number; readonly angleDeg: number; readonly heads: number; readonly sqFt: number; readonly cone: readonly (readonly ConePoint[])[]; readonly purpose: ViewPurpose; readonly heightFt: number | null };

/** The level each camera is measured at; undefined keeps its own (its View's purpose, else Observe). */
export type PurposeFor = (device: Device) => ViewPurpose | undefined;

export type CameraAreaCoverage = {
  readonly areaSqFt: number;
  readonly coveredPercent: number;
  /** The spot in the area farthest from any camera's view, Viewport inches, and how far that is. */
  readonly farthestAt: ConePoint | null;
  readonly farthestFt: number;
  readonly cameras: readonly CameraSpot[];
  /** For each camera model on the Sheet: how many of it the area takes at the least, its views laid edge to edge. */
  readonly takes: readonly { readonly product: string; readonly sqFtEach: number; readonly atLeast: number }[];
  /** The sample points no camera sees, Viewport inches, and the floor each sample stands for. */
  readonly missed: readonly ConePoint[];
  readonly sampleSqFt: number;
  /** The share of the area two cameras or more see: the overlap that keeps a spot seen when one camera is blocked. */
  readonly seenByTwoPercent: number;
  /** The sample points one camera alone sees: where the next camera for overlap goes (camera-gaps.ts). */
  readonly seenOnce: readonly ConePoint[];
};

const round = (n: number, places = 0): number => Math.round(n * 10 ** places) / 10 ** places;

/** Shoelace area of a ring, in its own units squared. */
export function ringArea(ring: readonly ConePoint[]): number {
  let sum = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    sum += p.xIn * q.yIn - q.xIn * p.yIn;
  });
  return Math.abs(sum) / 2;
}

/** Even-odd test: is the point inside the ring? */
export function insideRing(p: ConePoint, ring: readonly ConePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i]!;
    const b = ring[j]!;
    if ((a.yIn > p.yIn) !== (b.yIn > p.yIn) && p.xIn < ((b.xIn - a.xIn) * (p.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) inside = !inside;
  }
  return inside;
}

/**
 * The floor a camera's heads see together, in the rings' units squared. One head is its exact area; a multisensor's
 * heads overlap (four 112° heads make 448° of a circle), so their area is counted once, on a grid of about 4,000 points.
 */
export function unionArea(rings: readonly (readonly ConePoint[])[]): number {
  if (rings.length === 0) return 0;
  if (rings.length === 1) return ringArea(rings[0]!);
  const all = rings.flat();
  const xs = all.map((p) => p.xIn);
  const ys = all.map((p) => p.yIn);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.sqrt(((x1 - x0) * (y1 - y0)) / 4000);
  if (!(step > 0)) return 0;
  let hits = 0;
  for (let y = y0 + step / 2; y < y1; y += step) {
    for (let x = x0 + step / 2; x < x1; x += step) if (rings.some((ring) => insideRing({ xIn: x, yIn: y }, ring))) hits += 1;
  }
  return hits * step * step;
}

/** Distance from a point to a segment. */
function toSegment(p: ConePoint, a: ConePoint, b: ConePoint): number {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const len = dx * dx + dy * dy;
  const t = len > 0 ? Math.max(0, Math.min(1, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len)) : 0;
  return Math.hypot(p.xIn - (a.xIn + t * dx), p.yIn - (a.yIn + t * dy));
}

/**
 * The floor one camera of this model sees, at its widest, aimed anywhere, for Observe: its lens from its maker's data
 * sheet (camera-lens.ts), mounted `heightFt` up. Null when Plot has no lens for the model.
 */
export function modelView(model: string, heightFt: number | null, purpose?: ViewPurpose): { product: string; sqFt: number; reachFt: number; angleDeg: number; heads: number } | null {
  const lens = lensForModel(model);
  if (!lens) return null;
  // One paper inch a foot, so the cone's square inches are square feet.
  const cone = viewCone({ lens, view: purpose ? { purpose } : undefined, heightM: heightFt !== null ? heightFt / 3.28084 : null, paperInPerWorldIn: 1 / 12, apex: { xIn: 0, yIn: 0 } });
  if (!cone) return null;
  return { product: model.trim(), sqFt: round(unionArea(cone.polygons)), reachFt: round(cone.reachM * 3.28084), angleDeg: round(cone.angleDeg), heads: cone.polygons.length };
}

/** Each placed camera on the Sheet with a lens Plot knows, and the floor its full cone sees. */
export function cameraSpots(host: Parameters<typeof aimOptics>[0] & { readonly devices: readonly Device[] }, sheet: Sheet, purposeFor?: PurposeFor): CameraSpot[] {
  const scale = sheetPlanScale(sheet);
  const perFt = paperInPerFt(sheet);
  if (!scale || !perFt) return [];
  const walls = planWalls(sheet);
  const out: CameraSpot[] = [];
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id || !isWork(device)) continue;
    const optics = aimOptics(host, device);
    if (optics.kind !== "lens" || optics.assumed) continue;
    const level = purposeFor?.(device);
    const view = level ? { ...(device.view ?? {}), purpose: level } : device.view;
    const cone = viewCone({ lens: optics.lens, view, heightM: optics.heightM, paperInPerWorldIn: scale, apex: { xIn: device.placement.xIn, yIn: device.placement.yIn }, walls });
    if (!cone) continue;
    const sqFt = unionArea(cone.polygons) / (perFt * perFt);
    out.push({ device, product: optics.product, reachFt: round(cone.reachM * 3.28084), angleDeg: round(cone.angleDeg), heads: cone.polygons.length, sqFt: round(sqFt), cone: cone.polygons, purpose: purposeOf(view?.purpose).id, heightFt: optics.heightM !== null ? round(optics.heightM * 3.28084) : null });
  }
  return out;
}

/** Most sample points across an area: enough to read a share to about 1 %. */
const SAMPLES = 4000;

/** What the Sheet's cameras see of the area (Viewport inches), or null when the plan has no scale. */
export function cameraAreaCoverage(host: Parameters<typeof cameraSpots>[0], sheet: Sheet, ring: readonly ConePoint[], purposeFor?: PurposeFor): CameraAreaCoverage | null {
  const perFt = paperInPerFt(sheet);
  if (!perFt || !sheetPlanScale(sheet)) return null;
  const areaSqFt = ringArea(ring) / (perFt * perFt);
  const cameras = cameraSpots(host, sheet, purposeFor);
  const xs = ring.map((p) => p.xIn);
  const ys = ring.map((p) => p.yIn);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.max(Math.sqrt(((x1 - x0) * (y1 - y0)) / SAMPLES), 1e-3);
  let total = 0;
  let seen = 0;
  let twice = 0;
  const missed: ConePoint[] = [];
  const once: ConePoint[] = [];
  for (let y = y0 + step / 2; y < y1; y += step) {
    for (let x = x0 + step / 2; x < x1; x += step) {
      const p = { xIn: x, yIn: y };
      if (!insideRing(p, ring)) continue;
      total += 1;
      let by = 0;
      for (const cam of cameras) if (cam.cone.some((cone) => insideRing(p, cone)) && (by += 1) >= 2) break;
      if (by > 0) seen += 1;
      else missed.push(p);
      if (by >= 2) twice += 1;
      else if (by === 1) once.push(p);
    }
  }
  const edges = cameras.flatMap((cam) => cam.cone.flatMap((cone) => cone.map((a, i) => [a, cone[(i + 1) % cone.length]!] as const)));
  let farthestAt: ConePoint | null = null;
  let farthestIn = 0;
  for (const p of missed) {
    let near = Infinity;
    for (const [a, b] of edges) near = Math.min(near, toSegment(p, a, b));
    if (near > farthestIn) [farthestIn, farthestAt] = [near, p];
  }
  const models = new Map<string, number>();
  for (const cam of cameras) if (!models.has(cam.product)) models.set(cam.product, cam.sqFt);
  return {
    areaSqFt: round(areaSqFt),
    coveredPercent: total ? round((seen / total) * 100) : 0,
    farthestAt: farthestAt ? { xIn: round(farthestAt.xIn, 2), yIn: round(farthestAt.yIn, 2) } : null,
    farthestFt: Number.isFinite(farthestIn) ? round(farthestIn / perFt) : 0,
    cameras,
    takes: [...models].filter(([, each]) => each > 0).map(([product, each]) => ({ product, sqFtEach: each, atLeast: Math.max(1, Math.ceil(areaSqFt / each)) })),
    missed,
    sampleSqFt: (step * step) / (perFt * perFt),
    seenByTwoPercent: total ? round((twice / total) * 100) : 0,
    seenOnce: once,
  };
}

/** The purpose a camera's reach is read for: its own, else Observe. */
export function purposeWords(device: Device): string {
  return purposeOf(device.view?.purpose).label;
}
