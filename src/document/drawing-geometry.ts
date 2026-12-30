import { degToRad, distance, radToDeg, SHIFT_STEP_DEG, type Point } from "./geom.ts";
import { apertureInches } from "./snap.ts";

/**
 * The screen-pixel side of drawing, as pure arithmetic.
 *
 * The rule this file exists to enforce is in docs/research/survey-draw-and-scroll.md
 * section 0: geometry is stored in inches, and everything a hand has to hit or
 * feel -- a drag gate, a click-versus-drag threshold, an arrowhead floor -- is
 * decided in screen pixels and converted down. Nothing here touches the DOM, so
 * all of it is testable at 4%, 100% and 800% zoom.
 */

/** Zoom floor, so a converted threshold can never divide by zero. Spec 7.5. */
export const MIN_ZOOM = 0.04;

/** Inches per screen pixel at this zoom. */
export function inchesPerScreenPx(zoom: number): number {
  return apertureInches(zoom, 1);
}

/** A screen-pixel length as inches at this zoom. Spec 4.3. */
export function screenPxToInches(zoom: number, screenPx: number): number {
  return apertureInches(zoom, screenPx);
}

/** A screen-pixel length in the paper's own user units (inch * 96). */
export function screenPxToUserUnits(zoom: number, screenPx: number): number {
  return screenPx / Math.max(zoom, MIN_ZOOM);
}

// --- click versus drag, spec 4.3 ---------------------------------------------

/** A marquee or lasso does not start until the pointer has traveled this far. */
/** Survey's lasso takes a new point every 4 screen pixels. */
export const LASSO_GAP_PX = 4;
export const MARQUEE_DRAG_PX = 5;

/** Below this, a pointerup on a Shape was a click, not a drag. */
export const CLICK_VS_DRAG_PX = 3;

/** A click inside this window after a drag is not read as a double-click. */
export const DOUBLE_CLICK_COOLDOWN_MS = 400;

/** Gate for line and arrow: the gesture must travel more than 3 screen px. */
export const LINE_GATE_PX = 3;

/** Gate for rectangle and ellipse: more than 2 screen px on either axis. */
export const BOX_GATE_PX = 2;

export function traveledPx(zoom: number, from: Point, to: Point): number {
  return distance(from, to) / inchesPerScreenPx(zoom);
}

/** True once the pointer has moved far enough to be a drag rather than a click. */
export function movedFarEnough(zoom: number, from: Point, to: Point, screenPx = CLICK_VS_DRAG_PX): boolean {
  return traveledPx(zoom, from, to) > screenPx;
}

export type DragOutTool = "line" | "divider" | "matchline" | "arrow" | "wall" | "rectangle" | "view" | "circle" | "cloud" | "text" | "callout";

/**
 * Spec 4.4.6 -- below the gate nothing happens: no Shape, no selection change,
 * no message, and the tool stays armed. Silence, not a complaint.
 */
export function dragOutPassesGate(input: { tool: DragOutTool; zoom: number; start: Point; current: Point }): boolean {
  const dx = Math.abs(input.current.xIn - input.start.xIn);
  const dy = Math.abs(input.current.yIn - input.start.yIn);
  if (input.tool === "line" || input.tool === "arrow" || input.tool === "wall") {
    return Math.hypot(dx, dy) > screenPxToInches(input.zoom, LINE_GATE_PX);
  }
  const gate = screenPxToInches(input.zoom, BOX_GATE_PX);
  return dx > gate || dy > gate;
}

// --- angle constraints, spec 5.5 ---------------------------------------------

/** Soft-snap window. Plot's Shift lock stays hard; this is for rotation. */
export const SOFT_SNAP_DEG = 3;

export function softSnapAngleDeg(deg: number, stepDeg = SHIFT_STEP_DEG, thresholdDeg = SOFT_SNAP_DEG): number {
  const nearest = Math.round(deg / stepDeg) * stepDeg;
  if (Math.abs(deg - nearest) <= thresholdDeg) {
    return ((nearest % 360) + 360) % 360;
  }
  return deg;
}

/** The angle of a rotate drag, in degrees, measured from the box center. */
export function rotationDeg(center: Point, pointer: Point): number {
  return radToDeg(Math.atan2(pointer.yIn - center.yIn, pointer.xIn - center.xIn));
}

export function rotatePoint(point: Point, center: Point, deg: number): Point {
  const rad = degToRad(deg);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.xIn - center.xIn;
  const dy = point.yIn - center.yIn;
  return { xIn: center.xIn + dx * cos - dy * sin, yIn: center.yIn + dx * sin + dy * cos };
}

// --- arrowheads, spec 4.6 ----------------------------------------------------

/**
 * The floor that keeps a head readable on a hairline at a zoomed-out sheet. Screen and print draw
 * heads at zoom 1, so this is 0.18 in on paper: AutoCAD's imperial arrow size (DIMASZ 0.18), the
 * head a Callout leader already has, and the size an Arrow's heads store (DEFAULT_ARROW_IN).
 * At 8 px a 0.015 in Arrow's head was 1/12 in and read as a plain line at fit-page zoom (D#16).
 */
export const HEAD_FLOOR_PX = 0.18 * 96;

/** Survey's ratio: the head is three times the stroke it sits on. */
export const HEAD_WEIGHT_RATIO = 3;

/**
 * A head never takes more than this share of its line, so a short arrow has a small head and it grows as
 * the line is pulled out (owner, 2026-12-30, KAL-1060). Survey's number (lineRenderHelpers.js, HEAD_LENGTH_SHARE).
 */
export const HEAD_LENGTH_SHARE = 0.375;
const headRoomIn = (lengthIn: number): number => HEAD_LENGTH_SHARE * Math.max(lengthIn, 0);

/** A callout's head is the default arrowhead size (DEFAULT_ARROW_IN, 0.18 in), passed where a stroke weight goes: head = weight x 3 (UI audit 18: it printed 0.54 in, three times over). */
export const CALLOUT_HEAD_WEIGHT_IN = 0.18 / HEAD_WEIGHT_RATIO;
export type ArrowheadStyle = "none" | "solid" | "vShape" | "openTriangle" | "openCircle" | GridHead;

/**
 * The heads Survey's Endings grid adds to the open arrow (lineRenderHelpers.js, `drawboardHeadShapes`).
 * `solid` and `openCircle` are Plot's own, older sizes: jobs saved with them keep them.
 */
export type GridHead = "slash" | "square" | "rOpenArrow" | "circle" | "closedArrow" | "rClosedArrow" | "diamond" | "butt";
export const GRID_HEADS: readonly GridHead[] = ["slash", "square", "rOpenArrow", "circle", "closedArrow", "rClosedArrow", "diamond", "butt"];

export function isGridHead(value: unknown): value is GridHead {
  return GRID_HEADS.includes(value as GridHead);
}

/** Survey's open arrow: two strokes this many line widths long, this far off the line, meeting at the end. */
const OPEN_ARM_RATIO = 8;
const OPEN_ARM_SPREAD = Math.PI / 6;
const SPREAD = { cos: Math.cos(OPEN_ARM_SPREAD), sin: Math.sin(OPEN_ARM_SPREAD) };

/**
 * Survey's open arrowhead (lineRenderHelpers.js, V_SHAPE): two strokes that meet on the end itself,
 * so the line runs right up to it. Held to the same least size as every head, and to its share of the line.
 */
export function openHeadPoints(input: { at: Point; angleRad: number; weightIn: number; lengthIn: number }): [Point, Point, Point] {
  const arm = Math.min(Math.max(input.weightIn * OPEN_ARM_RATIO, HEAD_FLOOR_PX / 96), headRoomIn(input.lengthIn) / SPREAD.cos);
  const end = (spread: number): Point => ({
    xIn: input.at.xIn - arm * Math.cos(input.angleRad + spread),
    yIn: input.at.yIn - arm * Math.sin(input.angleRad + spread),
  });
  return [end(OPEN_ARM_SPREAD), input.at, end(-OPEN_ARM_SPREAD)];
}

/** Survey's slash leans 51 degrees off the line and reaches 5.7 widths each way. */
const SLASH = { x: Math.cos((129 * Math.PI) / 180) * 5.7, y: Math.sin((129 * Math.PI) / 180) * 5.7 };

/** Each head in line widths: x runs along the line and out of its end, which is 0,0. `back` is where the line stops under it. */
const GRID_HEAD_SHAPES: Readonly<Record<GridHead | "vShape" | "openTriangle", { readonly points: readonly (readonly [number, number])[]; readonly closed: boolean; readonly fill: boolean; readonly back: number }>> = {
  vShape: { points: [[-8 * SPREAD.cos, -8 * SPREAD.sin], [0, 0], [-8 * SPREAD.cos, 8 * SPREAD.sin]], closed: false, fill: false, back: 0 },
  openTriangle: { points: [[0, 0], [-6.2, -3.6], [-6.2, 3.6]], closed: true, fill: false, back: 6.7 },
  slash: { points: [[SLASH.x, SLASH.y], [-SLASH.x, -SLASH.y]], closed: false, fill: false, back: 0 },
  square: { points: [[0, -2], [0, 2], [-4, 2], [-4, -2]], closed: true, fill: false, back: 4.5 },
  rOpenArrow: { points: [[0, -5.6 * SPREAD.sin], [-5.6 * SPREAD.cos, 0], [0, 5.6 * SPREAD.sin]], closed: false, fill: false, back: 0 },
  circle: { points: [[-2.2, 0]], closed: true, fill: false, back: 4.9 },
  closedArrow: { points: [[0, 0], [-6.2, -3.6], [-6.2, 3.6]], closed: true, fill: true, back: 6.2 },
  rClosedArrow: { points: [[0, -2.8], [-4.85, 0], [0, 2.8]], closed: true, fill: true, back: 4.85 },
  diamond: { points: [[0, 0], [-2.65, -2.65], [-5.3, 0], [-2.65, 2.65]], closed: true, fill: false, back: 5.8 },
  butt: { points: [[0, -4], [0, 4]], closed: false, fill: false, back: 0 },
};
const GRID_CIRCLE_R = 2.2;

/** One line width for a grid head, held to the open arrow's least size and to its share of the line. */
function gridUnitIn(weightIn: number, lengthIn: number): number {
  return Math.min(Math.max(weightIn, HEAD_FLOOR_PX / 96 / OPEN_ARM_RATIO), headRoomIn(lengthIn) / (OPEN_ARM_RATIO * SPREAD.cos));
}

export type GridHeadInk =
  | { readonly kind: "path"; readonly points: readonly Point[]; readonly closed: boolean; readonly fill: boolean }
  | { readonly kind: "circle"; readonly center: Point; readonly r: number };

/** What a grid head draws at the end `at` of a line `lengthIn` long, running at `angleRad`. */
export function gridHeadInk(style: GridHead, input: { at: Point; angleRad: number; weightIn: number; lengthIn: number }): GridHeadInk {
  return headInk(style, input.at, input.angleRad, gridUnitIn(input.weightIn, input.lengthIn));
}

/** Any head at a line width of `unit`: the page's heads above, and the small samples on the buttons (line-ends-card.ts). */
export function headInk(style: GridHead | "vShape" | "openTriangle", at: Point, angleRad: number, unit: number): GridHeadInk {
  const shape = GRID_HEAD_SHAPES[style];
  const cos = Math.cos(angleRad) * unit;
  const sin = Math.sin(angleRad) * unit;
  const points = shape.points.map(([x, y]) => ({ xIn: at.xIn + x * cos - y * sin, yIn: at.yIn + x * sin + y * cos }));
  if (style === "circle") return { kind: "circle", center: points[0]!, r: GRID_CIRCLE_R * unit };
  return { kind: "path", points, closed: shape.closed, fill: shape.fill };
}

/** How far the line stops short of that head, in line widths. */
export function headBack(style: GridHead | "vShape" | "openTriangle"): number {
  return GRID_HEAD_SHAPES[style].back;
}

/** max(3 * weight, 8 screen px), held to its share of the line. Spec 4.6. */
export function headSizeIn(input: { weightIn: number; zoom: number; lengthIn: number }): number {
  const wanted = Math.max(input.weightIn * HEAD_WEIGHT_RATIO, screenPxToInches(input.zoom, HEAD_FLOOR_PX));
  return Math.min(wanted, headRoomIn(input.lengthIn));
}

/**
 * The head is centered on the endpoint -- tip 2/3 beyond it, base 1/3 behind --
 * rather than tipped at it, so its visual mass lands on the point. Spec 4.6.
 */
export function solidHeadPoints(input: { at: Point; angleRad: number; sizeIn: number }): [Point, Point, Point] {
  const size = input.sizeIn;
  const local: [number, number][] = [
    [-size / 3, -size / 2],
    [(size * 2) / 3, 0],
    [-size / 3, size / 2],
  ];
  const cos = Math.cos(input.angleRad);
  const sin = Math.sin(input.angleRad);
  const mapped = local.map(([x, y]) => ({
    xIn: input.at.xIn + x * cos - y * sin,
    yIn: input.at.yIn + x * sin + y * cos,
  }));
  return [mapped[0]!, mapped[1]!, mapped[2]!];
}

/**
 * How far the shaft stops short, so a hollow head reads as a clean ring on the
 * end of a line rather than a ring with a line stabbed through it. The half
 * weight terms account for the round cap. Spec 4.6.
 */
export function bodyInsetIn(style: ArrowheadStyle, weightIn: number, sizeIn: number, lengthIn = Infinity): number {
  if (isGridHead(style)) {
    const { back, fill } = GRID_HEAD_SHAPES[style];
    if (back === 0) return 0;
    const unit = gridUnitIn(weightIn, lengthIn);
    // A hollow head's half cap keeps the line's width when the head shrinks; two heads never cross.
    return Math.min(back * unit + (fill ? 0 : Math.max(0, weightIn - unit) / 2), lengthIn / 2);
  }
  if (style === "solid") {
    return sizeIn / 3;
  }
  if (style === "openTriangle") {
    return sizeIn / 3 + weightIn / 2;
  }
  if (style === "openCircle") {
    return sizeIn / 2 + weightIn / 2;
  }
  return 0;
}

/** Pull `to` back along the segment by `insetIn`, never past `from`. */
export function insetEnd(from: Point, to: Point, insetIn: number): Point {
  const length = distance(from, to);
  if (length <= 0 || insetIn <= 0) {
    return to;
  }
  const t = Math.max(0, 1 - insetIn / length);
  return { xIn: from.xIn + (to.xIn - from.xIn) * t, yIn: from.yIn + (to.yIn - from.yIn) * t };
}

// --- marquee and nudge, spec 5.4 and 5.5 -------------------------------------

export type MarqueeMode = "window" | "crossing";

/** AutoCAD's rule: left to right is Window, right to left is Crossing. */
export function marqueeMode(x0: number, x1: number): MarqueeMode {
  return x1 >= x0 ? "window" : "crossing";
}

/** Space swaps the two while the box is being drawn, as in Survey (cycleMarqueeDirection). */
export function flipMode(mode: MarqueeMode, flip = false): MarqueeMode {
  return flip ? (mode === "window" ? "crossing" : "window") : mode;
}

export const NUDGE_IN = 1 / 16;
export const NUDGE_SHIFT_IN = 1 / 4;
export const NUDGE_FINE_IN = 1 / 64;

export function nudgeStepIn(modifiers: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }): number {
  if (modifiers.ctrlKey === true || modifiers.metaKey === true) {
    return NUDGE_FINE_IN;
  }
  return modifiers.shiftKey === true ? NUDGE_SHIFT_IN : NUDGE_IN;
}

/** Arrow key to a delta in inches, or `null` when the key is not an arrow. */
export function nudgeDelta(
  key: string,
  modifiers: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
): { dxIn: number; dyIn: number } | null {
  const step = nudgeStepIn(modifiers);
  if (key === "ArrowLeft") {
    return { dxIn: -step, dyIn: 0 };
  }
  if (key === "ArrowRight") {
    return { dxIn: step, dyIn: 0 };
  }
  if (key === "ArrowUp") {
    return { dxIn: 0, dyIn: -step };
  }
  if (key === "ArrowDown") {
    return { dxIn: 0, dyIn: step };
  }
  return null;
}
