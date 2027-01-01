import type { Device } from "./device.ts";
import { deviceBox, shapeBox, translateShape, type Box } from "./shapes.ts";
import { formatScaleExact, scaleOfLabel } from "./scale.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Old jobs on the 11x17 layout (2026-10-04, made by Claude, Isaiah may
 * overrule). The 11x17 sizes moved the frame in: 0.8 in at the left and 0.27 in
 * at the top and bottom (sheet inches), so a plan drawn to the old frame's
 * edge lost a sliver, and a typed Drawing Scale, stated for Arch D before, read
 * as 11x17 and drew the walls 24/11 larger. A job saved before opens with:
 *
 * - Its plan whole inside the frame. A Sheet whose drawing (the plan's page
 *   where it showed, Devices, Shapes, Markers, routes) fits the new frame
 *   slides the least it must, often not at all, everything together, so no
 *   Device leaves its room and the scale is unchanged. A Sheet whose drawing
 *   is bigger than the new frame keeps the frame it had (`oldFrame`), so
 *   nothing is cut and nothing is shrunk.
 * - Its typed Drawing Scale meaning what it did: the words become the same
 *   scale said for 11x17 (1/8" = 1'-0" on Arch D reads 1" = 17'-5 1/2" on
 *   11x17), so the walls draw the size they did and the title block says the
 *   true scale on either paper. A scale calibrated on an Underlay was stored as
 *   a number and needs nothing.
 *
 * Nothing else moves: the notes, tables and added views keep their spots on
 * the paper (an added view's plan point slides with the plan).
 */

/** The frame before the 11x17 sizes: 0.28 in margins and a 3 in title strip (sheet inches). */
export function oldFrameBox(sheet: Pick<Sheet, "template">): { x: number; y: number; w: number; h: number } {
  const paper = sheet.template.paper;
  return { x: 0.28, y: 0.28, w: paper.widthIn - 3 - 0.4, h: paper.heightIn - 0.28 * 2 };
}

/** Air kept between the drawing and the frame's edge when it slides in. */
const AIR_IN = 0.05;

type Bounds = { x0: number; y0: number; x1: number; y1: number };

function grow(into: Bounds | null, box: Box): Bounds {
  const b = { x0: box.xIn, y0: box.yIn, x1: box.xIn + box.widthIn, y1: box.yIn + box.heightIn };
  return into ? { x0: Math.min(into.x0, b.x0), y0: Math.min(into.y0, b.y0), x1: Math.max(into.x1, b.x1), y1: Math.max(into.y1, b.y1) } : b;
}

/** What the old frame showed of the Sheet's drawing, in Viewport inches, or null when it holds nothing. */
export function drawingBounds(sheet: Sheet, devices: readonly Device[], frame: { w: number; h: number }): Bounds | null {
  let b: Bounds | null = null;
  const underlay = sheet.viewport.underlay;
  if (underlay) b = grow(b, underlay.placement);
  for (const device of devices) {
    if (device.placement.kind === "placed" && device.placement.sheetId === sheet.id) b = grow(b, deviceBox(device.placement));
  }
  for (const shape of sheet.shapes) b = grow(b, shapeBox(shape));
  for (const marker of sheet.markers) b = grow(b, { xIn: marker.xIn - 0.1, yIn: marker.yIn - 0.1, widthIn: 0.2, heightIn: 0.2 });
  for (const pathway of sheet.pathways ?? []) for (const p of pathway.points) b = grow(b, { xIn: p.xIn, yIn: p.yIn, widthIn: 0, heightIn: 0 });
  if (!b) return null;
  // What lay past the old frame never showed: only what it showed must stay whole.
  const clipped = { x0: Math.max(0, b.x0), y0: Math.max(0, b.y0), x1: Math.min(frame.w, b.x1), y1: Math.min(frame.h, b.y1) };
  return clipped.x1 > clipped.x0 && clipped.y1 > clipped.y0 ? clipped : null;
}

/** The least slide on one axis that puts [lo, hi] inside [0, size], or null when it cannot fit. */
function slide(lo: number, hi: number, size: number): number | null {
  const min = AIR_IN - lo;
  const max = size - AIR_IN - hi;
  if (min > max + 1e-9) return null;
  return Math.min(Math.max(0, min), max);
}

/** The slide that puts an old Sheet's drawing inside the new frame, or "keep" when it cannot fit. */
export function fitIntoFrame(sheet: Sheet, devices: readonly Device[], frame: { w: number; h: number }): { dxIn: number; dyIn: number } | "keep" {
  const bounds = drawingBounds(sheet, devices, oldFrameBox(sheet));
  if (!bounds) return { dxIn: 0, dyIn: 0 };
  const dxIn = slide(bounds.x0, bounds.x1, frame.w);
  const dyIn = slide(bounds.y0, bounds.y1, frame.h);
  return dxIn === null || dyIn === null ? "keep" : { dxIn, dyIn };
}

/** Every Viewport-inch thing on the Sheet, and its Devices, slid together. */
export function slideSheet(sheet: Sheet, devices: readonly Device[], dxIn: number, dyIn: number): { sheet: Sheet; devices: Device[] } {
  const moved = devices.map((device) => {
    const p = device.placement;
    return p.kind === "placed" && p.sheetId === sheet.id ? { ...device, placement: { ...p, xIn: p.xIn + dxIn, yIn: p.yIn + dyIn } } : device;
  });
  const underlay = sheet.viewport.underlay;
  return {
    devices: moved,
    sheet: {
      ...sheet,
      viewport: underlay ? { ...sheet.viewport, underlay: { ...underlay, placement: { ...underlay.placement, xIn: underlay.placement.xIn + dxIn, yIn: underlay.placement.yIn + dyIn } } } : sheet.viewport,
      shapes: sheet.shapes.map((shape) => translateShape(shape, dxIn, dyIn)),
      markers: sheet.markers.map((marker) => ({ ...marker, xIn: marker.xIn + dxIn, yIn: marker.yIn + dyIn })),
      ...(sheet.pathways ? { pathways: sheet.pathways.map((pathway) => ({ ...pathway, points: pathway.points.map((p) => ({ ...p, xIn: p.xIn + dxIn, yIn: p.yIn + dyIn })) })) } : {}),
      ...(sheet.enlargedPlans ? { enlargedPlans: sheet.enlargedPlans.map((plan) => ({ ...plan, centerXIn: plan.centerXIn + dxIn, centerYIn: plan.centerYIn + dyIn })) } : {}),
    },
  };
}

/** A typed scale saved before 11x17, said for 11x17 with the same meaning; unchanged when it is no scale. */
export function scaleWordsFor11x17(label: string | null): string | null {
  const text = label?.trim();
  if (!text) return label;
  const read = scaleOfLabel(text);
  // scaleOfLabel reads words as printed on 11x17; before, the same words meant the canvas (Arch D).
  return read === null ? label : formatScaleExact(read * (11 / 24));
}
