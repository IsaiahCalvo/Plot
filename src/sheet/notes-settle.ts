import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import { fittedNotesHeightIn } from "../document/notes-fit.ts";
import { boxIsClear, chooseNotesCorner, markBusy, markHard, reshapeNotesInGrid, type Occupancy } from "../document/notes-spot.ts";
import { viewportBoxInches, type PlotLike, type Sheet } from "../document/sheet.ts";
import type { Device } from "../document/device.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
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
/** The floor plan each Sheet's notes were last measured against. */
const measuredPlan = new Map<string, string>();

function planKey(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  return JSON.stringify(underlay && !isLayerHidden(sheet.layerStates, underlay.layerId) ? underlayPaintKey(underlay) : null);
}

export function notesSettleKey(sheet: Sheet): string {
  const underlay = sheet.viewport.underlay;
  const shown = underlay && !isLayerHidden(sheet.layerStates, underlay.layerId) ? underlay : null;
  const display = shown ? underlayDisplayOf(shown) : null;
  return JSON.stringify([
    shown ? underlayPaintKey(shown) : null,
    shown?.clip ?? null,
    display ? [display.tone, display.levels ?? 0, display.opacity] : null,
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

export type SettledNotesSpot = { readonly xIn: number; readonly yIn: number; readonly widthIn?: number; readonly heightIn?: number };

export function settleNotesSpot(document: PlotLike & { readonly devices: readonly Device[] }, sheet: Sheet): SettledNotesSpot | "wait" | undefined {
  const frame = sheet.notes;
  if (typeof window === "undefined" || !frame || frame.placed !== false) return undefined;
  if (isLayerHidden(sheet.layerStates, frame.layerId) || isLayerLocked(sheet.layerStates, frame.layerId)) return undefined;
  const key = notesSettleKey(sheet);
  if (measured.get(sheet.id) === key) return undefined;
  if (!planPainted()) return "wait";
  const grid = obstacleGrid(document, sheet);
  if (!grid) return "wait";
  measured.set(sheet.id, key);
  measuredPlan.set(sheet.id, planKey(sheet));
  return notesSpotOn(grid, sheet, frame);
}

/** Has the desk already measured these notes, with the page as it is now? */
export function notesMeasured(sheet: Sheet): boolean {
  return measured.get(sheet.id) === notesSettleKey(sheet);
}

/** Where an untouched list goes on paper marked in `grid`; undefined to leave it where it is. */
export function notesSpotOn(grid: Occupancy, sheet: Sheet, frame: NonNullable<Sheet["notes"]>): SettledNotesSpot | undefined {
  const area = viewportBoxInches(sheet);
  const triedHeightIn = Math.max(frame.heightIn, NOTES_ROOM_IN);
  const pick = chooseNotesCorner(grid, { widthIn: frame.widthIn, heightIn: triedHeightIn });
  // Already on clear paper (the Issue set it there, or the desk did last time): it stays, so a look changes nothing.
  if (boxIsClear(grid, { xIn: frame.xIn, yIn: frame.yIn, widthIn: frame.widthIn, heightIn: frame.heightIn })) return undefined;
  if (pick.crowded) {
    // No corner at its width: try a wider/shorter strip or narrower/taller column on clear paper, as print does
    // (notes-settle-cli.ts). If truly no clear paper exists (an aerial edge to edge, Avon 8), stay put.
    const reshaped = reshapeNotesInGrid(
      grid,
      area,
      frame,
      (widthIn) => fittedNotesHeightIn({ ...frame, widthIn, manualHeight: false }),
      triedHeightIn,
    );
    if (!reshaped) return undefined;
    if (
      Math.abs(reshaped.xIn - frame.xIn) < 0.1
      && Math.abs(reshaped.yIn - frame.yIn) < 0.1
      && Math.abs(reshaped.widthIn - frame.widthIn) < 0.1
      && Math.abs(reshaped.heightIn - frame.heightIn) < 0.1
    ) {
      return undefined;
    }
    return Math.abs(reshaped.widthIn - frame.widthIn) < 0.05 && Math.abs(reshaped.heightIn - frame.heightIn) < 0.05
      ? { xIn: reshaped.xIn, yIn: reshaped.yIn }
      : { xIn: reshaped.xIn, yIn: reshaped.yIn, widthIn: reshaped.widthIn, heightIn: reshaped.heightIn };
  }
  const { box } = pick;
  // Low on the sheet the list keeps its foot, high up its head, as notes-fit.ts grows it.
  const low = area.y + area.h - (box.yIn + box.heightIn) < box.yIn - area.y;
  const yIn = low ? box.yIn + box.heightIn - frame.heightIn : box.yIn;
  const next = { xIn: box.xIn, yIn };
  return Math.abs(next.xIn - frame.xIn) < 0.1 && Math.abs(next.yIn - frame.yIn) < 0.1 ? undefined : next;
}

/**
 * The corner for a list this size on the Sheet the desk shows, or null when
 * the desk is not showing it. A new list (main.ts addNotes) and a settling
 * one both ask here, so a list Plot just placed is never moved again.
 */
export function pickNotesCorner(document: PlotLike & { readonly devices: readonly Device[] }, sheet: Sheet, frame: { widthIn: number; heightIn: number }): ReturnType<typeof chooseNotesCorner> | null {
  const grid = obstacleGrid(document, sheet);
  return grid ? chooseNotesCorner(grid, { widthIn: frame.widthIn, heightIn: Math.max(frame.heightIn, NOTES_ROOM_IN) }) : null;
}

/** What the desk shows drawn on the Sheet, plus the model's boxes; null when the desk is not showing it. */
function obstacleGrid(document: PlotLike & { readonly devices: readonly Device[] }, sheet: Sheet): Occupancy | null {
  const grid = notesGrid(sheet);
  if (!measureDrawn(sheet, grid, `${DRAWN_ON_SHEET}, [data-enlarged-plan]`)) return null;
  // The model's boxes too: the north arrow and key plan, views, the schedule. Not the notes themselves.
  for (const { box, amount, hard } of viewObstacles(document, { ...sheet, notes: null })) if (hard) markHard(grid, box); else if (amount >= 1) markBusy(grid, box, amount);
  return grid;
}

/** Sheets whose first settle gave up (the plan never finished drawing): their notes show where they are. */
const gaveUp = new Set<string>();

/**
 * True while notes Plot placed wait for their first look this session (flash
 * hunt, 2026-10-21). They used to draw at their old spot and jump to the blank
 * corner half a second after the Sheet opened; now the desk keeps them out of
 * sight until the corner is known, and they show once, in their place. The
 * same once a floor plan is placed or swapped: the notes sat in the old corner
 * while the plan drew, then jumped when he left the Viewport (full job walk,
 * 2026-10-21). They now show with the plan, in the corner it leaves blank.
 */
export function notesAwaitSettle(sheet: Sheet): boolean {
  const frame = sheet.notes;
  if (!frame || frame.placed !== false || gaveUp.has(sheet.id)) return false;
  if (measured.has(sheet.id) && measuredPlan.get(sheet.id) === planKey(sheet)) return false;
  return !isLayerHidden(sheet.layerStates, frame.layerId) && !isLayerLocked(sheet.layerStates, frame.layerId);
}

/** The first settle stopped trying: show the notes where they stand. */
export function giveUpNotesSettle(sheetId: string): void {
  gaveUp.add(sheetId);
}

/** Forget what was measured (a job opened or closed), so its Sheets are looked at afresh. */
export function forgetNotesSettle(): void {
  measured.clear();
  measuredPlan.clear();
  gaveUp.clear();
}
