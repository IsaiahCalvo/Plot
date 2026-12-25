// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// Source: crates/engine/src/snap/tracking.rs and its tests (vendor/cadcraft-snap-tracking/README.md):
// relative polar angles (`TrackConfig::relative_to`), PolarSnap (`polar_snap`) and Shift-to-acquire too.
import { angleContains, circleLineIntersections, distance, segmentsIntersect, type Point } from "./geom.ts";
import type { Device } from "./device.ts";
import { geometryForSnap, type DeviceSnap, type SnapCircle, type SnapKind, type SnapSegment } from "./snap.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's object snap tracking (F11) and polar tracking (F10), on Plot's
 * paper inches. Resting the pointer on a snap point for `DWELL_MS` acquires it
 * (a small `+`); resting on it again lets it go. Up to `MAX_ACQUIRED` points
 * stay, the oldest dropped first. Each acquired point sends guides square to
 * the page (or the building); the point being placed from sends polar guides
 * every `polarDeg`. The pointer then lands, in order, where two guides cross,
 * where a guide crosses a drawn line, or on the nearest guide. Everything here
 * is plain data and pure functions, so tests drive it without the desk.
 *
 * Angles are a drafter's degrees: counter-clockwise from east with y up. The
 * paper runs y down, so a guide at `deg` points along (cos, −sin).
 */

/** The most points kept acquired, as AutoCAD keeps. */
export const MAX_ACQUIRED = 7;
/** How long the pointer rests on a snap point before it is acquired or let go. */
export const DWELL_MS = 400;
/** The most polar angles one point sends (a tiny increment is hostile input). */
const MAX_ANGLES = 360;
/** The most guides looked at near the pointer. */
const MAX_NEAR_PATHS = 64;
const EPS = 1e-9;

export type TrackKind = "polar" | "alignment" | "extension" | "parallel";

/** One tracking guide: a ray from `from` along the unit vector `dir`. */
export type TrackPath = {
  readonly kind: TrackKind;
  readonly from: Point;
  readonly dir: Point;
  /** Its direction in a drafter's degrees, 0 to under 360. */
  readonly deg: number;
  /** What the acquired point is; null for a polar guide. */
  readonly snap: SnapKind | null;
  /** From a temporary track point (TT). */
  readonly temp?: boolean;
  /** A polar guide measured from the last line: its angle to that line. */
  readonly relDeg?: number;
};

/** A point acquired for tracking. */
export type Acquired = { readonly at: Point; readonly kind: SnapKind; readonly ext?: readonly Point[] };

/**
 * Parallel (Autodesk Help, Object Snap tab): after the first point, "hover over an existing linear
 * object until the angle is acquired", then move back toward the new object: "When the path of the
 * object is parallel to the previous linear object, an alignment path is displayed". Kept for the
 * point it was taken from; `at` is where the pointer rested on the line, for its mark.
 */
export type ParallelAngle = { readonly base: Point; readonly dir: Point; readonly at: Point; readonly a: Point; readonly b: Point };

/** Where tracking puts the pointer and the guides it lies on (two where they cross). */
export type Track = {
  readonly point: Point;
  readonly paths: readonly TrackPath[];
  /** True where a guide crosses a drawn line or circle. */
  readonly object: boolean;
};

/** What tracking reads, resolved once per pointer move. */
export type TrackConfig = {
  /** F11: acquired points send guides. */
  readonly otrack: boolean;
  /** Directions polar guides follow from the base point; empty with polar off. */
  readonly polarDegs: readonly number[];
  /** Directions the guides from acquired points follow. */
  readonly trackDegs: readonly number[];
  /** Acquired line ends send Extension guides (with or without F11, as AutoCAD's Extension snap). */
  readonly extension?: boolean;
  /** A line's angle may be taken for a Parallel guide from the base point. */
  readonly parallel?: boolean;
  /** Polar angles measured from the last line's direction (CADCraft's POLARMODE bit 1); absent: absolute. */
  readonly polarFrom?: number;
};

/** Lines and circles a guide may cross, in the order they count. */
export type TrackObjects = { readonly segments: readonly SnapSegment[]; readonly circles: readonly SnapCircle[] };

function norm360(deg: number): number {
  const d = deg % 360;
  return d < 0 ? d + 360 : d;
}

/** `deg` measured from `from`, 0 to under 360 (a hair under 360 reads 0). */
function relativeDeg(deg: number, from: number): number {
  const r = norm360(deg - from);
  return r > 360 - 1e-7 ? 0 : r;
}

/** A paper direction as a drafter's angle. */
export function degOf(dir: Point): number {
  return norm360((Math.atan2(-dir.yIn, dir.xIn) * 180) / Math.PI);
}

/** The paper direction of a drafter's angle. */
export function dirOf(deg: number): Point {
  const rad = (deg * Math.PI) / 180;
  return { xIn: Math.cos(rad), yIn: -Math.sin(rad) };
}

/**
 * Every multiple of `incDeg` round the circle, plus the `additional` angles,
 * all measured from `baseDeg`: normalized, without repeats, at most 360.
 */
export function polarAngles(incDeg: number, additional: readonly number[] = [], baseDeg = 0): number[] {
  const base = Number.isFinite(baseDeg) ? baseDeg : 0;
  const out: number[] = [];
  const push = (deg: number): void => {
    const a = norm360(deg + base);
    const seen = out.some((b) => Math.abs(((a - b + 540) % 360) - 180) < 1e-7);
    if (out.length < MAX_ANGLES && !seen) out.push(a);
  };
  if (Number.isFinite(incDeg) && incDeg > 1e-4) {
    const n = Math.min(MAX_ANGLES, Math.max(1, Math.ceil(360 / incDeg - 1e-9)));
    for (let k = 0; k < n; k += 1) push(k * incDeg);
  } else {
    push(0);
  }
  for (const a of additional) if (Number.isFinite(a)) push(a);
  return out;
}

/**
 * The settings as tracking reads them. Acquired points track square unless `trackPolar`. With
 * `relative` and `lastDeg` (the direction of the line just drawn, when the base point ends it),
 * polar guides measure from that line; guides from acquired points stay on the page's angles.
 */
export function trackConfig(input: {
  otrack: boolean;
  polar: boolean;
  polarDeg: number;
  baseDeg?: number;
  trackPolar?: boolean;
  extension?: boolean;
  parallel?: boolean;
  relative?: boolean;
  lastDeg?: number | null;
}): TrackConfig {
  const base = input.baseDeg ?? 0;
  const absolute = polarAngles(input.polarDeg, [], base);
  const from = input.relative && typeof input.lastDeg === "number" && Number.isFinite(input.lastDeg) ? norm360(input.lastDeg) : null;
  const polar = from === null ? absolute : polarAngles(input.polarDeg, [], from);
  return {
    otrack: input.otrack,
    extension: input.extension === true,
    parallel: input.parallel === true,
    polarDegs: input.polar ? polar : [],
    trackDegs: input.trackPolar ? absolute : polarAngles(90, [], base),
    ...(from !== null && input.polar ? { polarFrom: from } : {}),
  };
}

/**
 * The direction of the last line, in a drafter's degrees, when `base` is where it ends (CADCraft
 * `snap_cursor`: "Polar angles relative to the last segment when the base point is where it ends").
 */
export function lastLineDeg(base: Point | null, last: { readonly a: Point; readonly b: Point } | null): number | null {
  if (!base || !last || !finite(base) || !finite(last.a) || !finite(last.b) || !near(base, last.b)) return null;
  const dx = last.b.xIn - last.a.xIn;
  const dy = last.b.yIn - last.a.yIn;
  return Math.hypot(dx, dy) > 1e-9 ? degOf({ xIn: dx, yIn: dy }) : null;
}

function finite(p: Point): boolean {
  return Number.isFinite(p.xIn) && Number.isFinite(p.yIn);
}

function near(a: Point, b: Point): boolean {
  return distance(a, b) <= 1e-9 * (1 + Math.max(Math.hypot(a.xIn, a.yIn), Math.hypot(b.xIn, b.yIn)));
}

function sameAcquired(a: Acquired, b: Acquired): boolean {
  return near(a.at, b.at);
}

/** The point of the ray closest to `p`, when it lies ahead of the ray's start. */
export function rayFoot(path: TrackPath, p: Point): Point | null {
  const t = (p.xIn - path.from.xIn) * path.dir.xIn + (p.yIn - path.from.yIn) * path.dir.yIn;
  if (!(t > 0)) return null;
  const foot = { xIn: path.from.xIn + path.dir.xIn * t, yIn: path.from.yIn + path.dir.yIn * t };
  return finite(foot) ? foot : null;
}

/** Where two rays cross, if they do. */
export function rayCross(a: TrackPath, b: TrackPath): Point | null {
  const den = a.dir.xIn * b.dir.yIn - a.dir.yIn * b.dir.xIn;
  if (Math.abs(den) < 1e-12) return null;
  const dx = b.from.xIn - a.from.xIn;
  const dy = b.from.yIn - a.from.yIn;
  const t = (dx * b.dir.yIn - dy * b.dir.xIn) / den;
  const s = (dx * a.dir.yIn - dy * a.dir.xIn) / den;
  if (t < -EPS || s < -EPS) return null;
  const x = { xIn: a.from.xIn + a.dir.xIn * t, yIn: a.from.yIn + a.dir.yIn * t };
  return finite(x) ? x : null;
}

/** Paper inches a guide runs for crossing tests: far past any sheet. */
const FAR_IN = 1e4;

/** Where a ray crosses the drawn lines and circles (arcs only on their sweep). */
function objectCrossings(path: TrackPath, objects: TrackObjects): Point[] {
  const end = { xIn: path.from.xIn + path.dir.xIn * FAR_IN, yIn: path.from.yIn + path.dir.yIn * FAR_IN };
  const out: Point[] = [];
  for (const seg of objects.segments) {
    const x = segmentsIntersect(path.from, end, seg.a, seg.b);
    if (x) out.push(x);
  }
  for (const c of objects.circles) {
    for (const x of circleLineIntersections(c.cx, c.cy, c.r, path.from, end)) {
      if (c.startRad !== undefined && c.endRad !== undefined && !angleContains(c.startRad, c.endRad, Math.atan2(x.yIn - c.cy, x.xIn - c.cx))) {
        continue;
      }
      out.push(x);
    }
  }
  return out.filter(finite);
}

/**
 * The point and direction a typed distance runs from and along: the one guide
 * the pointer slides on. Null at a crossing, where nothing is left to measure.
 */
export function along(track: Track | null): { from: Point; dir: Point } | null {
  if (!track || track.object || track.paths.length !== 1) return null;
  const path = track.paths[0]!;
  return { from: path.from, dir: path.dir };
}

/**
 * PolarSnap (CADCraft `polar_snap`): a point sliding along one guide moves to the nearest whole
 * multiple of `stepIn` from where the guide starts, at least one step out. Null at a crossing,
 * where a guide meets a line, or with no usable step.
 */
export function polarSnap(track: Track | null, stepIn: number): Track | null {
  const on = along(track);
  if (!track || !on || !(Number.isFinite(stepIn) && stepIn > 1e-9)) return null;
  const t = (track.point.xIn - on.from.xIn) * on.dir.xIn + (track.point.yIn - on.from.yIn) * on.dir.yIn;
  const k = Math.max(1, Math.round(t / stepIn));
  const point = { xIn: on.from.xIn + on.dir.xIn * k * stepIn, yIn: on.from.yIn + on.dir.yIn * k * stepIn };
  return Number.isFinite(k) && finite(point) ? { ...track, point } : null;
}

/** Direct distance entry: `distanceIn` paper inches along the guide the pointer is on. */
export function pointAlong(track: Track | null, distanceIn: number): Point | null {
  const on = along(track);
  if (!on || !(Number.isFinite(distanceIn) && distanceIn > 0)) return null;
  const p = { xIn: on.from.xIn + on.dir.xIn * distanceIn, yIn: on.from.yIn + on.dir.yIn * distanceIn };
  return finite(p) ? p : null;
}

export type TrackInput = {
  readonly cursor: Point;
  /** How close, in paper inches, a crossing must be to the pointer. */
  readonly aperture: number;
  /** How close the pointer must come to a guide to slide on it. */
  readonly tol: number;
  readonly cfg: TrackConfig;
  /** The point being placed from (the rubber band's start), if any. */
  readonly base: Point | null;
  /** Drawn geometry first, then Devices when they snap last; empty when snap is off. */
  readonly objects?: readonly TrackObjects[] | (() => readonly TrackObjects[]);
};

/** Acquired points, the acquisition in progress and the last result. */
export class Tracker {
  acquired: Acquired[] = [];
  /** The latest result: direct distance entry follows its guide. */
  last: Track | null = null;
  private pending: { cand: Acquired; t0: number } | null = null;
  /** The point last acquired or let go: the pointer must leave it before it toggles again. */
  private toggled: Acquired | null = null;
  /** The line angle taken for Parallel, if any. */
  parallel: ParallelAngle | null = null;
  private pendingLine: { line: ParallelAngle; t0: number } | null = null;
  private toggledLine: ParallelAngle | null = null;
  /**
   * Temporary track points (AutoCAD's TT): each sends guides like an acquired point until the
   * pointer comes back over its +. `left` is set once the pointer has moved off it.
   */
  temps: { at: Point; left: boolean }[] = [];

  /** Add a temporary track point where it was clicked. */
  addTemp(at: Point): void {
    if (!finite(at)) return;
    this.temps.push({ at, left: false });
    if (this.temps.length > MAX_ACQUIRED) this.temps.shift();
  }

  /**
   * The pointer at `cursor`: "To remove the point, move the cursor back over the +" (Autodesk Help).
   * True when one was removed.
   */
  touchTemps(cursor: Point, aperture: number): boolean {
    let removed = false;
    this.temps = this.temps.filter((t) => {
      const d = distance(t.at, cursor);
      if (!t.left) {
        if (d > aperture) t.left = true;
        return true;
      }
      if (d <= aperture / 2) {
        removed = true;
        return false;
      }
      return true;
    });
    return removed;
  }

  /** Forget every acquired point (the tool ends or changes). */
  clear(): void {
    this.acquired = [];
    this.temps = [];
    this.last = null;
    this.pending = null;
    this.toggled = null;
    this.parallel = null;
    this.pendingLine = null;
    this.toggledLine = null;
  }

  /**
   * The pointer is over the line a→b (or none) while placing from `base`. Resting `DWELL_MS`
   * takes its angle for Parallel; resting on the same line again lets it go. True while pending.
   */
  hoverLine(line: { a: Point; b: Point; at: Point } | null, base: Point | null, now: number): boolean {
    if (this.parallel && (!base || !near(this.parallel.base, base))) this.parallel = null;
    const len = line ? distance(line.a, line.b) : 0;
    if (!line || !base || !finite(base) || !(len > 1e-9)) {
      this.pendingLine = null;
      this.toggledLine = null;
      return false;
    }
    const cand: ParallelAngle = { base, dir: { xIn: (line.b.xIn - line.a.xIn) / len, yIn: (line.b.yIn - line.a.yIn) / len }, at: line.at, a: line.a, b: line.b };
    const same = (x: ParallelAngle | null): boolean => Boolean(x && near(x.a, cand.a) && near(x.b, cand.b));
    if (same(this.toggledLine)) return false;
    this.toggledLine = null;
    const p = this.pendingLine;
    if (p && same(p.line) && Number.isFinite(now) && Number.isFinite(p.t0)) {
      if (now - p.t0 < DWELL_MS) return true;
      this.pendingLine = null;
      this.parallel = same(this.parallel) ? null : cand;
      this.toggledLine = cand;
      return false;
    }
    this.pendingLine = { line: cand, t0: now };
    return true;
  }

  /** Acquire `cand`, or let it go when it is already acquired. */
  toggle(cand: Acquired): void {
    const i = this.acquired.findIndex((a) => sameAcquired(a, cand));
    if (i >= 0) {
      this.acquired.splice(i, 1);
      return;
    }
    this.acquired.push(cand);
    if (this.acquired.length > MAX_ACQUIRED) this.acquired.shift();
  }

  /**
   * Shift pressed over `cand`: acquire it (or let it go) at once, without the rest (CADCraft's
   * `hover` with Shift-to-acquire). Plot takes only the press, so moving with Shift held for
   * Ortho never picks points up on the way.
   */
  acquireNow(cand: Acquired): void {
    if (!finite(cand.at)) return;
    this.pending = null;
    this.toggle(cand);
    this.toggled = cand;
  }

  /**
   * The pointer is over `cand` (or no snap point) at `now` milliseconds. Once
   * it has rested there `DWELL_MS`, the point is acquired or let go. True while
   * an acquisition is pending: the desk looks again after the dwell.
   */
  hover(cand: Acquired | null, now: number): boolean {
    if (!cand || !finite(cand.at)) {
      this.pending = null;
      this.toggled = null;
      return false;
    }
    if (this.toggled && sameAcquired(this.toggled, cand)) return false;
    this.toggled = null;
    const p = this.pending;
    if (p && sameAcquired(p.cand, cand) && Number.isFinite(now) && Number.isFinite(p.t0)) {
      if (now - p.t0 < DWELL_MS) return true;
      this.pending = null;
      this.toggle(cand);
      this.toggled = cand;
      return false;
    }
    this.pending = { cand, t0: now };
    return true;
  }

  /** The guides the base point and the acquired points send. */
  paths(cfg: TrackConfig, base: Point | null): TrackPath[] {
    const out: TrackPath[] = [];
    // "Object Snap Tracking and Polar Snap are turned off automatically" while Parallel works (Autodesk Help).
    const par = cfg.parallel && base && this.parallel && near(this.parallel.base, base) ? this.parallel : null;
    if (par) {
      for (const dir of [par.dir, { xIn: -par.dir.xIn, yIn: -par.dir.yIn }]) out.push({ kind: "parallel", from: par.base, dir, deg: degOf(dir), snap: null });
      return out;
    }
    if (base && finite(base)) {
      const rel = cfg.polarFrom;
      for (const deg of cfg.polarDegs) {
        out.push({ kind: "polar", from: base, dir: dirOf(deg), deg, snap: null, ...(rel === undefined ? {} : { relDeg: relativeDeg(deg, rel) }) });
      }
    }
    if (cfg.otrack) {
      for (const a of this.acquired) {
        if (!finite(a.at)) continue;
        for (const deg of cfg.trackDegs) out.push({ kind: "alignment", from: a.at, dir: dirOf(deg), deg, snap: a.kind });
      }
    }
    // A temporary track point sends its guides even with F11 off: it was asked for by name.
    for (const t of this.temps) {
      for (const deg of cfg.trackDegs) out.push({ kind: "alignment", from: t.at, dir: dirOf(deg), deg, snap: null, temp: true });
    }
    if (cfg.extension) {
      for (const a of this.acquired) {
        for (const dir of a.ext ?? []) if (finite(a.at) && finite(dir)) out.push({ kind: "extension", from: a.at, dir, deg: degOf(dir), snap: a.kind });
      }
    }
    return out;
  }

  /** The tracking point near the pointer, kept in `last`. */
  track(input: TrackInput): Track | null {
    this.last = this.find(input);
    return this.last;
  }

  /**
   * With the segment locked to `lock` (Shift, or square), only points on it
   * count: where a guide from an acquired point crosses it. Kept in `last`.
   */
  trackOnLock(lock: TrackPath, input: TrackInput): Track | null {
    this.last = null;
    if (!valid(input) || !finite(lock.from) || !finite(lock.dir)) return null;
    let best: { d: number; track: Track } | null = null;
    for (const path of this.paths({ ...input.cfg, polarDegs: [] }, null)) {
      const x = rayCross(lock, path);
      const d = x ? distance(x, input.cursor) : Infinity;
      if (x && d <= input.aperture && distance(x, path.from) > input.tol && (!best || d < best.d)) {
        best = { d, track: { point: x, paths: [lock, path], object: false } };
      }
    }
    this.last = best?.track ?? null;
    return this.last;
  }

  private find(input: TrackInput): Track | null {
    if (!valid(input)) return null;
    const { cursor, aperture, tol } = input;
    const reach = Math.max(aperture, tol);
    const near: { path: TrackPath; foot: Point; d: number }[] = [];
    for (const path of this.paths(input.cfg, input.base)) {
      const foot = rayFoot(path, cursor);
      const d = foot ? distance(foot, cursor) : Infinity;
      // Not right at the point a guide comes from: every guide passes there.
      if (foot && d <= reach && distance(foot, path.from) > tol) near.push({ path, foot, d });
      if (near.length >= MAX_NEAR_PATHS) break;
    }
    if (near.length === 0) return null;
    const pick: { d: number; track: Track | null } = { d: Infinity, track: null };
    const offer = (track: Track): void => {
      const d = distance(track.point, cursor);
      if (d <= aperture && d < pick.d) {
        pick.d = d;
        pick.track = track;
      }
    };
    // 1. Two guides crossing.
    for (let i = 0; i < near.length; i += 1) {
      for (let j = i + 1; j < near.length; j += 1) {
        const a = near[i]!.path;
        const b = near[j]!.path;
        if (distance(a.from, b.from) <= EPS) continue;
        const x = rayCross(a, b);
        if (x) offer({ point: x, paths: [a, b], object: false });
      }
    }
    if (pick.track) return pick.track;
    // 2. A guide crossing a drawn line, then a Device when they snap last.
    const objects = typeof input.objects === "function" ? input.objects() : (input.objects ?? []);
    for (const set of objects) {
      for (const { path } of near) {
        for (const x of objectCrossings(path, set)) {
          if (distance(x, path.from) > tol) offer({ point: x, paths: [path], object: true });
        }
      }
      if (pick.track) return pick.track;
    }
    // 3. Along the nearest guide.
    let slide: (typeof near)[number] | null = null;
    for (const n of near) if (n.d <= tol && (!slide || n.d < slide.d)) slide = n;
    return slide ? { point: slide.foot, paths: [slide.path], object: false } : null;
  }
}

function valid(input: TrackInput): boolean {
  const { aperture, tol } = input;
  return finite(input.cursor) && Number.isFinite(aperture) && Number.isFinite(tol) && aperture > 0 && tol > 0;
}

/** The locked direction from `from` (paper radians, y down) as a polar guide. */
export function lockPath(from: Point, angleRad: number): TrackPath {
  const dir = { xIn: Math.cos(angleRad), yIn: Math.sin(angleRad) };
  return { kind: "polar", from, dir, deg: norm360((-angleRad * 180) / Math.PI), snap: null };
}

/**
 * What guides may cross, in Plot's snap order: drawn geometry first, then
 * Devices when they snap last, and never Devices for a Wall.
 */
export function trackObjects(input: { sheet: Sheet; devices: readonly Device[]; deviceSnap: DeviceSnap }): TrackObjects[] {
  const drawn = geometryForSnap({ sheet: input.sheet, devices: [] });
  if (input.deviceSnap === "none") return [drawn];
  const devices = geometryForSnap({ sheet: { ...input.sheet, shapes: [] }, devices: input.devices });
  if (input.deviceSnap === "last") return [drawn, devices];
  return [{ segments: [...drawn.segments, ...devices.segments], circles: [...drawn.circles, ...devices.circles] }];
}
