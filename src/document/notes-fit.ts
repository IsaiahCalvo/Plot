import { DEFAULT_NOTES_FRAME, MIN_NOTES_HEIGHT_IN, MIN_NOTES_WIDTH_IN, type NotesFrame } from "./notes.ts";
import { NOTES_SPOT_SIZES } from "./notes-spot.ts";
import { DESK_MAX_NOTES_TYPE, notesContentHeightIn } from "./print-notes.ts";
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

/** Room for the heading and about three short notes. */
export const NOTES_FIT_MIN_IN = Math.max(MIN_NOTES_HEIGHT_IN, 1.6);

/** Heights Plot picked itself before frames were fitted: an old frame at one of these was never sized by hand. */
const AUTO_HEIGHTS = [DEFAULT_NOTES_FRAME.heightIn, ...NOTES_SPOT_SIZES.map((size) => size.heightIn)];

export function wasAutoHeight(heightIn: number): boolean {
  return AUTO_HEIGHTS.some((auto) => Math.abs(auto - heightIn) < 0.011);
}

/**
 * Measured at the desk's largest type, so the notes never scroll inside the
 * frame at any zoom, and the paper (set smaller) keeps a little air.
 */
export function fittedNotesHeightIn(frame: Pick<NotesFrame, "widthIn" | "heightIn" | "notes" | "manualHeight">): number {
  const content = notesContentHeightIn(frame, DESK_MAX_NOTES_TYPE);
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
