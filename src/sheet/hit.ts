import { screenPxToInches, screenPxToUserUnits } from "../document/drawing-geometry.ts";
import { boxContains, isClosedGeom, shapeContainsPoint, type Box, distanceToShape, type Shape } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import type { HandleId } from "./handles.ts";

/**
 * The screen-constant fat stroke. Spec 5.1: every Shape renders twice, an
 * invisible fat hit target underneath and the visible stroke on top. The visible
 * stroke stays in inches and thins honestly as he zooms out; the hit floor keeps
 * a hairline grabbable at 4%.
 */

/** Spec 5.1 -- the floor in screen pixels. Survey's is 12; Plot keeps more. */
export const HIT_FLOOR_PX = 14;

/**
 * The margin added to the Shape's own stroke, in the paper's user units, so a
 * heavy line keeps a proportionate grab as well as the screen floor below.
 * Survey's `strokeWidth + 10` in page units.
 */
export const HIT_MARGIN_PX = 12;

/**
 * The hit target's stroke width in the paper's user units (inch * 96), which is
 * what an SVG stroke-width inside the sheet's viewBox wants. One user unit
 * paints as `zoom` screen pixels, so the floor term is a screen constant.
 */
export function hitStrokeUnits(zoom: number, weightIn: number): number {
  return Math.max(screenPxToUserUnits(zoom, HIT_FLOOR_PX), weightIn * PX_PER_IN + HIT_MARGIN_PX);
}

/**
 * The same width as a style that follows the zoom by itself (`--screen-px`), so a zoom that comes to rest makes no
 * mark again: on a page with 1,500 marks that took 70 ms. `least`: the drawing's own width, in user units.
 */
export function hitStrokeCss(weightIn: number, least = 0): string {
  return `stroke-width:max(${HIT_FLOOR_PX} * var(--screen-px, 1px), ${Math.round(Math.max(least, weightIn * PX_PER_IN + HIT_MARGIN_PX) * 1000) / 1000}px)`;
}

/**
 * How close, in inches, a pointer has to be to this Shape at this zoom: half the
 * fat stroke, because a stroke straddles its centerline.
 */
export function pickToleranceIn(zoom: number, weightIn: number): number {
  return hitStrokeUnits(zoom, weightIn) / (2 * PX_PER_IN);
}

/** Whether the pointer is within this Shape's screen-constant tolerance. */
export function shapeUnderPointer(shape: Shape, point: { xIn: number; yIn: number }, zoom: number): boolean {
  return distanceToShape(point, shape) <= pickToleranceIn(zoom, shape.stroke.weightIn);
}

/** The topmost Shape under the pointer, or null. Later Shapes paint on top. */
export function topShapeUnderPointer(input: {
  shapes: readonly Shape[];
  point: { xIn: number; yIn: number };
  zoom: number;
}): Shape | null {
  for (let index = input.shapes.length - 1; index >= 0; index -= 1) {
    const shape = input.shapes[index];
    if (shape && shapeUnderPointer(shape, input.point, input.zoom)) {
      return shape;
    }
  }
  return null;
}

/** The pick tolerance in screen pixels, which is the number spec 5.1 fixes. */
export function pickToleranceScreenPx(zoom: number, weightIn: number): number {
  return pickToleranceIn(zoom, weightIn) * PX_PER_IN * zoom;
}

/**
 * The interior pick for a hollow closed Shape.
 *
 * Survey gives a closed shape a fill hit target as well as a stroke one, so its
 * middle selects. Plot keeps AutoCAD's stroke pick as the first answer, because
 * that is what the trade expects, and adds the interior as the second: at Fit
 * sheet a rectangle's paint is two pixels wide, and "click the middle and nothing
 * happens" reads as broken rather than as a convention.
 *
 * The rule, and it is the whole rule: **a stroke always beats an interior.** An
 * interior press picks the topmost hollow Shape holding it only when no Shape's
 * stroke is within tolerance of that same press. That is what keeps overlapping
 * work honest -- two rectangles one inside the other still pick the edge he aimed
 * at, not whichever happens to be painted on top.
 */
export function interiorShapeUnderPointer(input: {
  shapes: readonly Shape[];
  point: { xIn: number; yIn: number };
  zoom: number;
}): Shape | null {
  if (topShapeUnderPointer(input) !== null) {
    return null;
  }
  for (let index = input.shapes.length - 1; index >= 0; index -= 1) {
    const shape = input.shapes[index];
    if (shape && isClosedGeom(shape.geom) && shapeContainsPoint(shape, input.point)) {
      return shape;
    }
  }
  return null;
}

/**
 * How close a pointer has to be to grab a handle. Handles are drawn in screen
 * pixels, so their grab radius is decided there too. Spec 5.2.
 */
export function handleToleranceIn(zoom: number, handleScreenPx: number): number {
  return screenPxToInches(zoom, Math.max(handleScreenPx, 10) / 2 + 2);
}

/**
 * What a press means when the DOM reports a handle under the pointer.
 *
 * The rotate handle stands on a stem 36 screen px above the top-center box
 * handle, and its grab circle has a screen-pixel floor so it is reachable at Fit
 * sheet. Both of those make it easier to hit, which is exactly the risk: a press
 * aimed at the top edge of a rectangle used to turn the rectangle instead of
 * moving it. So the body wins every argument. `mtr` takes a press only when that
 * press is on the handle *and* outside the Shape's own bounds; anywhere inside
 * the bounds is a move. Every other handle keeps its press, because a corner and
 * an edge bar straddle the boundary by design.
 */
export function grabForPress(input: {
  handle: HandleId | null;
  box: Box;
  point: { xIn: number; yIn: number };
}): "handle" | "move" {
  if (input.handle === null) {
    return "move";
  }
  if (input.handle === "mtr" && boxContains(input.box, input.point.xIn, input.point.yIn)) {
    return "move";
  }
  return "handle";
}

/** The eraser ring's radius in user units, so the ring matches the bite. */
export function eraseRingUnits(radiusIn: number): number {
  return radiusIn * PX_PER_IN;
}
