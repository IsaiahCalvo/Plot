import type { Device } from "../document/device.ts";
import { distance, projectOnSegment, shiftStepDeg, type Point } from "../document/geom.ts";
import type { Sheet } from "../document/sheet.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { dropPointModifiers, midFirst, trackingPoints } from "./snap-override.ts";
import { apertureInches, cycleSnap, geometryForSnap, lineUnder, snapChoices, type DeviceSnap, type SnapAxis, type SnapHit } from "../document/snap.ts";
import { isSnapKindOn } from "../document/snap-curves.ts";
import { DWELL_MS, lastLineDeg, lockPath, pointAlong, polarSnap, Tracker, trackConfig, trackObjects, type Acquired, type Track, type TrackPath } from "../document/snap-tracking.ts";
import { DEFAULT_POLAR_DEG, DEFAULT_POLAR_SNAP_STEP, polarSnapStepIn } from "../document/tool-settings.ts";
import { pageScaleOf } from "../document/scale.ts";
import { crossSvg, formatAngle, formatLength, px, screenLine, sized } from "./canvas-feedback.ts";
import { PX_PER_IN } from "./camera.ts";
import { liveViewportTurn, screenDeltaToPlan } from "./viewport-camera.ts";

/**
 * The desk's side of object snap tracking (F11) and polar tracking (F10):
 * one Tracker for whatever tool is asking for a point, the dwell timer, and
 * the dotted guides, `+` marks and tooltip. The model is
 * src/document/snap-tracking.ts; draw-ui.ts and edit-command.ts call in here.
 */

/** Screen pixels the pointer may sit off a guide and still slide on it. */
export const TRACK_TOL_PX = 6;

let objectTrack = true;
let polarTrack = true;
let polarDeg = DEFAULT_POLAR_DEG;

const tracker = new Tracker();
/** The lock-only track (Shift, or square): measured, not drawn. */
let quiet: Track | null = null;
/** The pointer the lock-only track was measured for: a later move that skipped tracking must not reuse it. */
let quietCursor: Point | null = null;

let ortho = false;
let polarRelative = false;
let polarSnapOn = false;
let polarSnapStep = DEFAULT_POLAR_SNAP_STEP;
/** The last line drawn (a segment of the run, or the last one finished): relative polar measures from it. */
let lastLine: { a: Point; b: Point } | null = null;

type TrackingNext = { objectTrack: boolean; polarTrack: boolean; polarDeg: number; ortho?: boolean; polarRelative?: boolean; polarSnap?: boolean; polarSnapStep?: number };

/** His settings (tool-settings.ts), applied by main.ts. */
export function setTracking(next: TrackingNext): void {
  objectTrack = next.objectTrack;
  ortho = next.ortho === true;
  polarTrack = next.polarTrack && !ortho;
  polarDeg = next.polarDeg;
  polarRelative = next.polarRelative === true;
  polarSnapOn = next.polarSnap === true;
  polarSnapStep = next.polarSnapStep ?? DEFAULT_POLAR_SNAP_STEP;
  if (!objectTrack) tracker.clear();
}

export function trackingState(): { objectTrack: boolean; polarTrack: boolean; polarDeg: number; ortho: boolean; polarRelative: boolean; polarSnap: boolean; polarSnapStep: number } {
  return { objectTrack, polarTrack, polarDeg, ortho, polarRelative, polarSnap: polarSnapOn, polarSnapStep };
}

/** A segment tool placed `a` to `b`: the next polar guides from `b` may measure from it. */
export function noteLastLine(a: Point, b: Point): void {
  lastLine = { a, b };
}

/**
 * AutoCAD's Ortho (F8) as it stands for this point: Shift held flips it, its
 * temporary override (AutoCAD, Temporary Override Keys: Shift toggles ORTHOMODE).
 */
export function orthoNow(shift: boolean): boolean {
  return ortho !== shift;
}

/** The steps a held line turns on: square with Ortho (F8) on, else his Shift snap angle (Settings > Annotations). */
export function heldStepDeg(): number {
  return ortho ? 90 : shiftStepDeg();
}

/**
 * The angle Ortho squares to, in plan degrees: the building's axis when the
 * Sheet has one (Plot's UCS), else level on screen in a turned view.
 */
export function orthoBaseDeg(axisDeg: number | null = null): number {
  if (axisDeg !== null) return axisDeg;
  const level = screenDeltaToPlan(1, 0, liveViewportTurn());
  return (Math.atan2(level.dy, level.dx) * 180) / Math.PI;
}

/** The tool ended or changed: acquired points go, as AutoCAD drops them. */
export function clearTracking(): void {
  tracker.clear();
  shiftCand = null;
  dropPointModifiers();
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

/** Move the pointer again where it last was, so the draw overlay repaints with new tracking state. */
export function replayPointer(): void {
  const move = lastMove;
  if (move && typeof window !== "undefined" && (move.target as Node).isConnected !== false) move.target.dispatchEvent(new PointerEvent("pointermove", move.init));
}

/** AutoCAD's TT: a clicked point that sends tracking guides for the points that follow. */
export function addTempTrackPoint(at: Point): void {
  tracker.addTemp(at);
}

export function acquiredPoints(): readonly Point[] {
  return tracker.acquired.map((a) => a.at);
}

export function lastTrack(): Track | null {
  return tracker.last;
}

/** Something else placed the point: no guide or tooltip for it. */
export function dropTrack(): void {
  tracker.last = null;
}

// The pointer rests without moving, so nothing calls back after the dwell. The
// last pointer move is sent again then, and the tool's own handler looks again.
let timer: ReturnType<typeof setTimeout> | null = null;
let lastMove: { target: EventTarget; init: PointerEventInit } | null = null;
/** The snap marker showing now, if any: Tab cycles only while one shows. */
let shownSnap: SnapHit | null = null;
/** Pointer moves seen, and the point the last snapping move could acquire: Shift takes it at once. */
let moveSeq = 0;
let shiftCand: { cand: Acquired; seq: number } | null = null;

function watchPointer(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotTrackPointer) return;
  marks.__plotTrackPointer = true;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (!event.target) return;
      moveSeq += 1;
      const { clientX, clientY, shiftKey, altKey, ctrlKey, metaKey, pointerId, pointerType } = event;
      lastMove = { target: event.target, init: { clientX, clientY, shiftKey, altKey, ctrlKey, metaKey, pointerId, pointerType, bubbles: true, cancelable: true, composed: true } };
    },
    { capture: true, passive: true },
  );
  // Shift-to-acquire (CADCraft, AutoCAD's POLARMODE 8): pressing Shift on a snap point picks it up
  // (or lets it go) without the rest. Only the press counts, so Shift held for Ortho picks up nothing.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Shift" || event.repeat || isTextEntryTarget(event.target)) return;
      const got = shiftCand;
      if (!got || got.seq !== moveSeq) return;
      tracker.acquireNow(got.cand);
      // After the desk's own keydown has seen Shift, so the move it sends again reads it held.
      requestAnimationFrame(() => {
        const move = lastMove;
        if (move && (move.target as Node).isConnected !== false) move.target.dispatchEvent(new PointerEvent("pointermove", { ...move.init, shiftKey: true }));
      });
    },
    { capture: true },
  );
  // AutoCAD: with several snaps in reach, Tab steps to the next one (OSNAP help). Only while a
  // snap marker shows and no field has the keys, so Tab keeps its other jobs everywhere else.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !shownSnap || isTextEntryTarget(event.target)) return;
      const tool = document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool ?? "select";
      if (tool === "select" || tool === "hand") return;
      const move = lastMove;
      // A repaint since the last move replaced the node under the pointer: ask again what is there.
      const target = move && (move.target as Node).isConnected !== false ? move.target : move ? document.elementFromPoint(move.init.clientX ?? 0, move.init.clientY ?? 0) : null;
      if (!move || !target || !cycleSnap()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const had = document.activeElement;
      target.dispatchEvent(new PointerEvent("pointermove", move.init));
      // The keys stay on the desk: a repaint must not hand them to the first rail button.
      requestAnimationFrame(() => {
        if (document.activeElement !== had) document.querySelector<HTMLElement>("[data-desk]")?.focus({ preventScroll: true });
      });
    },
    { capture: true },
  );
}

/**
 * The snap under the pointer this move (or none). Resting on one for the
 * dwell acquires it; a snap wins over tracking, so the last track is dropped.
 */
/** Where the pointer is and what it places from, so resting on a line can take its angle (Parallel). */
export type LineContext = { cursor: Point; sheet: Sheet; devices: readonly Device[]; zoom: number; base: Point | null; deviceSnap: DeviceSnap };

export function noteSnap(hit: SnapHit | null, snapOn: boolean, ctx?: LineContext): void {
  shownSnap = snapOn ? hit : null;
  if (typeof window !== "undefined") {
    watchPointer();
    // tab-start.ts leaves Tab alone while it would step through snaps here.
    (window as unknown as Record<string, boolean>).__plotSnapTab = shownSnap !== null && snapChoices() > 1;
  }
  // F11 acquires any snap point; with F11 off, Extension still acquires the end of a line (AutoCAD's Extension snap).
  const ext = isSnapKindOn("extension") && hit?.ext?.length ? hit.ext : undefined;
  const cand = snapOn && hit && hit.kind !== "nearest" && (objectTrack || ext) ? { at: hit.point, kind: hit.kind, ...(ext ? { ext } : {}) } : null;
  shiftCand = cand ? { cand, seq: moveSeq } : null;
  if (ctx) tracker.touchTemps(ctx.cursor, apertureInches(ctx.zoom));
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  let pending = tracker.hover(cand, now);
  // Parallel: rest on a line (not on a snap point) after the first point to take its angle.
  const fixed = hit && hit.kind !== "nearest";
  const line = ctx && snapOn && ctx.base && !fixed && isSnapKindOn("parallel") ? lineUnder(geometryForSnap({ sheet: ctx.sheet, devices: ctx.deviceSnap === "none" ? [] : ctx.devices }).segments, ctx.cursor, apertureInches(ctx.zoom)) : null;
  pending = tracker.hoverLine(line ? { a: line.a, b: line.b, at: projectOnSegment(ctx!.cursor, line.a, line.b).point } : null, ctx?.base ?? null, now) || pending;
  if (hit) tracker.last = null;
  if (timer !== null) clearTimeout(timer);
  timer = null;
  if (pending && typeof window !== "undefined") {
    timer = setTimeout(() => {
      timer = null;
      const move = lastMove;
      if (move && (move.target as Node).isConnected !== false) move.target.dispatchEvent(new PointerEvent("pointermove", move.init));
    }, DWELL_MS + 30);
  }
}

/**
 * Where tracking puts the pointer when no snap took it, or null. With the
 * segment locked (Shift, or square), only crossings on that lock count; with
 * polar on, the lock itself is shown and measured as a polar guide.
 */
export function trackPoint(input: {
  cursor: Point;
  sheet: Sheet;
  devices: readonly Device[];
  zoom: number;
  base: Point | null;
  axis: SnapAxis | null;
  deviceSnap: DeviceSnap;
  snapOn: boolean;
  /** The building axis polar angles start from, if the Sheet has one. */
  baseDeg?: number | null;
}): Track | null {
  const extension = input.snapOn && isSnapKindOn("extension");
  const parallel = input.snapOn && isSnapKindOn("parallel");
  if (!objectTrack && !polarTrack && !extension && !parallel && tracker.temps.length === 0) {
    tracker.last = null;
    return null;
  }
  const lastDeg = polarRelative ? lastLineDeg(input.base, lastLine) : null;
  const cfg = trackConfig({ otrack: objectTrack && input.snapOn, polar: polarTrack, polarDeg, baseDeg: input.baseDeg ?? 0, extension, parallel, relative: polarRelative, lastDeg });
  // Built only when a guide is near enough to cross something.
  const objects = input.snapOn ? () => trackObjects(input) : undefined;
  const query = { cursor: input.cursor, aperture: apertureInches(input.zoom), tol: apertureInches(input.zoom, TRACK_TOL_PX), cfg, base: input.base, objects };
  const step = polarSnapOn ? polarSnapStepIn(polarSnapStep, sheetScale(input.sheet)) : 0;
  if (!input.axis) {
    const found = tracker.track(query);
    const stepped = step > 0 ? polarSnap(found, step) : null;
    if (stepped) tracker.last = stepped;
    return stepped ?? found;
  }
  const lock = lockPath(input.axis.from, input.axis.angleRad);
  const hit = tracker.trackOnLock(lock, query);
  if (!hit && polarTrack) {
    // A typed length follows the lock; the segment's own pills already say its length and angle, so no tooltip.
    const t = (input.cursor.xIn - lock.from.xIn) * lock.dir.xIn + (input.cursor.yIn - lock.from.yIn) * lock.dir.yIn;
    if (t > 0) {
      const slid: Track = { point: { xIn: lock.from.xIn + lock.dir.xIn * t, yIn: lock.from.yIn + lock.dir.yIn * t }, paths: [lock], object: false };
      tracker.last = quiet = (step > 0 ? polarSnap(slid, step) : null) ?? slid;
      quietCursor = input.cursor;
    }
  }
  return hit;
}

function sheetScale(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

/**
 * With steps along guides on, where a locked segment (square, or Ortho) lands: the lock is measured
 * as a polar guide, so it steps too. Null with the steps off or no lock measured this move.
 */
export function lockedStep(cursor: Point): Point | null {
  const fresh = quietCursor !== null && quietCursor.xIn === cursor.xIn && quietCursor.yIn === cursor.yIn;
  return polarSnapOn && fresh && quiet && tracker.last === quiet ? quiet.point : null;
}

/** The one guide the pointer slides on (where it starts, its angle), or null at a crossing or off every guide. */
export function guideUnderPointer(): { from: Point; deg: number } | null {
  const t = tracker.last;
  const path = t && !t.object && t.paths.length === 1 ? t.paths[0]! : null;
  return path ? { from: path.from, deg: path.deg } : null;
}

/** Direct distance entry: the typed length along the guide the pointer is on, or null. */
export function typedOnGuide(distanceIn: number): Point | null {
  return pointAlong(tracker.last, distanceIn);
}

const NAMES: Readonly<Record<string, string>> = {
  endpoint: "Endpoint",
  midpoint: "Midpoint",
  center: "Center",
  intersection: "Intersection",
  perpendicular: "Perpendicular",
  quadrant: "Quadrant",
  tangent: "Tangent",
  gcenter: "Geometric center",
  apparent: "Apparent intersection",
};

function pathName(path: TrackPath): string {
  if (path.temp) return "Temporary point";
  if (path.kind === "extension") return "Extension";
  if (path.kind === "parallel") return "Parallel";
  return path.kind === "polar" ? "Polar" : (NAMES[path.snap ?? ""] ?? "Point");
}

/** The tooltip: "Endpoint: 3'-4" at 90°" (AutoCAD writes "<"; plain words say "at"), two guides at a crossing, or where a guide meets a line. */
export function trackTip(track: Track, scale: number | null): string {
  const [a, b] = track.paths;
  if (!a) return "";
  if (b) return `${pathName(a)} at ${angleText(a)}, ${pathName(b)} at ${angleText(b)}`;
  if (track.object) return `Intersection: ${pathName(a)} at ${angleText(a)}`;
  return `${pathName(a)}: ${formatLength(distance(a.from, track.point), scale)} at ${angleText(a)}`;
}

/** A guide's angle; a relative polar guide says it is measured from the last line. */
function angleText(path: TrackPath): string {
  return path.relDeg === undefined ? formatAngle(path.deg) : `${formatAngle(path.relDeg)} to the last line`;
}

function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

/** The `+` on each acquired point, the dotted guides and the tooltip, in overlay units. */
export function trackingSvg(zoom: number, scale: number | null): string {
  const parts: string[] = [];
  const arm = px(4, zoom);
  const w = n(px(1.5, zoom));
  for (const a of tracker.acquired) {
    const x = a.at.xIn * PX_PER_IN;
    const y = a.at.yIn * PX_PER_IN;
    parts.push(`<path class="track-acquired" ${sized({ x, y }, zoom)} stroke-width="${w}" d="M${n(x - arm)} ${n(y)} H${n(x + arm)} M${n(x)} ${n(y - arm)} V${n(y + arm)}" />`);
  }
  for (const t of tracker.temps) {
    const x = t.at.xIn * PX_PER_IN;
    const y = t.at.yIn * PX_PER_IN;
    parts.push(`<path class="track-acquired" ${sized({ x, y }, zoom)} data-track-temp stroke-width="${w}" d="M${n(x - arm)} ${n(y)} H${n(x + arm)} M${n(x)} ${n(y - arm)} V${n(y + arm)}" />`);
  }
  // M2P's first point, while it waits for the second.
  const midA = midFirst();
  if (midA) parts.push(crossSvg(midA, zoom, 9));
  // TRACKING's temporary points, joined in order.
  const tk = trackingPoints();
  if (tk.length) {
    const d = tk.map((p, i) => `${i ? "L" : "M"}${n(p.xIn * PX_PER_IN)} ${n(p.yIn * PX_PER_IN)}`).join(" ");
    parts.push(`<path class="track-guide" data-tracking-path ${screenLine(1, [2, 3])} fill="none" d="${d}" />`);
    for (const p of tk) parts.push(`<g data-tracking-point>${crossSvg(p, zoom, 7)}</g>`);
  }
  // The line Parallel took its angle from keeps a small "//" where the pointer rested, as AutoCAD marks it.
  const par = tracker.parallel;
  if (par) {
    const x = par.at.xIn * PX_PER_IN;
    const y = par.at.yIn * PX_PER_IN;
    const along = { x: par.dir.xIn * px(5, zoom), y: par.dir.yIn * px(5, zoom) };
    const side = { x: -par.dir.yIn * px(3, zoom), y: par.dir.xIn * px(3, zoom) };
    const tick = (k: number): string => `M${n(x + side.x * k - along.x)} ${n(y + side.y * k - along.y)} L${n(x + side.x * k + along.x)} ${n(y + side.y * k + along.y)}`;
    parts.push(`<path class="track-acquired" ${sized({ x, y }, zoom)} data-track-parallel stroke-width="${w}" d="${tick(-1)} ${tick(1)}" />`);
  }
  const track = tracker.last;
  if (track && track !== quiet) {
    const past = px(60, zoom) / PX_PER_IN;
    for (const path of track.paths) {
      const end = { xIn: track.point.xIn + path.dir.xIn * past, yIn: track.point.yIn + path.dir.yIn * past };
      parts.push(`<path class="track-guide" ${screenLine(1, [2, 3])} d="M${n(path.from.xIn * PX_PER_IN)} ${n(path.from.yIn * PX_PER_IN)} L${n(end.xIn * PX_PER_IN)} ${n(end.yIn * PX_PER_IN)}" />`);
    }
    // Where guides cross, or a guide meets a line, the point sits off the pointer: mark it.
    if (track.paths.length > 1 || track.object) parts.push(crossSvg(track.point, zoom, 9));
    parts.push(tipSvg(track.point, trackTip(track, scale), zoom));
  }
  return parts.join("");
}

let ruler: CanvasRenderingContext2D | null | undefined;

/** The tip's words at 11px, measured: a guess by letter count left a wide black tail after "Polar: 2.01\" at 270°". */
function tipWidth(text: string): number {
  if (ruler === undefined && typeof document !== "undefined" && typeof document.createElement === "function") {
    ruler = document.createElement("canvas").getContext?.("2d") ?? null;
    if (ruler) ruler.font = `500 11px ${getComputedStyle(document.documentElement).getPropertyValue("--font-ui").trim() || "sans-serif"}`;
  }
  return ruler ? ruler.measureText(text).width : text.length * 6.3;
}

/** The tooltip below and right of the point, upright on the screen in a turned view. */
function tipSvg(at: Point, text: string, zoom: number): string {
  const view = liveViewportTurn();
  const off = screenDeltaToPlan(px(16, zoom), px(18, zoom), view);
  const h = px(18, zoom);
  const w = px(tipWidth(text) + 14, zoom);
  const font = px(11, zoom);
  const x = at.xIn * PX_PER_IN + off.dx;
  const y = at.yIn * PX_PER_IN + off.dy;
  return `<g ${sized({ x: at.xIn * PX_PER_IN, y: at.yIn * PX_PER_IN }, zoom)}><g class="track-tip" data-track-tip transform="translate(${n(x)} ${n(y)}) rotate(${n(-view)})"><rect x="0" y="0" width="${n(w)}" height="${n(h)}" rx="${n(px(4, zoom))}" /><text x="${n(px(7, zoom))}" y="${n(h / 2 + font * 0.36)}" font-size="${n(font)}">${escapeText(text)}</text></g></g>`;
}
