import type { CameraLens } from "./typical-gen/camera-lens.ts";
import { DEFAULT_HEADING_DEG, purposeOf, viewAngleDeg, type DeviceView } from "./view-cone.ts";

export type ConePoint = { readonly xIn: number; readonly yIn: number };

export type ViewCone = {
  /** Floor reach in metres (what the cone's arc stands for). */
  readonly reachM: number;
  /** The angle drawn per head, degrees. */
  readonly angleDeg: number;
  readonly headingDeg: number;
  /** Closed polygons in the Viewport's paper inches: one per head, or one circle. */
  readonly polygons: readonly (readonly ConePoint[])[];
  /** Where the turn handle sits: on the arc, along the heading. */
  readonly tip: ConePoint;
};

const IN_PER_M = 1 / 0.0254;
const RAD = Math.PI / 180;
/** Arc points no further apart than this, in degrees. */
const ARC_STEP_DEG = 3;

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
 * (circle px / lens angle) x atan(r / h) / r pixels per metre around the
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

/** A unit step along a compass heading on the page (y runs down). */
function along(headingDeg: number): { dx: number; dy: number } {
  return { dx: Math.sin(headingDeg * RAD), dy: -Math.cos(headingDeg * RAD) };
}

function fan(apex: ConePoint, headingDeg: number, angleDeg: number, r: number): ConePoint[] {
  const steps = Math.max(2, Math.ceil(angleDeg / ARC_STEP_DEG));
  const out: ConePoint[] = [];
  const full = angleDeg >= 359.9;
  if (!full) out.push(apex);
  for (let i = 0; i <= steps; i += 1) {
    if (full && i === steps) break;
    const a = headingDeg - angleDeg / 2 + (angleDeg * i) / steps;
    const { dx, dy } = along(a);
    out.push({ xIn: apex.xIn + dx * r, yIn: apex.yIn + dy * r });
  }
  return out;
}

/**
 * The cone for one camera: apex at the Device, edges at heading +- angle/2,
 * an arc at the floor reach. A fisheye or a 360 panorama is a circle; a
 * multi-head camera gives one fan per head, spaced evenly round the heading.
 * Null when the purpose is out of reach (for example a fisheye mounted too
 * high for Identify) or the plan has no scale.
 */
export function viewCone(input: {
  readonly lens: CameraLens;
  readonly view: DeviceView | undefined;
  readonly heightM: number | null;
  /** The plan's Drawing Scale: paper inches per real inch. */
  readonly paperInPerWorldIn: number | null;
  readonly apex: ConePoint;
}): ViewCone | null {
  const scale = input.paperInPerWorldIn;
  if (!scale || !(scale > 0) || !Number.isFinite(scale)) return null;
  const { lens } = input;
  const angleDeg = viewAngleDeg(lens, input.view);
  const headingDeg = input.view?.headingDeg ?? DEFAULT_HEADING_DEG;
  const reachM = floorReachM(lens, angleDeg, purposeOf(input.view?.purpose).pxPerM, input.heightM);
  if (!(reachM > 0)) return null;
  const r = reachM * IN_PER_M * scale;
  const { dx, dy } = along(headingDeg);
  const tip = { xIn: input.apex.xIn + dx * r, yIn: input.apex.yIn + dy * r };
  if (lens.layout === "fisheye") {
    return { reachM, angleDeg: 360, headingDeg, polygons: [fan(input.apex, headingDeg, 360, r)], tip };
  }
  const count = lens.layout === "heads" ? Math.max(1, lens.sensors ?? 1) : 1;
  const polygons = Array.from({ length: count }, (_, k) => fan(input.apex, headingDeg + (360 * k) / count, Math.min(angleDeg, 360), r));
  return { reachM, angleDeg, headingDeg, polygons, tip };
}
