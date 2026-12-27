import type { Device } from "./device.ts";
import { ENLARGED_CAPTION_IN, enlargedBounds } from "./enlarged-plans.ts";
import { placedDeviceBox } from "./frame-hold.ts";
import { chooseClearSpot, clearSpotOnly, emptyOccupancy, markBusy, markHard, type Box, type Occupancy } from "./notes-spot.ts";
import { barScaleRoom, planFurniture } from "./plan-furniture.ts";
import { viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";

/**
 * Where a new added view goes (2026-10-04, made by Claude, Isaiah may
 * overrule): in clear paper inside the frame, the way a drafter puts an
 * enlarged plan, nearest the title block among clear spots. It keeps off the
 * plan notes, the other views, a placed table, the north arrow and key plan,
 * the Devices, and as much of the plan as it can. It used to land at the top
 * right over the plan notes.
 *
 * This is the model's half, for `plot viewport add` and any caller with no
 * screen: the plan's page counts as half drawn on, since the model cannot see
 * its ink. The desk reads the page's ink (sheet/view-spot-ui.ts) and passes
 * the spot it finds.
 */

/** How drawn-on the architect's page counts when its ink cannot be read. */
const PAGE_BUSY = 0.5;

/** Paper boxes on the Sheet a new view must not cover, with how much each counts. */
export function viewObstacles(document: PlotLike & { readonly devices: readonly Device[] }, sheet: Sheet): { box: Box; amount: number; hard?: true }[] {
  const view = viewportBoxInches(sheet);
  const out: { box: Box; amount: number; hard?: true }[] = [];
  const underlay = sheet.viewport.underlay;
  if (underlay) {
    const p = underlay.placement;
    out.push({ box: { xIn: view.x + p.xIn, yIn: view.y + p.yIn, widthIn: p.widthIn, heightIn: p.heightIn }, amount: PAGE_BUSY });
  }
  // Plot's own boxes are hard: a new one may cover plan lines on a full Sheet, never these.
  if (sheet.notes) out.push({ box: sheet.notes, amount: 1, hard: true });
  if (sheet.sheetTable) out.push({ box: sheet.sheetTable, amount: 1, hard: true });
  for (const plan of sheet.enlargedPlans ?? []) out.push({ box: { ...plan, heightIn: plan.heightIn + ENLARGED_CAPTION_IN }, amount: 1, hard: true });
  for (const one of sheet.views) out.push({ box: one, amount: 1, hard: true });
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    const box = placedDeviceBox(device);
    if (box) out.push({ box: { ...box, xIn: view.x + box.xIn, yIn: view.y + box.yIn }, amount: 1 });
  }
  const furniture = planFurniture(document, sheet);
  if (furniture) {
    const b = furniture.column.box;
    out.push({ box: { xIn: view.x + b.x, yIn: view.y + b.y, widthIn: b.w, heightIn: b.h }, amount: 1, hard: true });
  }
  const bar = barScaleRoom(sheet);
  if (bar) out.push({ box: { ...bar, xIn: view.x + bar.xIn, yIn: view.y + bar.yIn }, amount: 1, hard: true });
  return out;
}

/** The grid a new view is placed on: the area its frame and caption may use. */
export function viewSpotGrid(sheet: Sheet): Occupancy {
  const b = enlargedBounds(sheet);
  return emptyOccupancy({ xIn: b.x, yIn: b.y, widthIn: b.w, heightIn: b.h + ENLARGED_CAPTION_IN });
}

/** The top left of a new view's frame, paper inches, for a frame of this size. */
export function chooseViewSpot(grid: Occupancy, size: { widthIn: number; heightIn: number }): { xIn: number; yIn: number } {
  const spot = chooseClearSpot(grid, { widthIn: size.widthIn, heightIn: size.heightIn + ENLARGED_CAPTION_IN });
  return { xIn: spot.xIn, yIn: spot.yIn };
}

/** Like `chooseViewSpot`, but null when the view and its title fit nowhere on clear paper. */
export function clearViewSpot(grid: Occupancy, size: { widthIn: number; heightIn: number }): { xIn: number; yIn: number } | null {
  const spot = clearSpotOnly(grid, { widthIn: size.widthIn, heightIn: size.heightIn + ENLARGED_CAPTION_IN });
  return spot ? { xIn: spot.xIn, yIn: spot.yIn } : null;
}

/** The model's spot for a new view of this size on the Sheet. */
export function modelViewSpot(document: PlotLike & { readonly devices: readonly Device[] }, sheet: Sheet, size: { widthIn: number; heightIn: number }): { xIn: number; yIn: number } {
  const grid = viewSpotGrid(sheet);
  for (const { box, amount, hard } of viewObstacles(document, sheet)) {
    if (hard) markHard(grid, box);
    else markBusy(grid, box, amount);
  }
  return chooseViewSpot(grid, size);
}
