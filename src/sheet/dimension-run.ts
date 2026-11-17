import { findSheet } from "../document/sheet.ts";
import { armTool } from "../shell/contracts.ts";
import { annotateModes, resetAnnotate } from "./annotate-state.ts";
import { continueRun, type DimensionRun } from "./dimension-draft.ts";
import { sheetHost } from "./sheet-manage.ts";

/**
 * AutoCAD's DIMCONTINUE (DCO) and DIMBASELINE (DBA) from the command line.
 * With one Dimension picked, the run goes on from it, as AutoCAD takes the
 * last Dimension; with none, the first Dimension placed starts the run.
 */
export function startDimensionRun(run: DimensionRun): void {
  annotateModes.chain = run;
  const doc = sheetHost.peek()?.document();
  const sel = doc?.selection;
  const item = sel?.kind === "pick" && sel.items.length === 1 ? sel.items[0] : null;
  const sheet = doc && sel?.kind === "pick" ? findSheet(doc, sel.sheetId) : undefined;
  const shape = item?.kind === "shape" ? sheet?.shapes.find((s) => s.id === item.id) : undefined;
  if (sheet && shape?.geom.kind === "dimension") {
    // Set before the tool arms, so the paint that binds the command keeps it.
    resetAnnotate(sheet.id);
    continueRun(shape.geom, run);
  }
  armTool.peek()?.("dimension");
}
