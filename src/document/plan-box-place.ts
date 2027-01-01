import { isDeviceHidden, isLayerHidden, LAYER_VIEWS } from "./layers.ts";
import { ENLARGED_CAPTION_IN } from "./enlarged-plans.ts";
import type { FrontHost } from "./front-data.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { notesFrameAsPrinted } from "./notes-fit.ts";
import { noteText, type NoteRefHost } from "./note-refs.ts";

/**
 * Where a box printed on the plan goes (KAL-685: the camera count box and the Removed box, after the plan legend's
 * own rule in plan-legend.ts): down one edge of the plan from the top, then along the top, to the first spot that
 * covers no Device and none of the boxes it must keep off (the notes, enlarged views, the legend, the other box).
 * With no free spot it takes the one that covers the fewest. Main view inches.
 */

export type BoxIn = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

const EDGE_IN = 0.3;
const STEP_IN = 0.5;
const KEEP_IN = 0.1;

/**
 * Fixed frames on the Sheet (the Notes box as printed, plus visible enlarged views and their captions),
 * converted from paper inches into the main Viewport's inches so plan boxes and the plan legend stay clear of them.
 */
export function planBoxObstacles(host: FrontHost, sheet: Sheet, view: { readonly x: number; readonly y: number } = viewportBoxInches(sheet)): BoxIn[] {
  const printed = sheet.notes ? notesFrameAsPrinted(sheet, (words) => noteText(host as unknown as NoteRefHost, words, sheet)) : null;
  const notes: BoxIn[] = printed
    ? [{ x: printed.xIn - view.x, y: printed.yIn - view.y, w: printed.widthIn, h: printed.heightIn }]
    : [];
  const views: BoxIn[] = isLayerHidden(sheet.layerStates, LAYER_VIEWS)
    ? []
    : [
        ...(sheet.enlargedPlans ?? []).map((plan) => ({
          x: plan.xIn - view.x - KEEP_IN,
          y: plan.yIn - view.y - KEEP_IN,
          w: plan.widthIn + 2 * KEEP_IN,
          h: plan.heightIn + ENLARGED_CAPTION_IN + 2 * KEEP_IN,
        })),
        ...sheet.views.map((one) => ({
          x: one.xIn - view.x - KEEP_IN,
          y: one.yIn - view.y - KEEP_IN,
          w: one.widthIn + 2 * KEEP_IN,
          h: one.heightIn + 2 * KEEP_IN,
        })),
      ];
  return [...notes, ...views];
}

export function placePlanBox(host: FrontHost, sheet: Sheet, w: number, h: number, side: "left" | "right", avoid: readonly BoxIn[]): BoxIn {
  const view = viewportBoxInches(sheet);
  const x0 = side === "left" ? EDGE_IN : Math.max(EDGE_IN, view.w - EDGE_IN - w);
  const bottom = Math.max(EDGE_IN, view.h - EDGE_IN - h);
  const spots: { x: number; y: number }[] = [];
  for (let y = EDGE_IN; y <= bottom + 1e-9; y += STEP_IN) spots.push({ x: x0, y });
  const inward = side === "left" ? STEP_IN : -STEP_IN;
  for (let x = x0 + inward; x >= EDGE_IN - 1e-9 && x + w <= view.w - EDGE_IN + 1e-9; x += inward) spots.push({ x, y: EDGE_IN });
  const boxes = host.devices.flatMap((device) => {
    const p = device.placement;
    return p.kind === "placed" && p.sheetId === sheet.id && !isDeviceHidden(sheet.layerStates, device) ? [{ x: p.xIn - p.widthIn / 2 - KEEP_IN, y: p.yIn - p.heightIn / 2 - KEEP_IN, w: p.widthIn + 2 * KEEP_IN, h: p.heightIn + 2 * KEEP_IN }] : [];
  });
  // The notes as they print (Bellmawr B02/B04) and any visible enlarged views (#583) stay clear.
  const keepOff = [...avoid, ...planBoxObstacles(host, sheet, view)];
  let best = spots[0] ?? { x: x0, y: EDGE_IN };
  let fewest = Infinity;
  for (const spot of spots) {
    const meets = (b: BoxIn): boolean => b.x < spot.x + w && b.x + b.w > spot.x && b.y < spot.y + h && b.y + b.h > spot.y;
    if (keepOff.some(meets)) continue;
    const hits = boxes.filter(meets).length;
    if (hits === 0) return { x: spot.x, y: spot.y, w, h };
    if (hits < fewest) { fewest = hits; best = spot; }
  }
  return { x: best.x, y: best.y, w, h };
}
