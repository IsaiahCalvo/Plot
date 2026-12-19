import { DEFAULT_NOTES_FRAME, MIN_NOTES_HEIGHT_IN, MIN_NOTES_WIDTH_IN, type NotesFrame } from "./notes.ts";
import { NOTES_SPOT_SIZES } from "./notes-spot.ts";
import { notesContentHeightIn } from "./notes-layout.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * The Notes frame is as tall as its notes (critique 8: it stood 7.6 in tall
 * for three one-line notes), never under a sensible minimum, and it grows as
 * notes are added or typed longer. It stays inside the drawing area, so it
 * never runs over the title block. A frame in the lower half of the sheet
 * keeps its foot where it is and grows upward; one in the upper half keeps its
 * head and grows down.
 *
 * A height he dragged by hand (`manualHeight`) is kept, and only grows when
 * the notes need more room, so no words are ever cut off.
 */

/** The shortest a fitted frame stands: the heading and a note or two. */
export const NOTES_FIT_MIN_IN = MIN_NOTES_HEIGHT_IN;

/** Heights Plot picked itself before frames were fitted: an old frame at one of these was never sized by hand. */
const AUTO_HEIGHTS = [DEFAULT_NOTES_FRAME.heightIn, ...NOTES_SPOT_SIZES.map((size) => size.heightIn)];

export function wasAutoHeight(heightIn: number): boolean {
  return AUTO_HEIGHTS.some((auto) => Math.abs(auto - heightIn) < 0.011);
}

/** Measured with the one layout the desk and the paper share (notes-layout.ts). */
export function fittedNotesHeightIn(frame: Pick<NotesFrame, "widthIn" | "heightIn" | "notes" | "manualHeight">): number {
  const content = notesContentHeightIn(frame);
  return frame.manualHeight ? Math.max(frame.heightIn, content) : Math.max(NOTES_FIT_MIN_IN, content);
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** The Sheet with its Notes frame sized to its notes and kept inside the drawing area. Unchanged is the same object. */
export function fitNotesFrame(sheet: Sheet): Sheet {
  const frame = sheet.notes;
  if (!frame) return sheet;
  const area = viewportBoxInches(sheet);
  const widthIn = Math.max(Math.min(frame.widthIn, area.w), Math.min(MIN_NOTES_WIDTH_IN, area.w));
  const heightIn = Math.min(fittedNotesHeightIn({ ...frame, widthIn }), area.h);
  // Grow away from the nearer edge of the drawing area.
  const footRoom = area.y + area.h - (frame.yIn + frame.heightIn);
  const headRoom = frame.yIn - area.y;
  const anchored = footRoom < headRoom ? frame.yIn + frame.heightIn - heightIn : frame.yIn;
  const xIn = Math.min(Math.max(frame.xIn, area.x), area.x + area.w - widthIn);
  const yIn = Math.min(Math.max(anchored, area.y), area.y + area.h - heightIn);
  const manualHeight = frame.manualHeight === true;
  if (near(xIn, frame.xIn) && near(yIn, frame.yIn) && near(widthIn, frame.widthIn) && near(heightIn, frame.heightIn) && frame.manualHeight === manualHeight) return sheet;
  return { ...sheet, notes: { ...frame, xIn, yIn, widthIn, heightIn, manualHeight } };
}

/**
 * The frame as the page shows and prints it: grown, never shrunk, to hold each note's printed words
 * (bughunt 32). A live reference prints other words than he typed: "{sheets:L}" is "L01 through L05",
 * and grows when a page joins the Section, so a frame sized to the typed words cut off the last line.
 */
export function notesFrameAsPrinted(sheet: Sheet, words: (text: string) => string): NotesFrame | null {
  const frame = sheet.notes;
  if (!frame) return null;
  const printed = frame.notes.map((note) => ({ ...note, text: words(note.text) }));
  if (printed.every((note, at) => note.text === frame.notes[at]!.text)) return frame;
  const shown: NotesFrame = { ...frame, manualHeight: true, notes: printed };
  const fitted = fitNotesFrame({ ...sheet, notes: shown }).notes!;
  if (fitted === shown) return frame;
  return { ...frame, xIn: fitted.xIn, yIn: fitted.yIn, widthIn: fitted.widthIn, heightIn: fitted.heightIn };
}

/** Where `withGeneralNotes` puts a plan's notes: the upper right of the drawing area, a quarter inch in. */
export function generalNotesSpot(sheet: Sheet, widthIn: number): { xIn: number; yIn: number } {
  const area = viewportBoxInches(sheet);
  return { xIn: area.x + area.w - widthIn - 0.25, yIn: area.y + 0.25 };
}

/**
 * A frame from a file older than `placed`: one still at the spot Plot gave it
 * counts as untouched (Plot may keep it in blank paper); one anywhere else he
 * moved, and keeps his spot. Unchanged is the same object.
 */
export function legacyNotesPlaced(sheet: Sheet): Sheet {
  const frame = sheet.notes;
  if (!frame || frame.placed !== undefined) return sheet;
  const plotted = generalNotesSpot(sheet, frame.widthIn);
  const untouched = Math.abs(frame.xIn - plotted.xIn) < 0.05 && Math.abs(frame.yIn - plotted.yIn) < 0.05;
  return { ...sheet, notes: { ...frame, placed: !untouched } };
}
