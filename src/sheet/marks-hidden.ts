import type { PlotDocument } from "../document/model.ts";
import type { Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { marksHidden } from "../shell/view-store.ts";

/**
 * "Hide all marks" for a clean look at the drawing, Survey's (marksHidden.js, KAL-1001). The notes, clouds,
 * dimensions, stamps and lines he drew step off the screen; Blocks, cables, walls, Locations and symbols are
 * the drawing itself and stay. On screen only: the job, print and exports never see it.
 */
const DRAWING = new Set<string>(["wall", "zone", "divider", "symbol", "matchline"]);

export function isMark(shape: Pick<Shape, "geom">): boolean {
  return !DRAWING.has(shape.geom.kind);
}

// Kept per Page and per job, so a slot compare sees the same copy until the job moves.
const sheets = new WeakMap<Sheet, Sheet>();
const documents = new WeakMap<PlotDocument, PlotDocument>();

export function sheetWithoutMarks(sheet: Sheet): Sheet {
  if (!marksHidden.get()) return sheet;
  const kept = sheets.get(sheet);
  if (kept) return kept;
  const shapes = sheet.shapes.filter((shape) => !isMark(shape));
  const out = shapes.length === sheet.shapes.length ? sheet : { ...sheet, shapes };
  sheets.set(sheet, out);
  return out;
}

/** The whole job as the whole set and a split pane draw it. */
export function documentWithoutMarks(document: PlotDocument): PlotDocument {
  if (!marksHidden.get()) return document;
  const kept = documents.get(document);
  if (kept) return kept;
  const out = { ...document, sections: document.sections.map((section) => ({ ...section, sheets: section.sheets.map(sheetWithoutMarks) })) };
  documents.set(document, out);
  return out;
}
