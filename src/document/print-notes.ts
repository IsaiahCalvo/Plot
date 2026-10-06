import { canvasPt, PLAN } from "./paper-tokens.ts";
import { isLayerHidden } from "./layers.ts";
import type { NotesFrame } from "./notes.ts";
import { NOTES_HEADING, printedNoteNumbers } from "./notes.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { regularWidthIn, wrapRegularText } from "./print-text.ts";
import { wrapTimes } from "./print-times.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The Notes frame as src/styles/draw.css paints it on the desk at 100%
 * (1 in = 96 px): a paper-colored #fbfaf7 box with a 0.03 in #17202a border,
 * the bold Times heading, then one row per note, its number right-aligned in
 * a 0.46 in column, and its text in Times beside it. notes-fit.ts sizes the
 * frame by this layout. Paper prints the notes differently (`drawNotesFrame`).
 */
const PX = 1 / 96;
const BORDER = 0.03;
const HEADING_IN = 0.16;
const NUMBER_IN = 0.14;
const TEXT_IN = 0.13;
const TEXT_LINE = 1.25;
const INDEX_COL = 0.46;
const COL_GAP = 0.05;
const ROW_GAP = 0.06;
const DOT_GAP = 0.02;
const PAD_X = 0.1;
const TEXT_PAD = { x: 0.02, y: 0.01 };
/** A textarea with `rows="2"` is two lines tall, and never under 0.34 in. */
const TEXT_MIN_H = 0.34;

/** Liberation Serif / Times New Roman: ascent, descent and line gap per em. */
const SERIF = { ascent: 0.891, descent: 0.216, gap: 0.042 };

function roundPx(value: number): number {
  return Math.round(value / PX) * PX;
}

/** `line-height: normal` for a serif size in inches: its height and baseline. */
export function serifNormal(sizeIn: number): { height: number; baseline: number } {
  const a = roundPx(SERIF.ascent * sizeIn);
  const d = roundPx(SERIF.descent * sizeIn);
  const g = roundPx(SERIF.gap * sizeIn);
  return { height: a + d + g, baseline: a + g / 2 };
}

/** A fixed line height: the baseline below the line box's top. */
function serifBaseline(sizeIn: number, lineIn: number): number {
  const a = roundPx(SERIF.ascent * sizeIn);
  const d = roundPx(SERIF.descent * sizeIn);
  return (lineIn - a - d) / 2 + a;
}

const pt = (inches: number): number => inches * 72;

/** The three type sizes a frame is set in, in inches. */
export type NotesType = { readonly headingIn: number; readonly numberIn: number; readonly textIn: number };

/** As printed (and on the desk at 100%). */
export const PAPER_NOTES_TYPE: NotesType = { headingIn: HEADING_IN, numberIn: NUMBER_IN, textIn: TEXT_IN };

/**
 * The largest the desk sets them: zoomed out, draw.css raises the type to
 * stay legible, up to these caps (`clamp(..., 0.22in)` and the rest).
 */
export const DESK_MAX_NOTES_TYPE: NotesType = { headingIn: 0.22, numberIn: 0.2, textIn: 0.18 };

/** One note's row: its number, its wrapped text (never under two lines), and the gap after it. */
function noteRowIn(text: string, widthIn: number, type: NotesType): number {
  const lineIn = type.textIn * TEXT_LINE;
  const left = BORDER + PAD_X;
  const textW = widthIn - BORDER - PAD_X - (left + INDEX_COL + COL_GAP);
  const lines = text ? wrapTimes(text, textW - 2 * TEXT_PAD.x, pt(type.textIn)).length : 0;
  const textH = Math.max(TEXT_MIN_H, 2 * lineIn + 2 * TEXT_PAD.y, lines * lineIn + 2 * TEXT_PAD.y);
  return Math.max(textH, serifNormal(type.numberIn).height) + ROW_GAP;
}

/**
 * How tall the frame must be to show its heading and every note whole, as
 * `drawNotesFrame` (or the desk, with `DESK_MAX_NOTES_TYPE`) lays them out.
 * notes-fit.ts sizes the frame by this (critique 8: it no longer stands
 * 7.6 in tall for three one-line notes).
 */
export function notesContentHeightIn(frame: Pick<NotesFrame, "widthIn" | "notes">, type: NotesType = PAPER_NOTES_TYPE): number {
  const head = BORDER + 0.08 + serifNormal(type.headingIn).height + 0.02;
  const rows = frame.notes.reduce((sum, note) => sum + noteRowIn(note.text, frame.widthIn, type), 0);
  // The list's foot padding on the desk is 0.12 in; paper keeps the same.
  return head + rows + 0.12 + BORDER;
}

/**
 * The notes on the issued PDF, as Schneider Electric's floor plan sets print
 * them: a "Note:" heading, then a numbered list with a hanging indent, in the
 * sheet's sans face (Helvetica) at 1.2 times the type size, black, with no
 * box and no fill. They start where the desk frame's words start, so the
 * frame he placed stays put. The desk sizes the frame for larger type, so
 * every note fits.
 */
/** Schneider's plan notes, 6.29 pt on 11x17 (2026-10-04, 11x17 sizes; canvas points). */
export const PRINT_NOTES = { textPt: canvasPt(PLAN.noteSize), pitch: 1.2, color: "#000000" } as const;
/** Paper inches between a number's full stop and its note's words. */
const NUMBER_GAP_IN = 0.08;
/** Helvetica's cap height per em, to set the heading's baseline under the frame's top. */
const SANS_CAP = 0.718;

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
  const frame: NotesFrame | null | undefined = sheet.notes;
  if (!frame || isLayerHidden(sheet.layerStates, frame.layerId)) {
    return;
  }
  const { xIn: x, yIn: y, widthIn: w, heightIn: h } = frame;
  const { textPt, pitch, color } = PRINT_NOTES;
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
  const left = x + BORDER + PAD_X;
  const right = x + w - BORDER - PAD_X;
  // Schneider's "Note:" is the list's own regular face and size, not a bold title.
  // Lay every line out first, so a backing can go under all of them.
  const runs: { xIn: number; yIn: number; text: string }[] = [];
  let baseline = y + BORDER + 0.08 + (SANS_CAP * textPt) / 72;
  runs.push({ xIn: left, yIn: baseline, text: NOTES_HEADING });
  const lineIn = (textPt * pitch) / 72;
  baseline += (textPt * pitch) / 72;
  // The hanging indent: every note's words line up past the widest number.
  // A note left blank does not print; the rest count 1, 2, 3 on paper, and every SEE NOTE reads the same numbers.
  const numbers = printedNoteNumbers(frame);
  const written = frame.notes.filter((note) => numbers.has(note.id)).sort((a, b) => numbers.get(a.id)! - numbers.get(b.id)!);
  const widest = Math.max(0, ...written.map((note) => regularWidthIn(`${numbers.get(note.id)}.`, textPt)));
  const textX = left + widest + NUMBER_GAP_IN;
  for (const note of written) {
    const label = `${numbers.get(note.id)}.`;
    runs.push({ xIn: textX - NUMBER_GAP_IN - regularWidthIn(label, textPt), yIn: baseline, text: label });
    // A line break he typed stays a line break.
    // A live reference ({sheet:riser}) prints the page's number as it is now.
    const text = words(note.text);
    const lines = text.trim() ? text.split("\n").flatMap((part) => (part.trim() ? wrapRegularText(part, right - textX, textPt) : [""])) : [];
    lines.forEach((line, index) => {
      if (line) runs.push({ xIn: textX, yIn: baseline + index * lineIn, text: line });
    });
    baseline += Math.max(1, lines.length) * lineIn;
  }
  if (backing) {
    const pad = NOTES_BACKING_PAD_IN;
    const widestRun = Math.max(...runs.map((run) => run.xIn + regularWidthIn(run.text, textPt)));
    const bottom = baseline - lineIn + (0.25 * textPt) / 72;
    const bx = left - pad;
    const by = y + BORDER + 0.08 - pad;
    page.fillRgb("#ffffff").rectIn(bx, by, Math.min(widestRun, right) + pad - bx, bottom + pad - by, "f");
  }
  for (const run of runs) page.textIn({ ...run, sizePt: textPt, font: "F1", color });
  page.restore();
}

