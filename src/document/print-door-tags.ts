import type { Point } from "./geom.ts";
import { DOOR_TAG_PT, type DoorTag } from "./openings.ts";
import type { PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { arcSegments } from "./print-shape-geometry.ts";
import { regularWidthIn } from "./print-text.ts";

/**
 * A door number's tag on the issued PDF, from the same `doorTag` the screen
 * draws (wall-svg.ts): a white pill with a thin outline and the number
 * centered in it, upright, both in the architecture's gray (print-arch-ink.ts). Sizes are paper inches, so the tag is
 * the same size on every Sheet whatever its scale.
 */

/** Paper inches: the pill's outline, a hairline under the wall's weight. */
export const DOOR_TAG_EDGE_IN = 0.008;

/** The pill's outline: two straight sides joined by half circles, as one closed path. */
export function doorTagPath(tag: DoorTag): { start: Point; segments: PathSegmentIn[] } {
  const r = tag.heightIn / 2;
  const half = Math.max(0, tag.widthIn / 2 - r);
  const { xIn: x, yIn: y } = tag.at;
  const right = arcSegments(x + half, y, r, -Math.PI / 2, Math.PI);
  const left = arcSegments(x - half, y, r, Math.PI / 2, Math.PI);
  return {
    start: { xIn: x - half, yIn: y - r },
    segments: [{ kind: "L", to: { xIn: x + half, yIn: y - r } }, ...right.segments, { kind: "L", to: { xIn: x - half, yIn: y + r } }, ...left.segments],
  };
}

/** Where the number's baseline sits so its capitals center in the pill. */
export function doorTagBaselineIn(tag: DoorTag): number {
  return tag.at.yIn + (DOOR_TAG_PT / 72) * 0.36;
}

/** The tag's two inks: the number's and the pill outline's. */
export type DoorTagInk = { readonly text: string; readonly edge: string };

export function drawDoorTag(page: PdfPageBuilder, tag: DoorTag, ink: DoorTagInk, o: { readonly dx: number; readonly dy: number }): void {
  const moved = { ...tag, at: { xIn: tag.at.xIn + o.dx, yIn: tag.at.yIn + o.dy } };
  const path = doorTagPath(moved);
  page.save().dashIn([]).fillRgb("#ffffff").strokeRgb(ink.edge).lineWidthIn(DOOR_TAG_EDGE_IN);
  page.pathIn(path.start, path.segments, "b");
  const width = regularWidthIn(tag.text, DOOR_TAG_PT);
  page.textIn({ xIn: moved.at.xIn - width / 2, yIn: doorTagBaselineIn(moved), text: tag.text, sizePt: DOOR_TAG_PT, font: "F1", color: ink.text });
  page.restore();
}
