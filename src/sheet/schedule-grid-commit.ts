import type { PlotHistory } from "../document/history.ts";
import { historyLabel, nameTheStep } from "../document/history.ts";
import { applyAction, applyActionHoldingPages, settleDragPages, type PlotDocument } from "../document/model.ts";
import { customIdOf, customTableOf, isCustomKind } from "../document/tables/custom.ts";
import { actionsForEdits, type GridEditAction, type GridPastePlan, type GridView } from "./schedule-grid-map.ts";

/**
 * The grid's undo wiring. The grid keeps no history of its own: every change
 * it makes is a Plot action on the one document, checkpointed in Plot's own
 * history, so Ctrl+Z in the grid and Ctrl+Z on the plan walk the same stack.
 */

function labelFor(actions: readonly GridEditAction[], before: PlotDocument, next: PlotDocument): string {
  const first = actions[0];
  if (actions.length === 1 && first) {
    if (first.type === "editScheduleField" && first.field === "tag") {
      return `Rename Device ${first.value}`;
    }
    // "Edit C-1-02: Description", not "Edit a schedule cell" (round 7 review).
    return nameTheStep(historyLabel(first) ?? "Edit a schedule cell", first, before, next);
  }
  return `Edit ${actions.length} schedule cells`;
}

/**
 * Apply every edit from one gesture (a typed cell, a Delete over a range, a
 * fill down) and write one checkpoint, so one Ctrl+Z takes the whole gesture
 * back. If any edit is refused, nothing is written and the error is thrown.
 */
export function commitGridEdits(input: {
  document: PlotDocument;
  actions: readonly GridEditAction[];
  history: PlotHistory;
  now?: Date;
}): PlotDocument {
  if (input.actions.length === 0) {
    return input.document;
  }
  // A fill or a paste is many cells: every page Plot draws (schedules, risers, details) is laid out once, after the last, not after
  // each (a fill down over 21 rows of Watchung's 498 took 6 s, each cell working every schedule out again).
  const next =
    input.actions.length === 1
      ? applyAction({ document: input.document, action: input.actions[0]!, now: input.now })
      : settleDragPages(input.actions.reduce((current, action) => applyActionHoldingPages({ document: current, action, now: input.now }), input.document), input.document);
  input.history.checkpoint({ document: next, label: labelFor(input.actions, input.document, next) });
  return next;
}

/**
 * Everything a bare paste over existing rows writes, in one list for one
 * checkpoint: the Tag renames first, then the other cells. Rows are matched
 * by Device, so a renamed Tag never moves its row's cells to another Device.
 */
export function pasteGridActions(view: GridView, plan: GridPastePlan): GridEditAction[] {
  const renames: GridEditAction[] = plan.renames.map((rename) => ({
    type: "editScheduleField",
    deviceId: rename.deviceId,
    field: "tag",
    value: rename.to,
  }));
  return [...renames, ...actionsForEdits(view, plan.edits), ...(plan.actions ?? [])];
}

/**
 * The status line after a paste that fell partly on Plot's own cells
 * (tables.md rule 4): "Pasted 10 cells. 2 were Plot's own values and stayed."
 * Null when every pasted cell took the paste.
 */
export function pastedWords(plan: GridPastePlan): string | null {
  const kept = plan.kept ?? 0;
  if (kept === 0) return null;
  const cells = plan.edits.length + plan.renames.length;
  const stayed = `${kept === 1 ? "was Plot's own value" : "were Plot's own values"} and stayed.`;
  if (cells === 0) return `Nothing pasted. ${kept} cell${kept === 1 ? "" : "s"} ${stayed}`;
  return `Pasted ${cells} cell${cells === 1 ? "" : "s"}. ${kept} ${stayed}`;
}

/**
 * Undo and redo restore the Devices, not the view: an open Schedule stays
 * open, because opening one is not a step in the history.
 */
export function keepScheduleOpen(restored: PlotDocument, current: PlotDocument | null): PlotDocument {
  const open = current?.scheduleView ?? null;
  // A custom table the step took away (undo of its Add) closes with it.
  const view = isCustomKind(open) && !customTableOf(restored, customIdOf(open)) ? null : open;
  return restored.scheduleView === view ? restored : { ...restored, scheduleView: view };
}
