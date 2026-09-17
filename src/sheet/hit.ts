import { screenPxToInches, screenPxToUserUnits } from "../document/drawing-geometry.ts";
import { distanceToShape, type Shape } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";

/**
 * The screen-constant fat stroke. Spec 5.1: every Shape renders twice, an
 * invisible fat hit target underneath and the visible stroke on top. The visible
 * stroke stays in inches and thins honestly as he zooms out; the hit floor keeps
 * a hairline grabbable at 4%.
 */

/** Spec 5.1 -- the floor in screen pixels. Survey's is 12; Plot keeps more. */
export const HIT_FLOOR_PX = 14;

/** The margin added to the Shape's own stroke, in screen pixels. */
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
 * How close, in inches, a pointer has to be to this Shape at this zoom: half the
 * fat stroke, because a stroke straddles its centreline.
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

/**
 * How close a pointer has to be to grab a handle. Handles are drawn in screen
 * pixels, so their grab radius is decided there too. Spec 5.2.
 */
export function handleToleranceIn(zoom: number, handleScreenPx: number): number {
  return screenPxToInches(zoom, Math.max(handleScreenPx, 10) / 2 + 2);
}

/** The eraser ring's radius in user units, so the ring matches the bite. */
export function eraseRingUnits(radiusIn: number): number {
  return radiusIn * PX_PER_IN;
}
