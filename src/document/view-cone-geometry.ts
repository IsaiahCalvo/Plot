import type { CameraLens } from "./typical-gen/camera-lens.ts";
import { along, rangeShape, type RangePoint } from "./range-geometry.ts";
import { DEFAULT_HEADING_DEG, DORI_PURPOSES, headHeadingsDeg, purposeOf, viewAngleDeg, type DeviceView, type ViewPurpose } from "./view-cone.ts";

export type ConePoint = RangePoint;

export type ViewCone = {
  /** Floor reach in meters (what the cone's arc stands for). */
  readonly reachM: number;
  /** Set when the cone is drawn shorter than its reach (a plan with no Walls): how far it is drawn, in meters. */
  readonly drawnM?: number;
  /** The angle drawn per head, degrees. */
  readonly angleDeg: number;
  readonly headingDeg: number;
  /** Closed polygons in the Viewport's paper inches: one per head, or one circle. */
  readonly polygons: readonly (readonly ConePoint[])[];
  /** Where the turn handle sits: on the arc, along the heading. */
  readonly tip: ConePoint;
  /** The DORI bands inside the cone, nearest the camera first; only when asked for (viewCone `bands`). */
  readonly bands?: readonly DoriBand[];
  /** The purpose the cone itself is drawn for; with `bands` only. */
  readonly purpose?: ViewPurpose;
};

/**
 * One DORI band: the part of the cone, from the camera out to `reachM`, where the picture still
 * holds this purpose's pixel density (IEC 62676-4). Only the purposes stricter than the cone's own:
 * a cone drawn for Observe gets Identify and Recognize inside it, and its own edge is Observe.
 */
export type DoriBand = {
  readonly purpose: ViewPurpose;
  readonly label: string;
  readonly reachM: number;
  readonly polygons: readonly (readonly ConePoint[])[];
};

const IN_PER_M = 1 / 0.0254;
const RAD = Math.PI / 180;

/**
 * How far along its line of sight a lens still gives `pxPerM` across its
 * picture: pixels / (density x 2 tan(angle/2)). A panorama spreads its pixels
 * along an arc instead (angle >= 180 has no tangent): pixels / (density x
 * angle in radians). Metres.
 */
export function slantReachM(lens: CameraLens, angleDeg: number, pxPerM: number): number {
  if (!(pxPerM > 0) || !(lens.hPixels > 0) || !(angleDeg > 0)) return 0;
  if (lens.layout === "panorama" || angleDeg >= 179) return lens.hPixels / (pxPerM * angleDeg * RAD);
  return lens.hPixels / (pxPerM * 2 * Math.tan((angleDeg * RAD) / 2));
}

/**
 * Reach on the floor plan. A camera at height h sees a target d away along
 * its sight line at sqrt(d^2 - h^2) on the plan. No height known: d itself.
 *
 * A fisheye looks straight down: at plan distance r its picture holds
 * (circle px / lens angle) x atan(r / h) / r pixels per meter around the
 * circle (equidistant lens), which falls as r grows. Reach is where that
 * meets the purpose. With no height it is the h -> 0 limit.
 */
export function floorReachM(lens: CameraLens, angleDeg: number, pxPerM: number, heightM: number | null): number {
  const h = heightM !== null && heightM > 0 ? heightM : 0;
  if (lens.layout === "fisheye") {
    const perRad = lens.hPixels / (lens.hfovDeg as number * RAD);
    if (h === 0) return (perRad * (Math.PI / 2)) / pxPerM;
    const density = (r: number): number => (perRad * Math.atan(r / h)) / r;
    if (perRad / h < pxPerM) return 0;
    let lo = 1e-6;
    let hi = (perRad * (Math.PI / 2)) / pxPerM;
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (density(mid) >= pxPerM) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  const d = slantReachM(lens, angleDeg, pxPerM);
  if (h === 0) return d;
  return d > h ? Math.sqrt(d * d - h * h) : 0;
}

function fan(apex: ConePoint, headingDeg: number, angleDeg: number, r: number): ConePoint[] {
  return rangeShape(apex, headingDeg, angleDeg, r);
}

/**
 * The cone for one camera: apex at the Device, edges at heading +- angle/2,
 * an arc at the floor reach. A fisheye or a 360 panorama is a circle; a
 * multi-head camera gives one fan per head, each on its own aim or spaced evenly round the heading.
 * Null when the purpose is out of reach (for example a fisheye mounted too
 * high for Identify) or the plan has no scale.
 */
/** A cone wider than a half turn is drawn to this share of `drawMostIn`. */
export const WIDE_CONE_SHARE = 0.6;

export function viewCone(input: {
  readonly lens: CameraLens;
  readonly view: DeviceView | undefined;
  readonly heightM: number | null;
  /** The plan's Drawing Scale: paper inches per real inch. */
  readonly paperInPerWorldIn: number | null;
  readonly apex: ConePoint;
  /** Walls on the plan (Viewport paper inches): the camera does not see through them. */
  readonly walls?: readonly (readonly [ConePoint, ConePoint])[];
  /** Also work out the DORI bands inside the cone. */
  readonly bands?: boolean;
  /** Draw the cone no longer than this (Viewport paper inches). Its true reach still reads in `reachM`. */
  readonly drawMostIn?: number;
}): ViewCone | null {
  const scale = input.paperInPerWorldIn;
  if (!scale || !(scale > 0) || !Number.isFinite(scale)) return null;
  const { lens } = input;
  const angleDeg = viewAngleDeg(lens, input.view);
  const headingDeg = input.view?.headingDeg ?? DEFAULT_HEADING_DEG;
  const lensM = floorReachM(lens, angleDeg, purposeOf(input.view?.purpose).pxPerM, input.heightM);
  if (!(lensM > 0)) return null;
  const typedM = input.view?.reachFt !== undefined ? input.view.reachFt / 3.28084 : Infinity;
  const reachM = Math.min(lensM, typedM);
  const fullIn = reachM * IN_PER_M * scale;
  // A camera that sees most of the way round paints a disc, not a wedge: it gets a shorter cap so it covers no more paper.
  const sweepDeg = lens.layout === "fisheye" ? 360 : Math.min(360, angleDeg * Math.max(1, headHeadingsDeg(lens, input.view).length));
  const mostIn = input.drawMostIn !== undefined && input.drawMostIn > 0 ? input.drawMostIn * (sweepDeg > 180 ? WIDE_CONE_SHARE : 1) : Infinity;
  const short = mostIn < fullIn;
  const r = short ? mostIn : fullIn;
  const drawnM = short ? r / (IN_PER_M * scale) : reachM;
  const { dx, dy } = along(headingDeg);
  const tip = { xIn: input.apex.xIn + dx * r, yIn: input.apex.yIn + dy * r };
  const walls = input.walls ?? [];
  const cut = (ring: ConePoint[]): ConePoint[] => (walls.length ? stopAtWalls(input.apex, ring, walls) : ring);
  const fisheye = lens.layout === "fisheye";
  const shape = (radiusIn: number): ConePoint[][] =>
    fisheye ? [cut(fan(input.apex, headingDeg, 360, radiusIn))] : headHeadingsDeg(lens, input.view).map((head) => cut(fan(input.apex, head, Math.min(angleDeg, 360), radiusIn)));
  const own = purposeOf(input.view?.purpose);
  // Each stricter purpose ends nearer the camera; one the cone already stops short of (a typed reach) is the whole cone, so it is left out.
  const bands: DoriBand[] = !input.bands
    ? []
    : DORI_PURPOSES.filter((item) => item.pxPerM > own.pxPerM)
        .map((item) => ({ item, m: floorReachM(lens, angleDeg, item.pxPerM, input.heightM) }))
        .filter(({ m }) => m > 0 && m < drawnM)
        .sort((a, b) => a.m - b.m)
        .map(({ item, m }) => ({ purpose: item.id, label: item.label, reachM: m, polygons: shape(m * IN_PER_M * scale) }));
  return { reachM, angleDeg: fisheye ? 360 : angleDeg, headingDeg, polygons: shape(r), tip, ...(short ? { drawnM } : {}), ...(input.bands ? { bands, purpose: own.id } : {}) };
}

/** A hit closer than this to the camera (paper inches) is the wall it hangs on, not one it looks through. */
const OWN_WALL_IN = 0.04;

/** Where the ray from `o` along `d` (t from 0 to 1) first meets segment a-b, as t, or null. */
function rayHit(o: ConePoint, d: { x: number; y: number }, a: ConePoint, b: ConePoint): number | null {
  const ex = b.xIn - a.xIn;
  const ey = b.yIn - a.yIn;
  const den = d.x * ey - d.y * ex;
  if (Math.abs(den) < 1e-12) return null;
  const ax = a.xIn - o.xIn;
  const ay = a.yIn - o.yIn;
  const t = (ax * ey - ay * ex) / den;
  const u = (ax * d.y - ay * d.x) / den;
  return t > 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/**
 * The cone's arc pulled in to the first wall each sight line meets, as AutoCAD-style camera plugins and
 * IPVM's designer clip a field of view at walls (Noor-Ul-Iman 6: a corridor camera "saw" into the
 * classrooms). Each arc point is one sight line from the camera; the apex stays.
 */
function stopAtWalls(apex: ConePoint, ring: ConePoint[], walls: readonly (readonly [ConePoint, ConePoint])[]): ConePoint[] {
  return ring.map((point) => {
    if (point === apex) return point;
    const d = { x: point.xIn - apex.xIn, y: point.yIn - apex.yIn };
    const len = Math.hypot(d.x, d.y);
    if (!(len > 0)) return point;
    let best = 1;
    for (const [a, b] of walls) {
      const t = rayHit(apex, d, a, b);
      if (t !== null && t * len > OWN_WALL_IN && t < best) best = t;
    }
    return best < 1 ? { xIn: apex.xIn + d.x * best, yIn: apex.yIn + d.y * best } : point;
  });
}
