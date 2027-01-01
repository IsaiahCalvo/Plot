import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { shownPlacement } from "./underlay-clip.ts";

/**
 * A Notes block he set by hand stays where he put it (`placed`). He put it there beside the plan as it then
 * stood. When the plan is placed again with a new crop or scale, or moved, and the part that shows now runs
 * under the block, his spot no longer means what it did: the block printed over the plan and over a run's
 * "TO MDF" (Clifton, Hoboken, tidy round Nov 12). The block is then Plot's to place again, and it settles
 * into clear paper as an untouched one does (sheet/notes-settle.ts on the desk, agent/notes-settle-cli.ts in print).
 *
 * A block that already stood on the plan's page (in a blank part of it) is his choice and stays his.
 */

/** A graze this small is not "under the block": a frame that meets the plan's edge. */
const GRAZE_IN = 0.05;

/** True when the Notes block lies over the part of the floor plan that shows in the Viewport. */
export function notesOverPlan(sheet: Sheet): boolean {
  const notes = sheet.notes;
  const underlay = sheet.viewport.underlay;
  if (!notes || !underlay) return false;
  const view = viewportBoxInches(sheet);
  const shown = shownPlacement(underlay);
  const x0 = Math.max(view.x, view.x + shown.xIn, notes.xIn);
  const y0 = Math.max(view.y, view.y + shown.yIn, notes.yIn);
  const x1 = Math.min(view.x + view.w, view.x + shown.xIn + shown.widthIn, notes.xIn + notes.widthIn);
  const y1 = Math.min(view.y + view.h, view.y + shown.yIn + shown.heightIn, notes.yIn + notes.heightIn);
  return x1 - x0 > GRAZE_IN && y1 - y0 > GRAZE_IN;
}

/** The Sheet after a change to its plan, with a hand-set Notes block the plan now runs under given back to Plot. Unchanged is the same object. */
export function notesFreedOffPlan(before: Sheet | undefined, after: Sheet): Sheet {
  if (!after.notes || after.notes.placed !== true) return after;
  if (!before?.viewport.underlay || before.viewport.underlay === after.viewport.underlay) return after;
  if (!notesOverPlan(after) || notesOverPlan({ ...before, notes: after.notes })) return after;
  return { ...after, notes: { ...after.notes, placed: false } };
}
