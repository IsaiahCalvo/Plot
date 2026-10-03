import { applyAction, type PlotAction, type PlotDocument } from "../src/document/index.ts";

/**
 * A new floor plan Sheet starts with Schneider's general notes in the upper
 * right (general-notes.ts). A test that places its own Notes frame takes them
 * off first, as he would with Delete Notes frame.
 */
export const DROP_DEFAULT_NOTES = (sheetId = "B1"): PlotAction => ({ type: "removeNotes", sheetId });

export function withoutDefaultNotes(document: PlotDocument, sheetId = "B1"): PlotDocument {
  return applyAction({ document, action: DROP_DEFAULT_NOTES(sheetId) });
}
