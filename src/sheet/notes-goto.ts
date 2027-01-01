import type { Sheet } from "../document/sheet.ts";

/**
 * Control sweep 6: a new Sheet already has its Note: box, so the dock's
 * "Notes frame" (N) only said "This Sheet already has Notes". It now takes
 * him to them: note 1 picked, the Notes list open, and this line on the status.
 * Null when the Sheet has no Notes yet, and the press adds them as before.
 */
export function notesGoTo(sheet: Sheet | undefined): { noteId: string | null; status: string } | null {
  if (!sheet?.notes) return null;
  const first = sheet.notes.notes[0];
  return first
    ? { noteId: first.id, status: "This Page has its Keynotes: type in keynote 1, or press Enter for a new one" }
    : { noteId: null, status: "This Page has its Keynotes: add one in the Keynotes list" };
}
