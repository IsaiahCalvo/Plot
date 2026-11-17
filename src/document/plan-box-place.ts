import { isDeviceHidden } from "./layers.ts";
import type { FrontHost } from "./front-data.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { notesFrameAsPrinted } from "./notes-fit.ts";
import { noteText, type NoteRefHost } from "./note-refs.ts";

/**
 * Where a box printed on the plan goes (KAL-685: the camera count box and the Removed box, after the plan legend's
 * own rule in plan-legend.ts): down one edge of the plan from the top, then along the top, to the first spot that
 * covers no Device and none of the boxes it must keep off (the notes, the legend, the other box). With no free
 * spot it takes the one that covers the fewest. Main view inches.
 */

export type BoxIn = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

const EDGE_IN = 0.3;
const STEP_IN = 0.5;
const KEEP_IN = 0.1;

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
  // The notes as they print: a live note ("{sheet:riser}", the retrofit's own words for note 1) can print longer than
  // it was typed, and the frame grows to hold it. Bellmawr B02 and B04 (blind test 02, round 3): the Removed box sat
  // on note 3 because it kept off the typed frame only.
  const printed = sheet.notes ? notesFrameAsPrinted(sheet, (words) => noteText(host as unknown as NoteRefHost, words, sheet)) : null;
  const notes = printed ? [{ x: printed.xIn - view.x, y: printed.yIn - view.y, w: printed.widthIn, h: printed.heightIn }] : [];
  const keepOff = [...avoid, ...notes];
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
