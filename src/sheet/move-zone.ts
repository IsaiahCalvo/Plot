import type { Box } from "../document/shapes.ts";

/** Survey's move zone (moveModifier.js): 4 px of pad round the pick, and never under 24 px a side. */
const PAD_PX = 4;
const LEAST_PX = 24;

/** The box a press inside of moves the pick, in inches. `zoom` is screen px an inch over 96. */
export function moveZone(box: Box, zoom: number): Box {
  const inch = 96 * Math.max(zoom, 0.01);
  const widthIn = Math.max(box.widthIn + (PAD_PX * 2) / inch, LEAST_PX / inch);
  const heightIn = Math.max(box.heightIn + (PAD_PX * 2) / inch, LEAST_PX / inch);
  return { xIn: box.xIn + (box.widthIn - widthIn) / 2, yIn: box.yIn + (box.heightIn - heightIn) / 2, widthIn, heightIn };
}

export function inMoveZone(box: Box, point: { xIn: number; yIn: number }, zoom: number): boolean {
  const zone = moveZone(box, zoom);
  return point.xIn >= zone.xIn && point.xIn <= zone.xIn + zone.widthIn && point.yIn >= zone.yIn && point.yIn <= zone.yIn + zone.heightIn;
}
