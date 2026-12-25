import type { Point } from "./geom.ts";
import type { UnderlayPlacement } from "./underlay.ts";

/**
 * Edge snap for Trace (trace.ts): while he draws a side of the building along
 * its axis, the corner he is reaching for lands on the photo's nearest edge
 * across that side, within the snap aperture. It reads a Sobel gradient of
 * the photo, the first step of the Canny edge finder every CAD raster tracer
 * uses. Nothing here needs a browser; the desk feeds it the pixels.
 */
export type EdgeField = {
  readonly width: number;
  readonly height: number;
  /** Horizontal and vertical brightness change per pixel (Sobel), 0 at the border. */
  readonly gx: Float32Array;
  readonly gy: Float32Array;
};

/** The weakest directional change, in Sobel units on 0 to 255 gray, that counts as an edge. */
export const EDGE_MIN = 60;

export function buildEdgeField(rgba: ArrayLike<number>, width: number, height: number): EdgeField {
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    gray[i] = 0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!;
  }
  const gx = new Float32Array(width * height);
  const gy = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const at = (dx: number, dy: number): number => gray[(y + dy) * width + x + dx]!;
      const i = y * width + x;
      gx[i] = at(1, -1) + 2 * at(1, 0) + at(1, 1) - at(-1, -1) - 2 * at(-1, 0) - at(-1, 1);
      gy[i] = at(-1, 1) + 2 * at(0, 1) + at(1, 1) - at(-1, -1) - 2 * at(0, -1) - at(1, -1);
    }
  }
  return { width, height, gx, gy };
}

/** Viewport inches to field pixels, through where the photo sits. */
export function toField(field: EdgeField, place: UnderlayPlacement, point: Point): { x: number; y: number } {
  return {
    x: ((point.xIn - place.xIn) / place.widthIn) * field.width,
    y: ((point.yIn - place.yIn) / place.heightIn) * field.height,
  };
}

export function fromField(field: EdgeField, place: UnderlayPlacement, at: { x: number; y: number }): Point {
  return {
    xIn: place.xIn + (at.x / field.width) * place.widthIn,
    yIn: place.yIn + (at.y / field.height) * place.heightIn,
  };
}

/**
 * Slides `point` along the direction `angleRad` (page, y down) to the strongest
 * edge across that direction within `apertureIn`, or null when the photo shows
 * none there. The result stays on the line through `point`, so a squared side
 * stays square.
 */
export function snapAlongAxis(input: { field: EdgeField; place: UnderlayPlacement; point: Point; angleRad: number; apertureIn: number }): Point | null {
  const { field, place } = input;
  const dx = Math.cos(input.angleRad);
  const dy = Math.sin(input.angleRad);
  const pxPerIn = field.width / place.widthIn;
  const reach = Math.max(1, Math.round(input.apertureIn * pxPerIn));
  const middle = toField(field, place, input.point);
  const strength = (t: number): number => {
    const x = Math.round(middle.x + dx * t);
    const y = Math.round(middle.y + dy * t);
    if (x < 1 || y < 1 || x >= field.width - 1 || y >= field.height - 1) {
      return 0;
    }
    const i = y * field.width + x;
    return Math.abs(field.gx[i]! * dx + field.gy[i]! * dy);
  };
  // The nearest edge to the pointer, not the strongest: a roof's own edge is
  // often fainter than the edge of its shadow on the grass just past it.
  let bestT: number | null = null;
  for (let t = -reach; t <= reach; t += 1) {
    const here = strength(t);
    if (here < EDGE_MIN || here < strength(t - 1) || here < strength(t + 1)) {
      continue;
    }
    if (bestT === null || Math.abs(t) < Math.abs(bestT)) {
      bestT = t;
    }
  }
  if (bestT === null) {
    return null;
  }

  return fromField(field, place, { x: middle.x + dx * bestT, y: middle.y + dy * bestT });
}
