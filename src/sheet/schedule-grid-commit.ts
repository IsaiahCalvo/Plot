import type { PlotHistory } from "../document/history.ts";
import { historyLabel, nameTheStep } from "../document/history.ts";
import { applyAction, type PlotDocument } from "../document/model.ts";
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
  let next = input.document;
  for (const action of input.actions) {
    next = applyAction({ document: next, action, now: input.now });
  }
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
  return [...renames, ...actionsForEdits(view, plan.edits)];
}

/**
 * Undo and redo restore the Devices, not the view: an open Schedule stays
 * open, because opening one is not a step in the history.
 */
export function keepScheduleOpen(restored: PlotDocument, current: PlotDocument | null): PlotDocument {
  const view = current?.scheduleView ?? null;
  return restored.scheduleView === view ? restored : { ...restored, scheduleView: view };
}
