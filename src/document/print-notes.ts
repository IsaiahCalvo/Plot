import { isLayerHidden } from "./layers.ts";
import type { NotesFrame } from "./notes.ts";
import { NOTES_HEADING } from "./notes.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { timesWidthIn, wrapTimes } from "./print-times.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The Notes frame as src/styles/draw.css paints it at 100% (1 in = 96 px):
 * a paper-coloured #fbfaf7 box with a 0.03 in #17202a border and a 0.01 in
 * paper halo, the bold Times heading, then one row per note, its number
 * right-aligned in a 0.46 in column with a bold full stop, and its text in
 * Times beside it. The `clamp()` sizes land on their floors at 100%.
 */
const PX = 1 / 96;
const INK = "#17202a";
const PAPER = "#fbfaf7";
const BORDER = 0.03;
const HALO = 0.01;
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

export function drawNotesFrame(page: PdfPageBuilder, sheet: Sheet): void {
  const frame: NotesFrame | null | undefined = sheet.notes;
  if (!frame || isLayerHidden(sheet.layerStates, frame.layerId)) {
    return;
  }
  const { xIn: x, yIn: y, widthIn: w, heightIn: h } = frame;
  page.fillRgb(PAPER).rectIn(x - HALO, y - HALO, w + 2 * HALO, h + 2 * HALO, "f");
  page.fillRgb(INK).rectIn(x, y, w, h, "f");
  page.fillRgb(PAPER).rectIn(x + BORDER, y + BORDER, w - 2 * BORDER, h - 2 * BORDER, "f");

  // `overflow: hidden`: nothing prints past the inside of the border.
  const [x0, y0, x1, y1] = [x + BORDER, y + BORDER, x + w - BORDER, y + h - BORDER];
  page.save().pathIn(
    { xIn: x0, yIn: y0 },
    [
      { kind: "L", to: { xIn: x1, yIn: y0 } },
      { kind: "L", to: { xIn: x1, yIn: y1 } },
      { kind: "L", to: { xIn: x0, yIn: y1 } },
    ],
    "W n",
  );
  const heading = serifNormal(HEADING_IN);
  const left = x + BORDER + PAD_X;
  const headTop = y + BORDER + 0.08;
  page.textIn({ xIn: left, yIn: headTop + heading.baseline, text: NOTES_HEADING, sizePt: pt(HEADING_IN), font: "F4", color: INK });

  const number = serifNormal(NUMBER_IN);
  const lineIn = TEXT_IN * TEXT_LINE;
  const textX = left + INDEX_COL + COL_GAP;
  const textW = x + w - BORDER - PAD_X - textX;
  const dotW = timesWidthIn(".", pt(NUMBER_IN), true);
  let top = headTop + heading.height + 0.02;
  for (const note of frame.notes) {
    const label = String(note.number);
    const numberRight = left + INDEX_COL - dotW - DOT_GAP;
    const baseline = top + number.baseline;
    page.textIn({
      xIn: numberRight - timesWidthIn(label, pt(NUMBER_IN), true),
      yIn: baseline,
      text: label,
      sizePt: pt(NUMBER_IN),
      font: "F4",
      color: INK,
    });
    page.textIn({ xIn: left + INDEX_COL - dotW, yIn: baseline, text: ".", sizePt: pt(NUMBER_IN), font: "F4", color: INK });
    const lines = note.text ? wrapTimes(note.text, textW - 2 * TEXT_PAD.x, pt(TEXT_IN)) : [];
    lines.forEach((line, index) => {
      page.textIn({
        xIn: textX + TEXT_PAD.x,
        yIn: top + TEXT_PAD.y + index * lineIn + serifBaseline(TEXT_IN, lineIn),
        text: line,
        sizePt: pt(TEXT_IN),
        font: "F3",
        color: INK,
      });
    });
    // The screen's box shows two lines and scrolls the rest; paper cannot
    // scroll, so a longer note grows its row instead of losing words.
    const textH = Math.max(TEXT_MIN_H, 2 * lineIn + 2 * TEXT_PAD.y, lines.length * lineIn + 2 * TEXT_PAD.y);
    top += Math.max(textH, number.height) + ROW_GAP;
  }
  page.restore();
}
