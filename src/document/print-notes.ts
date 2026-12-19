import { isLayerHidden } from "./layers.ts";
import type { NotesFrame } from "./notes.ts";
import { NOTES_HEADING, printedNoteNumbers } from "./notes.ts";
import { baselineInLine, noteLines, NOTES_LAYOUT, notesContentHeightIn } from "./notes-layout.ts";
import { notesFrameAsPrinted } from "./notes-fit.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { MARKER_OVAL_IN, drawKeyedOval } from "./print-markers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { VIEWPORT_EDGE_IN } from "./viewport-frame.ts";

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
 * Does the Notes frame sit over a floor plan or photo that prints? Black notes
 * over plan lines or an aerial cannot be read, so they print on a white
 * backing, as AutoCAD's MText background mask does: the drawing's own color
 * (white paper) under the text's full column width, with a small border
 * (UI audit 2 for photos; Davion gap 9 for a plan run edge to edge under the
 * General Notes).
 */
export function notesNeedBacking(sheet: Sheet, view: { x: number; y: number }, printsUnderlay: boolean): boolean {
  const frame = sheet.notes;
  const underlay = sheet.viewport.underlay;
  if (!frame || !underlay || !printsUnderlay) return false;
  const p = underlay.placement;
  const ux = view.x + p.xIn;
  const uy = view.y + p.yIn;
  return frame.xIn < ux + p.widthIn && ux < frame.xIn + frame.widthIn && frame.yIn < uy + p.heightIn && uy < frame.yIn + frame.heightIn;
}

/** Inches of white kept round the notes' words when they print on a white backing. */
export const NOTES_BACKING_PAD_IN = 0.08;

/**
 * Prints the notes. With `backing`, a white box the column's width and the
 * words' height goes under them first (`notesNeedBacking`), so they read over
 * plan lines or an aerial photo.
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
    const laid = notesLayout(frame, words, new Set((sheet.markers ?? []).filter((marker) => !isLayerHidden(sheet.layerStates, marker.layerId)).map((marker) => marker.noteId)));
    const runs = laid.runs;
    const box = insideFrameLine(laid.box, sheet.template ? viewportBoxInches(sheet) : undefined);
    if (backing) page.fillRgb("#ffffff").rectIn(box.xIn, box.yIn, box.widthIn, box.heightIn, "f");
    for (const run of runs) {
      // A note a Marker points to carries the Marker's oval in the list, so the mark on the plan and its note pair by shape (print-markers.ts).
      if (run.keyed !== undefined) drawKeyedOval(page, run.xIn + KEYED_LIST_OVAL_IN.cx, run.yIn - (textPt / 72) * 0.36, run.keyed, KEYED_LIST_SCALE);
      else page.textIn({ xIn: run.xIn, yIn: run.yIn, text: run.text, sizePt: textPt, font: "F1", color: L.color });
    }
    page.restore();
  });
}

type NoteRun = { xIn: number; yIn: number; text: string; keyed?: string };

/** The list's oval: the plan's own size (its number is 4.6 pt on 11x17, the smallest that prints), set in the hanging indent. */
const KEYED_LIST_SCALE = 1;
const KEYED_LIST_OVAL_IN = { cx: MARKER_OVAL_IN.rx - 0.03 } as const;

/**
 * Where each line of the notes prints, and the white box a backing fills: the
 * column's full width and the words' height, plus NOTES_BACKING_PAD_IN round
 * them. The desk draws the same box (notesBackingBox), so paper matches screen.
 */
function notesLayout(frame: NotesFrame, words: (text: string) => string, keyed?: ReadonlySet<string>): { runs: NoteRun[]; box: { xIn: number; yIn: number; widthIn: number; heightIn: number } } {
  const L = NOTES_LAYOUT;
  const { xIn: x, yIn: y, widthIn: w } = frame;
  const textPt = L.textPt;
  const left = x + L.padIn;
  const right = x + w - L.padIn;
  // Lay every line out first, so a backing can go under all of them.
  const runs: NoteRun[] = [];
  const top = y + L.padIn;
  runs.push({ xIn: left, yIn: top + baselineInLine(), text: NOTES_HEADING });
  // A note left blank does not print; the rest count 1, 2, 3 on paper, and every Marker's oval reads the same numbers.
  const numbers = printedNoteNumbers(frame);
  const written = frame.notes.filter((note) => numbers.has(note.id)).sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
  let baseline = top + baselineInLine() + L.headPitchIn;
  for (const note of written) {
    runs.push({ xIn: left + L.numberIndentIn, yIn: baseline, text: `${numbers.get(note.id)}.`, ...(keyed?.has(note.id) ? { keyed: String(numbers.get(note.id)) } : {}) });
    // A live reference ({sheet:riser}) prints the page's number as it is now.
    const lines = noteLines(words(note.text), w);
    lines.forEach((line, index) => {
      if (line) runs.push({ xIn: left + L.textIndentIn, yIn: baseline + index * L.lineIn, text: line });
    });
    baseline += Math.max(1, lines.length) * L.lineIn;
  }
  const pad = NOTES_BACKING_PAD_IN;
  const bottom = baseline - L.lineIn + (0.25 * textPt) / 72;
  return { runs, box: { xIn: left - pad, yIn: top - pad, widthIn: right - left + 2 * pad, heightIn: bottom - top + 2 * pad } };
}

/** The white box under the notes' words, in paper inches, or null when the frame prints no words. */
export function notesBackingBox(frame: NotesFrame, words: (text: string) => string = (text) => text, view?: ViewBox): { xIn: number; yIn: number; widthIn: number; heightIn: number } | null {
  if (printedNoteNumbers(frame).size === 0) return null;
  return insideFrameLine(notesLayout(frame, words).box, view);
}

type ViewBox = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
type BackingBox = { xIn: number; yIn: number; widthIn: number; heightIn: number };

/**
 * The backing kept inside the Sheet's frame line. Notes set flush in a corner
 * put their white box over the line and wiped it out for the notes' width
 * (Hazlet B01, Noor-Ul-Iman Add-on, third look pass).
 */
function insideFrameLine(box: BackingBox, view: ViewBox | undefined): BackingBox {
  if (!view) return box;
  const left = Math.max(box.xIn, view.x + VIEWPORT_EDGE_IN);
  const top = Math.max(box.yIn, view.y + VIEWPORT_EDGE_IN);
  const right = Math.min(box.xIn + box.widthIn, view.x + view.w - VIEWPORT_EDGE_IN);
  const bottom = Math.min(box.yIn + box.heightIn, view.y + view.h - VIEWPORT_EDGE_IN);
  return { xIn: left, yIn: top, widthIn: Math.max(0, right - left), heightIn: Math.max(0, bottom - top) };
}
