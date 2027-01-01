import type { Device } from "./device.ts";
import type { Marker } from "./notes.ts";
import { deviceBox, geomBox, translateShape, type Box, type Shape } from "./shapes.ts";
import { CANVAS_REACH_IN, viewportBoxInches, type Sheet } from "./sheet.ts";
import { viewportContentClip, type ViewBox } from "./viewport-frame.ts";

/**
 * The Viewport owns what sits on the plan (owner's comment on the hosted
 * demo): a Device, Shape or Marker is part of the drawing inside the frame,
 * never half under the frame's clip with its tag cut to "WAP-". Every move,
 * paste, duplicate, drop and transform is held so the whole symbol stays
 * inside the clear round box the frame paints (viewport-frame.ts). Anything
 * an old file already has outside is found by `outsideFrame` and pulled back
 * by `pullInsideFrame`.
 *
 * Positions are Viewport inches: (0, 0) is the Viewport's top-left corner.
 */

export type Frame = ViewBox & { readonly r: number };

/**
 * A Marker's paper box around its point, as src/sheet/notes.ts draws it: a
 * 0.55 x 0.42 in button 0.22 in left of and 0.32 in above the point.
 */
export const MARKER_BOX = { w: 0.55, h: 0.42, dx: -0.22, dy: -0.32 } as const;

const EPS = 1e-9;

/** The clear round box inside the frame, in Viewport inches. */
export function frameOf(sheet: Sheet): Frame {
  const view = viewportBoxInches(sheet);
  return viewportContentClip({ x: 0, y: 0, w: view.w, h: view.h });
}

/**
 * How far an edit may carry a thing: the canvas's reach (sheet.ts CANVAS_REACH_IN), not the frame. The inside of a
 * Viewport is an endless canvas and its frame is only a crop (Isaiah, Nov 10 2026); a drag used to stop at the
 * Viewport's own box, an edge nobody could see once the Viewport was zoomed out. `frameOf` stays for the crop and
 * for "Pull inside the Viewport".
 */
export function reachOf(sheet: Sheet): Frame {
  const view = viewportBoxInches(sheet);
  return { x: -CANVAS_REACH_IN, y: -CANVAS_REACH_IN, w: view.w + CANVAS_REACH_IN * 2, h: view.h + CANVAS_REACH_IN * 2, r: 0 };
}

export function markerBox(marker: Pick<Marker, "xIn" | "yIn">): Box {
  return { xIn: marker.xIn + MARKER_BOX.dx, yIn: marker.yIn + MARKER_BOX.dy, widthIn: MARKER_BOX.w, heightIn: MARKER_BOX.h };
}

/** What a Shape paints: its geometry plus half its stroke. */
export function shapePaintBox(shape: Shape): Box {
  const box = geomBox(shape.geom);
  const pad = shape.stroke.weightIn / 2;
  return { xIn: box.xIn - pad, yIn: box.yIn - pad, widthIn: box.widthIn + pad * 2, heightIn: box.heightIn + pad * 2 };
}

export function placedDeviceBox(device: Device): Box | null {
  return device.placement.kind === "placed" ? deviceBox(device.placement) : null;
}

/**
 * How far a box must shift so all of it sits inside the frame, round corners
 * included. A box wider or taller than the frame is centered on that axis.
 * The center's allowed region is the frame shrunk by half the box, with the
 * same corner radius: a corner of the box must sit inside the frame's arc.
 */
export function holdShift(box: Box, frame: Frame): { dxIn: number; dyIn: number } {
  const hw = box.widthIn / 2;
  const hh = box.heightIn / 2;
  const cx = box.xIn + hw;
  const cy = box.yIn + hh;
  const lox = frame.x + hw;
  const hix = frame.x + frame.w - hw;
  const loy = frame.y + hh;
  const hiy = frame.y + frame.h - hh;
  let x = lox > hix ? frame.x + frame.w / 2 : Math.min(Math.max(cx, lox), hix);
  let y = loy > hiy ? frame.y + frame.h / 2 : Math.min(Math.max(cy, loy), hiy);
  const r = Math.max(0, Math.min(frame.r, (hix - lox) / 2, (hiy - loy) / 2));
  if (r > 0) {
    const ax = Math.min(Math.max(x, lox + r), hix - r);
    const ay = Math.min(Math.max(y, loy + r), hiy - r);
    const d = Math.hypot(x - ax, y - ay);
    if (d > r) {
      x = ax + ((x - ax) * r) / d;
      y = ay + ((y - ay) * r) / d;
    }
  }
  const dxIn = x - cx;
  const dyIn = y - cy;
  return { dxIn: Math.abs(dxIn) < EPS ? 0 : dxIn, dyIn: Math.abs(dyIn) < EPS ? 0 : dyIn };
}

export function boxInside(box: Box, frame: Frame): boolean {
  const s = holdShift(box, frame);
  return Math.abs(s.dxIn) < 1e-6 && Math.abs(s.dyIn) < 1e-6;
}

/** True when not one bit of the box is inside the frame's rectangle. */
export function boxOutside(box: Box, frame: Frame): boolean {
  return box.xIn >= frame.x + frame.w || box.yIn >= frame.y + frame.h || box.xIn + box.widthIn <= frame.x || box.yIn + box.heightIn <= frame.y;
}

export function unionBox(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x0 = Math.min(...boxes.map((b) => b.xIn));
  const y0 = Math.min(...boxes.map((b) => b.yIn));
  const x1 = Math.max(...boxes.map((b) => b.xIn + b.widthIn));
  const y1 = Math.max(...boxes.map((b) => b.yIn + b.heightIn));
  return { xIn: x0, yIn: y0, widthIn: x1 - x0, heightIn: y1 - y0 };
}

/**
 * A move of several things at once, held as one: the delta shrinks so the
 * whole pick stops at the frame's edge together and keeps its own layout.
 * `held` says the delta was changed. A pick bigger than the frame is not held
 * here; each piece is held on its own by the document.
 */
export function holdDelta(boxes: readonly Box[], dxIn: number, dyIn: number, frame: Frame): { dxIn: number; dyIn: number; held: boolean } {
  const all = unionBox(boxes);
  if (!all || all.widthIn > frame.w || all.heightIn > frame.h) {
    return { dxIn, dyIn, held: false };
  }
  const moved = { ...all, xIn: all.xIn + dxIn, yIn: all.yIn + dyIn };
  const shift = holdShift(moved, frame);
  const held = shift.dxIn !== 0 || shift.dyIn !== 0;
  return { dxIn: dxIn + shift.dxIn, dyIn: dyIn + shift.dyIn, held };
}

export function shiftDevice(device: Device, dxIn: number, dyIn: number): Device {
  const place = device.placement;
  if (place.kind !== "placed" || (dxIn === 0 && dyIn === 0)) return device;
  return { ...device, placement: { ...place, xIn: place.xIn + dxIn, yIn: place.yIn + dyIn } };
}

export function shiftMarker(marker: Marker, dxIn: number, dyIn: number): Marker {
  return dxIn === 0 && dyIn === 0 ? marker : { ...marker, xIn: marker.xIn + dxIn, yIn: marker.yIn + dyIn };
}

export function shiftShape(shape: Shape, dxIn: number, dyIn: number): Shape {
  return dxIn === 0 && dyIn === 0 ? shape : translateShape(shape, dxIn, dyIn);
}
