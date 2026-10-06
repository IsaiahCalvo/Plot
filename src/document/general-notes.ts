import { addNoteItemOn, addNotesOn, NotesError } from "./notes.ts";
import { fitNotesFrame } from "./notes-fit.ts";
import { viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";

/**
 * General notes for a floor plan, set where Schneider sets them: a numbered
 * list in the upper right of the drawing frame (SE-011 SEC-B03, 550 Madison
 * SEC-B04). The words are the three a plan always needs; he edits them like
 * any Notes frame afterwards.
 */

export const GENERAL_NOTES_WIDTH_IN = 6.4;

/**
 * Note 3 keeps a live reference (note-refs.ts): it prints the riser's number
 * as it is now, and follows the riser when its Sheets renumber. Before there
 * is a riser it prints "See the riser for ...".
 */
export const RISER_NOTE = "See {sheet:riser} for closets, backbones and head-end equipment.";

export function generalNoteTexts(_document?: PlotLike): string[] {
  return [
    "Home run each cable to the closet the Cable Schedule names for it. Label both ends with the cable tag.",
    "Mount each device at the height its typical detail shows, unless noted otherwise.",
    RISER_NOTE,
  ];
}

/** The Sheet with a Notes frame of general notes in the upper right of its drawing area. */
export function withGeneralNotes(document: PlotLike, sheet: Sheet): Sheet {
  if (sheet.notes) throw new NotesError("This Sheet already has Notes");
  const area = viewportBoxInches(sheet);
  const at = { xIn: area.x + area.w - GENERAL_NOTES_WIDTH_IN - 0.25, yIn: area.y + 0.25, widthIn: GENERAL_NOTES_WIDTH_IN, heightIn: 1.6 };
  const [first, ...rest] = generalNoteTexts(document);
  let next = addNotesOn(sheet, at);
  next = { ...next, notes: { ...next.notes!, notes: [{ ...next.notes!.notes[0]!, text: first! }] } };
  for (const text of rest) next = addNoteItemOn(next, text);
  return fitNotesFrame(next);
}
