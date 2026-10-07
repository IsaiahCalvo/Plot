import { MIN_ZOOM } from "../document/drawing-geometry.ts";
import type { Box } from "../document/shapes.ts";

/**
 * The shared selection handle kit: Survey's look, Visio's pin, draw.io's
 * resize rule. Every resizable or turnable pick on the desk -- a Shape, a
 * multi-pick, a Device, the Notes box -- reads its sizes and its math here.
 * Research and rulings: docs/research/handles-rotate-anchor.md.
 *
 * The resize rule (`resizeAbout`) is ported from mxGraph's
 * `mxVertexHandler.prototype.union` (https://github.com/jgraph/mxgraph),
 * Copyright (c) 2006-2020 JGraph Ltd, Apache License 2.0
 * (vendor/mxgraph/LICENSE). Plot generalizes its `centered` flag to any anchor
 * point, so a moved pin holds still the way the center does in draw.io.
 */

type Point = { xIn: number; yIn: number };

/** Survey's handle metrics, in screen pixels (selectionHandleVisibility.js, handleHitPad.js). */
export const KIT = {
  cornerR: 5.5,
  ring: 1,
  pillLong: 28,
  pillShort: 8,
  pillRx: 4,
  rotateR: 10,
  rotateIcon: 14,
  arm: 36,
  gap: 4,
  padFine: 32,
  padCoarse: 44,
  pinR: 6,
  pinSnap: 10,
} as const;

/** Where the pin sits inside its box, as fractions: Visio's LocPinX and LocPinY. */
export type Pin = { readonly fx: number; readonly fy: number };

export const CENTER_PIN: Pin = { fx: 0.5, fy: 0.5 };

export function isCenterPin(pin: Pin | null | undefined): boolean {
  return !pin || (Math.abs(pin.fx - 0.5) < 1e-6 && Math.abs(pin.fy - 0.5) < 1e-6);
}

export function pinPoint(box: Box, pin: Pin | null | undefined): Point {
  const p = pin ?? CENTER_PIN;
  return { xIn: box.xIn + box.widthIn * p.fx, yIn: box.yIn + box.heightIn * p.fy };
}

/** The pin that puts this point on this box. A box with no width keeps the middle. */
export function pinFrom(box: Box, point: Point): Pin {
  return {
    fx: box.widthIn > 1e-9 ? (point.xIn - box.xIn) / box.widthIn : 0.5,
    fy: box.heightIn > 1e-9 ? (point.yIn - box.yIn) / box.heightIn : 0.5,
  };
}

/** The nine places a pin snaps to: four corners, four edge middles, the center. */
export const PIN_STOPS: readonly Pin[] = [0, 0.5, 1].flatMap((fy) => [0, 0.5, 1].map((fx) => ({ fx, fy })));

/** Screen pixels to inches at this zoom. */
export function pxToIn(px: number, zoom: number): number {
  return px / (96 * Math.max(zoom, MIN_ZOOM));
}

/**
 * Drop the pin where the pointer is, pulled onto the nearest of the nine stops
 * within 10 screen px. Alt (`free`) leaves it where the pointer is.
 */
export function snapPin(input: { box: Box; raw: Point; zoom: number; free?: boolean }): { pin: Pin; point: Point; stop: boolean } {
  if (!input.free) {
    const reach = pxToIn(KIT.pinSnap, input.zoom);
    let best: { pin: Pin; d: number } | null = null;
    for (const stop of PIN_STOPS) {
      const at = pinPoint(input.box, stop);
      const d = Math.hypot(at.xIn - input.raw.xIn, at.yIn - input.raw.yIn);
      if (d <= reach && (!best || d < best.d)) best = { pin: stop, d };
    }
    if (best) return { pin: best.pin, point: pinPoint(input.box, best.pin), stop: true };
  }
  return { pin: pinFrom(input.box, input.raw), point: input.raw, stop: false };
}

/** The pin's spot after a turn about it: still the same point, on the new box. */
export function pinAfterTurn(before: Box, pin: Pin, after: Box): Pin {
  return pinFrom(after, pinPoint(before, pin));
}

/** The hit pad under one grabber, in screen px: Survey's 32 or 44, shrunk so pads tile. */
export function hitPadPx(input: { coarse: boolean; neighborPx?: number; minPx: number }): number {
  const base = input.coarse ? KIT.padCoarse : KIT.padFine;
  const room = input.neighborPx !== undefined && Number.isFinite(input.neighborPx) ? input.neighborPx : base;
  return Math.max(input.minPx, Math.min(base, room));
}

/**
 * Survey's zoom rule for selection chrome (SVGSelectionOverlay.jsx,
 * selectionHandleVisibility.js, svgTransformMath.js `clampInverseScale`).
 * Survey draws its handles in page units sized `base * sqrt(inverseScale)`,
 * with the inverse scale capped at 3 for anything you see. On screen that is
 * `base * sqrt(min(1/s, 3)) * s`: the dots grow with the square root of the
 * zoom as you zoom in (twice the size at 400%), and shrink as you zoom out.
 * Hit pads stay the same on screen until the cap, then shrink with the page.
 * Survey's 100% puts one PDF point on one CSS px (72 to the inch); Plot's 100%
 * is 96 to the inch, so Plot's zoom times 96/72 is Survey's zoom for the same
 * paper on screen. docs/research/handles-rotate-anchor.md section 7.
 */
export const SURVEY_PER_PLOT_ZOOM = 96 / 72;
export const SURVEY_MAX_VISUAL_INVERSE = 3;
/** The longest the rotate handle's stem gets, in screen px (Plot's cap on Survey's rule). */
export const ARM_MAX_PX = 72;

/** Survey's frame padding: 2 page units, which is 2 points, at every zoom (SVGSelectionOverlay `padding`). */
export const KIT_FRAME_PAD_IN = 2 / 72;

/** The frame Survey draws its grabbers on: the box, 2 points out on every side. */
export function kitFrame(box: Box): Box {
  const p = KIT_FRAME_PAD_IN;
  return { xIn: box.xIn - p, yIn: box.yIn - p, widthIn: box.widthIn + p * 2, heightIn: box.heightIn + p * 2 };
}

/** Survey's zoom for the same paper on screen as Plot's `zoom`. */
export function surveyScale(zoom: number): number {
  return Math.max(zoom, MIN_ZOOM) * SURVEY_PER_PLOT_ZOOM;
}

/** How big Survey draws a handle at this zoom, as a multiple of its size at Survey's 100%. */
export function kitFactor(zoom: number | undefined): number {
  if (zoom === undefined) return 1;
  const s = surveyScale(zoom);
  return Math.sqrt(Math.min(1 / s, SURVEY_MAX_VISUAL_INVERSE)) * s;
}

/** Survey's hit pads: the same on screen, until the cap makes them shrink with the page. */
export function padFactor(zoom: number | undefined): number {
  if (zoom === undefined) return 1;
  const s = surveyScale(zoom);
  return Math.min(1 / s, SURVEY_MAX_VISUAL_INVERSE) * s;
}

/** Survey's fit test reads the raw inverse scale, uncapped, so crowded handles still hide on zoom-out. */
function tierFactor(zoom: number | undefined): number {
  return zoom === undefined ? 1 : Math.sqrt(surveyScale(zoom));
}

/** Which tier of Survey's set fits a box this many screen px across, at this zoom. */
export function kitTier(wPx: number, hPx: number, zoom?: number): "all" | "corners" | "single" {
  const k = tierFactor(zoom);
  const dot = KIT.cornerR * 2 * k;
  const gap = KIT.gap * k;
  if (!(wPx >= dot + gap && hPx >= dot + gap)) return "single";
  const allFit = wPx >= dot + KIT.pillLong * k + gap * 2 && hPx >= dot + KIT.pillLong * k + gap * 2;
  return allFit ? "all" : "corners";
}

/**
 * Survey's stem, in screen px: `max(36, rotationR + half the top grabber + 4)`
 * in page units. The 36 is a page length, so the stem grows with the zoom.
 */
export function armPx(tier: "all" | "corners" | "single", zoom?: number): number {
  const k = tierFactor(zoom);
  const top = tier === "all" ? KIT.pillShort / 2 : KIT.cornerR;
  const s = zoom === undefined ? 1 : surveyScale(zoom);
  const clear = (KIT.rotateR + top + KIT.gap) * kitFactor(zoom);
  // Survey lets the stem grow without end (36 page units is 144 px at 400%);
  // Plot stops it at twice its 100% length so the handle stays on screen.
  return Math.max(clear, Math.min(KIT.arm * s, ARM_MAX_PX), (KIT.rotateR + top + KIT.gap) * k);
}

/** Which edges a box handle moves: draw.io's top row, bottom row, left and right. */
type Edges = { left: boolean; right: boolean; top: boolean; bottom: boolean };

const EDGES: Readonly<Record<string, Edges>> = {
  tl: { left: true, right: false, top: true, bottom: false },
  mt: { left: false, right: false, top: true, bottom: false },
  tr: { left: false, right: true, top: true, bottom: false },
  mr: { left: false, right: true, top: false, bottom: false },
  br: { left: false, right: true, top: false, bottom: true },
  mb: { left: false, right: false, top: false, bottom: true },
  bl: { left: true, right: false, top: false, bottom: true },
  ml: { left: true, right: false, top: false, bottom: false },
};

export function edgesOf(handle: string): Edges | null {
  return EDGES[handle] ?? null;
}

/** The side opposite the grabbed handle: what an ordinary resize holds still. */
export function oppositePoint(handle: string, box: Box): Point {
  const e = EDGES[handle];
  const x = !e || (!e.left && !e.right) ? box.xIn + box.widthIn / 2 : e.left ? box.xIn + box.widthIn : box.xIn;
  const y = !e || (!e.top && !e.bottom) ? box.yIn + box.heightIn / 2 : e.top ? box.yIn + box.heightIn : box.yIn;
  return { xIn: x, yIn: y };
}

/** The point on the box the grabbed handle sits on. */
export function handlePoint(handle: string, box: Box): Point {
  const e = EDGES[handle];
  const x = !e || (!e.left && !e.right) ? box.xIn + box.widthIn / 2 : e.left ? box.xIn : box.xIn + box.widthIn;
  const y = !e || (!e.top && !e.bottom) ? box.yIn + box.heightIn / 2 : e.top ? box.yIn : box.yIn + box.heightIn;
  return { xIn: x, yIn: y };
}

/**
 * What a resize holds still (ruling 4). Ctrl or Cmd (`toPin`) holds the pin,
 * which is the center until he moves it: draw.io's centered resize. A pin he
 * has moved holds still without a key, Visio's anchor. Otherwise the opposite
 * side holds, as in Survey and draw.io.
 */
export function resizeAnchorFor(input: { handle: string; box: Box; pin?: Pin | null; toPin?: boolean }): Point {
  const usePin = input.toPin === true || !isCenterPin(input.pin);
  return usePin ? pinPoint(input.box, input.pin) : oppositePoint(input.handle, input.box);
}

/** Spec 5.5: nothing collapses to nothing. */
export const KIT_MIN_SCALE = 0.05;

/**
 * draw.io's `union`, about any anchor. Each axis the handle drives scales by
 * how far the pointer is from the anchor against how far the handle was. When
 * the pin sits on the grabbed edge itself there is nothing to scale against,
 * so that axis falls back to the opposite side. `constrained` (Shift) keeps
 * the proportions the way Survey does: the two scales averaged, each keeping
 * its sign, so a drag through the anchor flips only the axis that crossed.
 */
export function resizeAbout(input: { handle: string; box: Box; pointer: Point; anchor: Point; constrained?: boolean }): Box {
  const e = EDGES[input.handle];
  if (!e) return input.box;
  const grabbed = handlePoint(input.handle, input.box);
  const opposite = oppositePoint(input.handle, input.box);
  const drivesX = e.left || e.right;
  const drivesY = e.top || e.bottom;
  const tiny = 1e-6 * Math.max(1, input.box.widthIn, input.box.heightIn);
  const ax = drivesX && Math.abs(grabbed.xIn - input.anchor.xIn) > tiny ? input.anchor.xIn : opposite.xIn;
  const ay = drivesY && Math.abs(grabbed.yIn - input.anchor.yIn) > tiny ? input.anchor.yIn : opposite.yIn;
  let sx = drivesX ? safeRatio(input.pointer.xIn - ax, grabbed.xIn - ax) : 1;
  let sy = drivesY ? safeRatio(input.pointer.yIn - ay, grabbed.yIn - ay) : 1;
  if (input.constrained === true && drivesX && drivesY) {
    const mag = (Math.abs(sx) + Math.abs(sy)) / 2;
    sx = Math.sign(sx || 1) * mag;
    sy = Math.sign(sy || 1) * mag;
  } else if (input.constrained === true) {
    // An edge pill with Shift: the other axis follows, about the anchor (draw.io).
    if (drivesX) sy = Math.abs(sx);
    else sx = Math.abs(sy);
  }
  sx = floorScale(sx);
  sy = floorScale(sy);
  const cx = drivesX ? ax : input.constrained === true ? input.anchor.xIn : 0;
  const cy = drivesY ? ay : input.constrained === true ? input.anchor.yIn : 0;
  const x0 = cx + (input.box.xIn - cx) * sx;
  const x1 = cx + (input.box.xIn + input.box.widthIn - cx) * sx;
  const y0 = cy + (input.box.yIn - cy) * sy;
  const y1 = cy + (input.box.yIn + input.box.heightIn - cy) * sy;
  return { xIn: Math.min(x0, x1), yIn: Math.min(y0, y1), widthIn: Math.abs(x1 - x0), heightIn: Math.abs(y1 - y0) };
}

function safeRatio(num: number, den: number): number {
  if (Math.abs(den) < 1e-12) return 1;
  const r = num / den;
  return Number.isFinite(r) ? r : 1;
}

function floorScale(scale: number): number {
  return (scale < 0 ? -1 : 1) * Math.max(KIT_MIN_SCALE, Math.abs(scale));
}

/** The bearing from a center to a point, in degrees, y down. */
export function bearingDeg(center: Point, point: Point): number {
  return (Math.atan2(point.yIn - center.yIn, point.xIn - center.xIn) * 180) / Math.PI;
}

/** The turn from the press to here, in -180..180; Shift snaps to Plot's 15 degrees. */
export function turnBy(input: { center: Point; from: number; point: Point; snap?: boolean }): number {
  let raw = bearingDeg(input.center, input.point) - input.from;
  raw = ((((raw + 180) % 360) + 360) % 360) - 180;
  return input.snap === true ? Math.round(raw / 15) * 15 : raw;
}
