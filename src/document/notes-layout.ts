import { canvasPt, PLAN } from "./paper-tokens.ts";
import type { NotesFrame } from "./notes.ts";
import { wrapRegularText } from "./print-text.ts";

/**
 * One layout for the sheet's Note: list, read by the desk (draw.css through
 * CSS variables), the issued PDF (print-notes.ts) and the frame's fitted
 * height (notes-fit.ts), so the paper and the screen set the same words in
 * the same places.
 *
 * Schneider's plan notes (SE-011 SEC-B05, docs/design/schneider-guide/
 * floor-plan.md): `Note:` in the list's own regular face and size, black, no
 * box and no fill; the number 3.8 pt in from the heading, the words a 14.1 pt
 * hanging indent past it, 15 pt from the heading to the first note, all at
 * 6.29 pt on 11x17. Sizes here are canvas inches (the Sheet's own units).
 */

const inOf = (pt11: number): number => canvasPt(pt11) / 72;

/** Arial / Liberation Sans: ascent and descent per em. */
const SANS = { ascent: 0.905, descent: 0.212 } as const;

export const NOTES_LAYOUT = {
  /** Type size, canvas points (6.29 pt on 11x17). */
  textPt: canvasPt(PLAN.noteSize),
  /** Type size, canvas inches. */
  textIn: inOf(PLAN.noteSize),
  /** Line pitch inside and between notes (made by Claude: Schneider's plan list is one line). */
  lineIn: inOf(PLAN.noteSize) * 1.2,
  /** Heading baseline to the first note's baseline (Schneider: 15 pt). */
  headPitchIn: inOf(PLAN.notePitch),
  /** Number's left edge past the heading's (Schneider: 3.8 pt). */
  numberIndentIn: inOf(3.8),
  /** Words' left edge past the heading's (Schneider: 3.8 + 14.1 pt). */
  textIndentIn: inOf(3.8 + PLAN.noteHangingIndent),
  /** Air between the frame's edge and the words: the frame is a hit box, not ink. */
  padIn: 0.08,
  /** Ink color: black, as every Schneider plan prints it. */
  color: "#000000",
} as const;

/** Paper inches from a line box's top to its baseline at the layout's pitch (CSS half-leading). */
export function baselineInLine(lineIn: number = NOTES_LAYOUT.lineIn, sizeIn: number = NOTES_LAYOUT.textIn): number {
  return (lineIn - (SANS.ascent + SANS.descent) * sizeIn) / 2 + SANS.ascent * sizeIn;
}

/** How wide a note's words may run inside a frame this wide. */
export function noteWordsWidthIn(frameWidthIn: number): number {
  return Math.max(0.1, frameWidthIn - NOTES_LAYOUT.padIn * 2 - NOTES_LAYOUT.textIndentIn);
}

/** A note's printed lines: a typed line break stays a break; long lines wrap. */
export function noteLines(text: string, frameWidthIn: number): string[] {
  if (!text.trim()) return [];
  const width = noteWordsWidthIn(frameWidthIn);
  return text.split("\n").flatMap((part) => (part.trim() ? wrapRegularText(part, width, NOTES_LAYOUT.textPt) : [""]));
}

/**
 * How tall the frame must be to show the heading and every note whole. The
 * desk shows a blank note as one empty line he can type in, so it counts too.
 */
export function notesContentHeightIn(frame: Pick<NotesFrame, "widthIn" | "notes">): number {
  const L = NOTES_LAYOUT;
  const lines = frame.notes.reduce((sum, note) => sum + Math.max(1, noteLines(note.text, frame.widthIn).length), 0);
  const list = lines > 0 ? L.headPitchIn - L.lineIn + lines * L.lineIn : 0;
  return L.padIn * 2 + L.lineIn + list;
}
