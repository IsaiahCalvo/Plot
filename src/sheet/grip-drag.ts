import type { Device } from "../document/device.ts";
import type { Point } from "../document/geom.ts";
import type { Sheet } from "../document/sheet.ts";
import { geomBox, shapeBox, type Box, type Shape } from "../document/shapes.ts";
import { snapPoint } from "../document/snap.ts";
import { isSnapping, onAxis, segmentAxis } from "./draw-ui.ts";
import { heldStepDeg, orthoNow } from "./tracking-ui.ts";

/**
 * Where a grip drag puts the grip. Three things keep it from jumping, the way
 * LibreCAD's and AutoCAD's grips hold still under the cursor:
 *
 * - `grab` is how far the press landed from the grip's true point, carried for
 *   the whole drag, so the first move does not pull the grip onto the cursor;
 * - the Shape being edited is left out of snapping, so a grip never snaps back
 *   onto where it already was, and never onto a point that moves with it;
 * - Ortho (F8, Shift flips it) holds the side square from `anchor`, as drawing does.
 */
export function gripCursor(input: {
  raw: Point;
  grab: Point;
  shapeId: string;
  anchor: Point | null;
  shiftKey: boolean;
  sheet: Sheet;
  devices: readonly Device[];
  /** Screen px per paper px, both cameras. */
  zoom: number;
  /** False for a box resize, where Shift locks the ratio instead. */
  axis?: boolean;
}): Point {
  const cursor = { xIn: input.raw.xIn + input.grab.xIn, yIn: input.raw.yIn + input.grab.yIn };
  const others: Sheet = { ...input.sheet, shapes: input.sheet.shapes.filter((shape) => shape.id !== input.shapeId) };
  const axis = input.axis !== false && orthoNow(input.shiftKey) && input.anchor ? segmentAxis(input.anchor, cursor, true, null, heldStepDeg()) : null;
  // An object snap wins over Ortho (AutoCAD, About Orthogonal Locking).
  const snap = isSnapping()
    ? snapPoint({ cursor, sheet: others, devices: input.devices, zoom: input.zoom, axis: null, from: input.anchor, deviceSnap: "last" })
    : null;
  if (snap) {
    return snap.point;
  }
  return axis ? onAxis(axis, cursor) : cursor;
}

/** How far the grip sits from the press, to carry through the drag. */
export function grabOffset(grip: Point, press: Point): Point {
  return { xIn: grip.xIn - press.xIn, yIn: grip.yIn - press.yIn };
}

/**
 * The box handles sit on the Shape's padded box (half the stroke, so they do
 * not cover the line), but `fitShapeToBox` fits the bare geometry. Resizing the
 * padded box onto the geometry grew the Shape by the pad on the first move, and
 * again on every resize. This takes the pad back off.
 */
export function boxPad(shape: Shape): { x: number; y: number } {
  const padded = shapeBox(shape);
  const bare = geomBox(shape.geom);
  return { x: bare.xIn - padded.xIn, y: bare.yIn - padded.yIn };
}

export function unpadBox(box: Box, pad: { x: number; y: number }): Box {
  const widthIn = Math.max(box.widthIn - pad.x * 2, 1e-3);
  const heightIn = Math.max(box.heightIn - pad.y * 2, 1e-3);
  return { xIn: box.xIn + pad.x, yIn: box.yIn + pad.y, widthIn, heightIn };
}
