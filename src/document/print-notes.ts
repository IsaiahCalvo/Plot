import { isLayerHidden } from "./layers.ts";
import type { NotesFrame } from "./notes.ts";
import { NOTES_HEADING, printedNoteNumbers } from "./notes.ts";
import { baselineInLine, noteLines, NOTES_LAYOUT, notesContentHeightIn } from "./notes-layout.ts";
import { notesFrameAsPrinted } from "./notes-fit.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { regularWidthIn } from "./print-text.ts";
import type { Sheet } from "./sheet.ts";

export { notesContentHeightIn };

/**
 * The notes on the issued PDF, as Schneider Electric's floor plan sets print
 * them: a regular "Note:" heading, then a numbered list with a hanging
 * indent, in the sheet's sans face (Helvetica, Arial's metrics) at 6.29 pt on
 * 11x17, black, with no box and no fill. Every place is read off
 * `NOTES_LAYOUT`, the same layout the desk draws, so paper matches screen.
 */
export const PRINT_NOTES = { textPt: NOTES_LAYOUT.textPt, pitch: 1.2, color: NOTES_LAYOUT.color } as const;

/**
 * Does the Notes frame sit over a photo that prints? A floor plan PDF has white
 * paper around its drawing; an aerial or a scanned plan does not, so black
 * notes over it cannot be read (UI audit 2, made by Claude, Isaiah may overrule).
 */
export function notesNeedBacking(sheet: Sheet, view: { x: number; y: number }, printsUnderlay: boolean): boolean {
  const frame = sheet.notes;
  const underlay = sheet.viewport.underlay;
  if (!frame || !underlay || !printsUnderlay || underlay.source.kind !== "image") return false;
  const p = underlay.placement;
  const ux = view.x + p.xIn;
  const uy = view.y + p.yIn;
  return frame.xIn < ux + p.widthIn && ux < frame.xIn + frame.widthIn && frame.yIn < uy + p.heightIn && uy < frame.yIn + frame.heightIn;
}

/** Inches of white kept round the notes' words when they print on a white backing. */
export const NOTES_BACKING_PAD_IN = 0.08;

/**
 * Prints the notes. With `backing`, a white box just big enough for the words
 * goes under them first (`notesNeedBacking`), so they read on an aerial photo.
 * `words` reads each note's live references (note-refs.ts).
 */
export function drawNotesFrame(page: PdfPageBuilder, sheet: Sheet, backing = false, words: (text: string) => string = (text) => text): void {
  // Grown to hold the words as they print, live references read now.
  const frame: NotesFrame | null = notesFrameAsPrinted(sheet, words);
  if (!frame || isLayerHidden(sheet.layerStates, frame.layerId)) {
    return;
  }
  // A frame with no words prints nothing: a lone "Note:" heading tells the installer nothing (bughunt 32).
  if (printedNoteNumbers(frame).size === 0) return;
  // The notes are drawn on the Notes Layer's PDF layer (pdf-layers.ts).
  page.inLayer(frame.layerId, () => {
    const L = NOTES_LAYOUT;
    const { xIn: x, yIn: y, widthIn: w, heightIn: h } = frame;
    const textPt = L.textPt;
    // Nothing prints past the frame he placed.
    page.save().pathIn(
      { xIn: x, yIn: y },
      [
        { kind: "L", to: { xIn: x + w, yIn: y } },
        { kind: "L", to: { xIn: x + w, yIn: y + h } },
        { kind: "L", to: { xIn: x, yIn: y + h } },
      ],
      "W n",
    );
    const left = x + L.padIn;
    const right = x + w - L.padIn;
    // Lay every line out first, so a backing can go under all of them.
    const runs: { xIn: number; yIn: number; text: string }[] = [];
    const top = y + L.padIn;
    runs.push({ xIn: left, yIn: top + baselineInLine(), text: NOTES_HEADING });
    // A note left blank does not print; the rest count 1, 2, 3 on paper, and every SEE NOTE reads the same numbers.
    const numbers = printedNoteNumbers(frame);
    const written = frame.notes.filter((note) => numbers.has(note.id)).sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
    let baseline = top + baselineInLine() + L.headPitchIn;
    for (const note of written) {
      runs.push({ xIn: left + L.numberIndentIn, yIn: baseline, text: `${numbers.get(note.id)}.` });
      // A live reference ({sheet:riser}) prints the page's number as it is now.
      const lines = noteLines(words(note.text), w);
      lines.forEach((line, index) => {
        if (line) runs.push({ xIn: left + L.textIndentIn, yIn: baseline + index * L.lineIn, text: line });
      });
      baseline += Math.max(1, lines.length) * L.lineIn;
    }
    if (backing) {
      const pad = NOTES_BACKING_PAD_IN;
      const widestRun = Math.max(...runs.map((run) => run.xIn + regularWidthIn(run.text, textPt)));
      const bottom = baseline - L.lineIn + (0.25 * textPt) / 72;
      const bx = left - pad;
      const by = top - pad;
      page.fillRgb("#ffffff").rectIn(bx, by, Math.min(widestRun, right) + pad - bx, bottom + pad - by, "f");
    }
    for (const run of runs) page.textIn({ ...run, sizePt: textPt, font: "F1", color: L.color });
    page.restore();
  });
}
