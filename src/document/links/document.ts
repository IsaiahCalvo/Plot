import type { PlotDocument } from "../model.ts";
import { checkModel, type ModelFinding } from "./check.ts";

/**
 * The model checker over a whole job. One answer per document object, so the
 * Links pane and the Issue dialog can ask on every repaint for free.
 */
const cache = new WeakMap<PlotDocument, readonly ModelFinding[]>();

export function modelFindings(doc: PlotDocument): readonly ModelFinding[] {
  const hit = cache.get(doc);
  if (hit) return hit;
  const sheetIds = new Set(doc.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id)));
  const found = checkModel({ ...doc, sheetIds });
  cache.set(doc, found);
  return found;
}

/** The problems only, leaving out notes such as a cable set by hand. */
export function modelProblems(doc: PlotDocument): readonly ModelFinding[] {
  return modelFindings(doc).filter((item) => item.level === "problem");
}
