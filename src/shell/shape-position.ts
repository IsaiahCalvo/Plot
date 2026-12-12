import type { PlotAction } from "../document/model.ts";
import { frameMiddle, geomBox, keepsTurn, rotateShapeAbout, shapeFrame, shapePinPoint, shapeTurnDeg, type Box, type Shape } from "../document/shapes.ts";
import { parseSignedLength } from "../sheet/canvas-feedback.ts";
import { formatSpan } from "../sheet/wall-units.ts";

/**
 * A drawn Shape's place in the panel (Rayon parity audit, open items of
 * 2026-11-16). X, Y, Width and Height read in one unit: the building's feet
 * and inches on a Page with a Drawing Scale, paper inches on one without.
 * Both count from the Page's top-left corner, as the paper numbers did.
 */

/**
 * The Shape's own box. A turned Shape is read standing upright about its
 * middle, so Width and Height are its own sides, not the box the Page draws
 * round it; this is the box `resizeShape` takes.
 */
export function shapePanelBox(shape: Shape): Box {
  const deg = shapeTurnDeg(shape);
  if (!deg) return geomBox(shape.geom);
  return geomBox(rotateShapeAbout(shape, -deg, frameMiddle(shapeFrame(shape))).geom);
}

/** A position on a scaled Page: `12'-6"`, or `-0'-6"` left of or above the Page's corner. */
export function formatPosition(paperIn: number, scale: number): string {
  const text = formatSpan(Math.abs(paperIn), scale);
  return paperIn < 0 && text !== `0'-0"` ? `-${text}` : text;
}

/** A typed position in paper inches: a bare number is feet, as in every length field on a scaled Page. */
export function readPosition(text: string, scale: number): number | string {
  const paper = parseSignedLength(text, scale);
  return paper === null ? "Type a distance such as 12'-6\"" : paper;
}

/** Shapes whose turn Plot keeps, so a Rotation field can show it and set it. */
export function keepsRotation(shape: Shape): boolean {
  return keepsTurn(shape.geom);
}

/** Degrees clockwise, 0 to 359.99, as a Block's Rotation reads. */
export function rotationOf(shape: Shape): number {
  const deg = ((shapeTurnDeg(shape) % 360) + 360) % 360;
  return Math.round(deg * 100) / 100;
}

/** A typed Rotation: the Shape turns about its pin to stand at that angle. `null` means no change. */
export function rotationEdit(sheetId: string, shape: Shape, typedDeg: number): { action: PlotAction; done: string } | null {
  const want = ((typedDeg % 360) + 360) % 360;
  const deg = want - rotationOf(shape);
  if (Math.abs(deg) < 0.005) return null;
  const shown = Math.round(want * 100) / 100;
  return {
    action: { type: "rotateShape", sheetId, shapeId: shape.id, deg, center: shapePinPoint(shape) },
    done: shown ? `Annotation turned to ${shown}°` : "Annotation upright",
  };
}
