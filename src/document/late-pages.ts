/**
 * A quick edit on the plan (a drop, a move) paints first and lays its Pages out
 * a moment later, at the save (main.ts `settleLatePages`). Until then its undo
 * step holds a job whose Pages are owed, marked in `late` with the job before
 * the edits, and the save writes the laid-out job over that step.
 *
 * Plot also writes over the top step on its own between the edit and the save:
 * the tag bubbles it keeps clear of each other (`keepTagSpotsNow`), the notes'
 * corner (`settleNotesTo`). Each wrote a new job object without the mark, so
 * the save found neither the job on screen nor a marked step, and the step kept
 * no Pages: Undo then Redo of a job's first camera came back without the C01,
 * G01 and O01 its drop had added (KAL-956).
 */

import type { PlotHistory } from "./history.ts";
import type { PlotDocument } from "./model.ts";

export type LatePages = WeakMap<PlotDocument, PlotDocument>;

/** Write `next` over the top step, and keep the step's owed Pages owed. */
export function amendKeepingLate(history: PlotHistory, late: LatePages, next: PlotDocument): void {
  const top = history.current();
  const from = top ? late.get(top) : undefined;
  history.amendCurrent(next);
  if (from && next !== top && !late.has(next)) late.set(next, from);
}

/**
 * The save laid out the Pages of `before` (the job on screen) as `settled`: the
 * undo step takes them too. When Plot wrote over the step since, the step lays
 * its own Pages out from the job before the edits.
 */
export function settleTopStep(
  history: PlotHistory,
  late: LatePages,
  before: PlotDocument,
  settled: PlotDocument,
  settle: (document: PlotDocument, from?: PlotDocument) => PlotDocument,
): void {
  const top = history.current();
  // Pages that came out as they were give the same job object back: it owes nothing now. Left marked, each Undo to
  // it laid its Pages out again before it painted (280 ms on a job of 1,825 Devices).
  late.delete(settled);
  if (top === before) history.amendCurrent(settled);
  else if (top && late.has(top)) history.amendCurrent(settle(top, late.get(top)));
}
