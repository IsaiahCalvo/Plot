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
  const fisheye = lens.layout === "fisheye";
  const shape = (radiusIn: number): ConePoint[][] => {
    const build = (head: number, sweep: number): ConePoint[] =>
      walls.length ? clipFanToWalls(input.apex, head, sweep, radiusIn, walls) : fan(input.apex, head, sweep, radiusIn);
    return fisheye ? [build(headingDeg, 360)] : headHeadingsDeg(lens, input.view).map((head) => build(head, Math.min(angleDeg, 360)));
  };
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
/** Regular arc step when clipping a fan against walls (matches range-geometry.ts). */
const ARC_STEP_DEG = 3;
/** Tiny angular offset around wall endpoints so rays graze both sides of every corner cleanly. */
const CORNER_EPS_DEG = 1e-4;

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
  return t > 0 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? Math.min(t, 1) : null;
}

/** Compass heading from `from` to `to`, degrees 0 up, 90 right. */
function compassDeg(from: ConePoint, to: ConePoint): number {
  const deg = (Math.atan2(to.xIn - from.xIn, -(to.yIn - from.yIn)) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** Points where segment a-b crosses the circle (center, r) strictly inside (0, 1). */
function circleSegmentHits(center: ConePoint, r: number, a: ConePoint, b: ConePoint): ConePoint[] {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const fx = a.xIn - center.xIn;
  const fy = a.yIn - center.yIn;
  const qa = dx * dx + dy * dy;
  if (qa < 1e-12) return [];
  const qb = 2 * (fx * dx + fy * dy);
  const qc = fx * fx + fy * fy - r * r;
  const disc = qb * qb - 4 * qa * qc;
  if (disc < 0) return [];
  const sq = Math.sqrt(disc);
  const out: ConePoint[] = [];
  for (const u of [(-qb - sq) / (2 * qa), (-qb + sq) / (2 * qa)]) {
    if (u > 1e-9 && u < 1 - 1e-9) out.push({ xIn: a.xIn + dx * u, yIn: a.yIn + dy * u });
  }
  return out;
}

/** Strict interior crossing point of two wall segments, or null. */
function segmentCross(a: ConePoint, b: ConePoint, c: ConePoint, d: ConePoint): ConePoint | null {
  const rx = b.xIn - a.xIn;
  const ry = b.yIn - a.yIn;
  const sx = d.xIn - c.xIn;
  const sy = d.yIn - c.yIn;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const qpx = c.xIn - a.xIn;
  const qpy = c.yIn - a.yIn;
  const t = (qpx * sy - qpy * sx) / den;
  const u = (qpx * ry - qpy * rx) / den;
  if (t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9) {
    return { xIn: a.xIn + rx * t, yIn: a.yIn + ry * t };
  }
  return null;
}

/**
 * Exact 2D visibility polygon of a camera fan against `walls`: casts rays along the regular arc
 * steps plus every wall endpoint (±CORNER_EPS_DEG), wall-arc intersection, and wall-wall crossing
 * inside the fan so short/oblique walls are never skipped and wall corners cast crisp shadow edges.
 */
function clipFanToWalls(
  apex: ConePoint,
  headingDeg: number,
  angleDeg: number,
  radiusIn: number,
  walls: readonly (readonly [ConePoint, ConePoint])[],
): ConePoint[] {
  const angle = Math.min(360, Math.max(0, angleDeg));
  const full = angle >= 359.9;
  const sweep = full ? 360 : angle;
  const startDeg = headingDeg - sweep / 2;
  const steps = Math.max(2, Math.ceil(sweep / ARC_STEP_DEG));
  const angles: number[] = [];

  for (let i = 0; i <= steps; i += 1) {
    if (full && i === steps) break;
    angles.push((sweep * i) / steps);
  }

  const addAngle = (rel: number): void => {
    if (full) {
      angles.push(((rel % 360) + 360) % 360);
    } else if (rel >= 0 && rel <= sweep) {
      angles.push(rel);
    }
  };

  const relOf = (pt: ConePoint): number => {
    let rel = (((compassDeg(apex, pt) - startDeg) % 360) + 360) % 360;
    if (!full && rel > 360 - CORNER_EPS_DEG * 2) rel -= 360;
    return rel;
  };

  const addPoint = (pt: ConePoint, bracket: boolean): void => {
    const dist = Math.hypot(pt.xIn - apex.xIn, pt.yIn - apex.yIn);
    if (!(dist > OWN_WALL_IN)) return;
    const rel = relOf(pt);
    if (bracket) {
      addAngle(rel - CORNER_EPS_DEG);
      addAngle(rel);
      addAngle(rel + CORNER_EPS_DEG);
    } else {
      addAngle(rel);
    }
  };

  for (let i = 0; i < walls.length; i += 1) {
    const [a, b] = walls[i]!;
    addPoint(a, true);
    addPoint(b, true);
    for (const hit of circleSegmentHits(apex, radiusIn, a, b)) {
      addPoint(hit, false);
    }
    for (let j = i + 1; j < walls.length; j += 1) {
      const [c, d] = walls[j]!;
      const cross = segmentCross(a, b, c, d);
      if (cross && Math.hypot(cross.xIn - apex.xIn, cross.yIn - apex.yIn) <= radiusIn + 1e-6) {
        addPoint(cross, false);
      }
    }
  }

  angles.sort((l, r) => l - r);
  const unique: number[] = [];
  for (const a of angles) {
    if (unique.length === 0 || a - unique[unique.length - 1]! > 1e-7) {
      unique.push(a);
    }
  }

  const out: ConePoint[] = full ? [] : [apex];
  for (const rel of unique) {
    const { dx, dy } = along(startDeg + rel);
    const d = { x: dx * radiusIn, y: dy * radiusIn };
    let best = 1;
    for (const [a, b] of walls) {
      const t = rayHit(apex, d, a, b);
      if (t !== null && t * radiusIn > OWN_WALL_IN && t < best) best = t;
    }
    const pt = { xIn: apex.xIn + d.x * best, yIn: apex.yIn + d.y * best };
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pt.xIn - prev.xIn, pt.yIn - prev.yIn) > 1e-7) {
      out.push(pt);
    }
  }
  if (full && out.length > 1) {
    const first = out[0]!;
    const last = out[out.length - 1]!;
    if (Math.hypot(first.xIn - last.xIn, first.yIn - last.yIn) <= 1e-7) out.pop();
  }
  return out;
}
