import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import { chooseNotesCorner, markBusy } from "../document/notes-spot.ts";
import type { PlotLike, Sheet } from "../document/sheet.ts";
import type { Device } from "../document/device.ts";
import { viewObstacles } from "../document/view-spot.ts";
import { DRAWN_ON_SHEET, measureDrawn, notesGrid, NOTES_ROOM_IN } from "./notes-spot.ts";
import { underlayPaintKey } from "./underlay-paint-key.ts";

/**
 * Notes he has not moved stay in blank paper (Isaiah, 2026-10-07). When what
 * is drawn on the Sheet changes (a floor plan placed or swapped, a view or a
 * schedule added or moved), the desk measures the paper again and, if another
 * corner now has more blank paper, the notes go there. Once he moves or
 * resizes them (`placed`), Plot leaves them where he put them.
 *
 * `settleNotesSpot` answers where the notes go now, `undefined` for "stay",
 * or "wait" while the floor plan is still drawing. main.ts applies the move as
 * part of the step that changed the paper (no undo step of its own).
 */

/** What the notes' spot depends on, per Sheet, as last measured this session. */
const measured = new Map<string, string>();

export function notesSettleKey(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  return JSON.stringify([
    underlay && !isLayerHidden(sheet.layerStates, underlay.layerId) ? underlayPaintKey(underlay) : null,
    sheet.views.map((view) => [view.xIn, view.yIn, view.widthIn, view.heightIn]),
    sheet.sheetTable ? [sheet.sheetTable.xIn, sheet.sheetTable.yIn, sheet.sheetTable.widthIn, sheet.sheetTable.heightIn] : null,
    (sheet.enlargedPlans ?? []).map((plan) => [plan.xIn, plan.yIn, plan.widthIn, plan.heightIn]),
  ]);
}

/** Has the desk finished drawing this Sheet's floor plan? */
function planPainted(): boolean {
  const graphic = window.document.querySelector<HTMLElement>("[data-desk='sheet'] [data-underlay]");
  if (!graphic) return true;
  if (graphic instanceof HTMLImageElement) return graphic.complete;
  return graphic.dataset.painted === "1";
}

export function settleNotesSpot(document: PlotLike & { readonly devices: readonly Device[] }, sheet: Sheet): { xIn: number; yIn: number } | "wait" | undefined {
  const frame = sheet.notes;
  if (typeof window === "undefined" || !frame || frame.placed !== false) return undefined;
  if (isLayerHidden(sheet.layerStates, frame.layerId) || isLayerLocked(sheet.layerStates, frame.layerId)) return undefined;
  const key = notesSettleKey(sheet);
  if (measured.get(sheet.id) === key) return undefined;
  if (!planPainted()) return "wait";
  const grid = notesGrid(sheet);
  if (!measureDrawn(sheet, grid, `${DRAWN_ON_SHEET}, [data-enlarged-plan]`)) return "wait";
  // The model's boxes too: the north arrow and key plan, views, the schedule. Not the notes themselves.
  for (const { box, amount } of viewObstacles(document, { ...sheet, notes: null })) if (amount >= 1) markBusy(grid, box, amount);
  measured.set(sheet.id, key);
  const size = { widthIn: frame.widthIn, heightIn: Math.max(frame.heightIn, NOTES_ROOM_IN) };
  const { box, corner } = chooseNotesCorner(grid, size);
  // A bottom corner holds the list's foot, so the notes' own height sits on it.
  const yIn = corner === "br" || corner === "bl" ? box.yIn + box.heightIn - frame.heightIn : box.yIn;
  const next = { xIn: box.xIn, yIn };
  return Math.abs(next.xIn - frame.xIn) < 0.1 && Math.abs(next.yIn - frame.yIn) < 0.1 ? undefined : next;
}

/** Forget what was measured (a job opened or closed), so its Sheets are looked at afresh. */
export function forgetNotesSettle(): void {
  measured.clear();
}
