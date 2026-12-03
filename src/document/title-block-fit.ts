import { META_WIDTH_IN, PROJECT_TITLE_HEIGHT_IN, PROJECT_WIDTH_IN, SYSTEMS_HEIGHT_IN } from "../sheet/title-block-layout.ts";
import { PX, TB_CSS, lineIn, widthIn, wrapLines, type TextStyle } from "./print-title-block-css.ts";
import { drawingNumber, titleBlockScaleLabel, type Sheet } from "./sheet.ts";
import { pdfUnprintable } from "./pdf-write.ts";

/**
 * Shrink to fit (critique 4, finding 3). "Security and Access Control", the
 * firm's usual Systems Description, is wider than its box at 19.5 pt, so it
 * wrapped and "Control" printed over Sheet in Set and Drawing Size. AutoCAD's
 * Fit text and Bluebeam's text boxes shrink a one-line field into its box
 * instead. Each field here shrinks, down to 70% of its size, until it sits on
 * its one line. The screen and the PDF both read this, so they agree.
 */
export const MIN_FIT_SCALE = 0.7;
const STEP = 0.02;

export type FitField = "systemsDescription" | "projectName" | "site" | "address" | "drawingTitle" | "drawingScale";

type FitSpec = {
  readonly style: TextStyle;
  readonly widthIn: number;
  /** True where the box is one line tall and a second line prints over its neighbor. */
  readonly fixed: boolean;
  /**
   * Review 8: a fixed box with this much height (paper inches) under its label
   * takes two smaller lines when one line will not fit at 70%, so "Security
   * Cameras & Access Control" prints whole inside its box.
   */
  readonly twoLineRoomIn?: number;
};

/** The two-line fallback never prints smaller than this share of the field's size. */
export const MIN_TWO_LINE_SCALE = 0.6;

const PROJECT_INNER_IN = PROJECT_WIDTH_IN - PX;

export const FIT_SPECS: Readonly<Record<FitField, FitSpec>> = {
  systemsDescription: {
    style: TB_CSS.systemsVal,
    widthIn: META_WIDTH_IN - PX - 2 * TB_CSS.systemsPad.x,
    fixed: true,
    // Under the label: the box less its top rule, top pad, the label's line, the gap, and a descender's worth.
    twoLineRoomIn: SYSTEMS_HEIGHT_IN - PX - TB_CSS.systemsPad.top - (TB_CSS.lab.sizePt * TB_CSS.lab.line) / 72 - TB_CSS.systemsGap - 0.03,
  },
  drawingTitle: { style: TB_CSS.title, widthIn: PROJECT_INNER_IN - 2 * TB_CSS.titlePad.x, fixed: true },
  projectName: { style: TB_CSS.projName, widthIn: PROJECT_INNER_IN - 2 * TB_CSS.projPad.x, fixed: false },
  site: { style: TB_CSS.projSite, widthIn: PROJECT_INNER_IN - 2 * TB_CSS.projPad.x, fixed: false },
  address: { style: TB_CSS.projAddr, widthIn: PROJECT_INNER_IN - 2 * TB_CSS.projPad.x, fixed: false },
  // An odd scale reads as a tape says it, `1" = 26'-0 3/8"` (bughunt 10), wider than its cell at full size.
  drawingScale: { style: TB_CSS.val, widthIn: (META_WIDTH_IN - PX) / 2 - 2 * TB_CSS.cellPad.x, fixed: true },
};

/** Room under the last title line for its descenders; the bottom pad gives the rest. */
const TITLE_DESCENDER_IN = 0.05;
/** The Drawing Title box's height for its lines: the box less its rule, top pad and descenders. */
const TITLE_ROOM_IN = PROJECT_TITLE_HEIGHT_IN - PX - TB_CSS.titlePad.top - TITLE_DESCENDER_IN;

export type Fit = { readonly scale: number; readonly overflows: boolean; readonly lines?: 2 };

function lineHeightIn(spec: FitSpec, scale: number): number {
  return (spec.style.sizePt * scale * spec.style.line) / 72;
}

/**
 * A one-line box is measured this much narrower: the browser set G07's "Device
 * Count and Bill of Materials" 0.4% wider than these widths, so the screen
 * wrapped a title the PDF printed on one line, its second line on the box's foot.
 */
const ONE_LINE_SLACK = 0.985;

function linesAt(text: string, spec: FitSpec, scale: number): number {
  const widthIn = spec.fixed ? spec.widthIn * ONE_LINE_SLACK : spec.widthIn;
  return wrapLines(text, widthIn, { ...spec.style, sizePt: spec.style.sizePt * scale }).length;
}

/**
 * The size a field prints at, as a share of its own size, and whether it still
 * runs past its box at the smallest size. A field whose box has room to wrap
 * (the project lines) keeps its size and wraps when 70% is not enough.
 */
export function titleFieldFit(field: FitField, text: string): Fit {
  const spec = FIT_SPECS[field];
  const words = text.trim();
  if (!words || text.includes("\n") || linesAt(text, spec, 1) <= 1) {
    return { scale: 1, overflows: spec.fixed && text.includes("\n") };
  }
  for (let scale = 1 - STEP; scale >= MIN_FIT_SCALE - 1e-9; scale -= STEP) {
    if (linesAt(text, spec, scale) <= 1) {
      return { scale: Math.round(scale * 100) / 100, overflows: false };
    }
  }
  // The Drawing Title's box holds two lines at 70% (drawingTitleLineLimit), and screen and
  // paper both wrap it there, so a title that fits on two is not "over the next box".
  // Englewood's "Security Systems Riser, Glenbrook Field House" printed whole and the
  // Issue still nagged; the job shortened its titles to quiet it (shared gap S25-18).
  if (field === "drawingTitle" && linesAt(text, spec, MIN_FIT_SCALE) <= 2 && 2 * lineHeightIn(spec, MIN_FIT_SCALE) <= TITLE_ROOM_IN) {
    return { scale: MIN_FIT_SCALE, overflows: false, lines: 2 };
  }
  if (spec.twoLineRoomIn) {
    for (let scale = MIN_FIT_SCALE - STEP; scale >= MIN_TWO_LINE_SCALE - 1e-9; scale -= STEP) {
      const count = linesAt(text, spec, scale);
      if (2 * lineHeightIn(spec, scale) <= spec.twoLineRoomIn && count <= 2) {
        return { scale: Math.round(scale * 100) / 100, overflows: false, ...(count === 2 ? { lines: 2 as const } : {}) };
      }
    }
  }
  return spec.fixed ? { scale: MIN_FIT_SCALE, overflows: true } : { scale: 1, overflows: false };
}

/** The job number line's box: the project lines' width, one line. */
const JOB_LINE_WIDTH_IN = (PROJECT_INNER_IN - 2 * TB_CSS.projPad.x) * ONE_LINE_SLACK;

/**
 * Why a job number cannot print, or null. The line "Job Number: 24-117"
 * prints once under the address at its own size (decision 7); it does not
 * shrink or wrap, so a number too long for that one line is refused where it
 * is typed, and the old one stays.
 */
export function jobNumberProblem(value: string): string | null {
  if (!value.trim()) return null;
  // As typed, less the spaces before it: spaces after it count, so a held space bar stops at the box's edge too.
  return widthIn(`Job Number: ${value.trimStart()}`, TB_CSS.projJob) <= JOB_LINE_WIDTH_IN ? null : "Too long to print on one line. Shorten the job number.";
}

/** The style a field prints in after fitting. */
export function fittedStyle(field: FitField, text: string): TextStyle {
  const { style } = FIT_SPECS[field];
  const { scale } = titleFieldFit(field, text);
  return scale === 1 ? style : { ...style, sizePt: Math.round(style.sizePt * scale * 100) / 100 };
}

/** Inline CSS for the screen: the same point size the PDF prints. */
export function fittedFontCss(field: FitField, text: string): string {
  const { scale } = titleFieldFit(field, text);
  return scale === 1 ? "" : `font-size:${fittedStyle(field, text).sizePt}pt`;
}

export const FIT_LABELS: Readonly<Record<FitField, string>> = {
  systemsDescription: "Systems Description",
  drawingTitle: "Drawing Title",
  projectName: "Project",
  site: "Site",
  address: "Address",
  drawingScale: "Drawing Scale",
};

export type TitleOverflow = { readonly sheetId: string; readonly sheetNumber: string; readonly field: FitField; readonly label: string };

/** Fields that still run past their box at 70%, for the Issue dialog to list. */
export function titleBlockOverflows(sheets: readonly Sheet[]): TitleOverflow[] {
  const out: TitleOverflow[] = [];
  for (const sheet of sheets) {
    const tb = sheet.titleBlock;
    const values: Record<FitField, string> = {
      systemsDescription: tb.systemsDescription,
      drawingTitle: tb.drawingTitle || sheet.name,
      projectName: tb.projectName,
      site: tb.site,
      address: tb.address,
      drawingScale: titleBlockScaleLabel(sheet),
    };
    for (const field of Object.keys(values) as FitField[]) {
      if (titleFieldFit(field, values[field]).overflows) {
        out.push({ sheetId: sheet.id, sheetNumber: drawingNumber(sheet.id), field, label: FIT_LABELS[field] });
      }
    }
  }
  return out;
}

export type TitleUnprintable = TitleOverflow & { readonly letters: readonly string[] };

/**
 * Title block fields with letters the PDF fonts lack (✓, 日本語): the screen
 * shows them, the paper prints "?". The Issue dialog lists them (BUGHUNT-3).
 */
export function titleBlockUnprintable(sheets: readonly Sheet[], unprintable = pdfUnprintable): TitleUnprintable[] {
  const out: TitleUnprintable[] = [];
  for (const sheet of sheets) {
    const tb = sheet.titleBlock;
    const values: Record<FitField, string> = {
      systemsDescription: tb.systemsDescription,
      drawingTitle: tb.drawingTitle || sheet.name,
      projectName: tb.projectName,
      site: tb.site,
      address: tb.address,
      drawingScale: titleBlockScaleLabel(sheet),
    };
    for (const field of Object.keys(values) as FitField[]) {
      const letters = unprintable(values[field]);
      if (letters.length > 0) out.push({ sheetId: sheet.id, sheetNumber: drawingNumber(sheet.id), field, label: FIT_LABELS[field], letters });
    }
  }
  return out;
}


/**
 * How many lines of the Drawing Title its fixed box holds at the size it
 * prints (BUGHUNT-3, finding 6): two at the 70% floor, one at full size. A
 * longer title is cut there with "…", on screen and on paper, so it never
 * pushes into the project lines or prints over the next box. The panel and
 * Issue still warn that it is too long.
 */
export function drawingTitleLineLimit(text: string): number {
  const style = fittedStyle("drawingTitle", text);
  return Math.max(1, Math.floor(TITLE_ROOM_IN / lineIn(style) + 1e-6));
}

/** How much of the title box's bottom the screen hides, so only its kept lines show (paper inches). */
export function drawingTitleClipIn(text: string): number {
  const style = fittedStyle("drawingTitle", text);
  const used = PX + TB_CSS.titlePad.top + drawingTitleLineLimit(text) * lineIn(style);
  return Math.max(0, PROJECT_TITLE_HEIGHT_IN - used);
}

/** The title as it prints: wrapped as the screen wraps it, cut to its box's lines with "…". */
export function clampedDrawingTitle(text: string): string {
  const style = fittedStyle("drawingTitle", text);
  const maxIn = FIT_SPECS.drawingTitle.widthIn;
  const limit = drawingTitleLineLimit(text);
  const lines = wrapLines(text, maxIn, style).map((line) => fitWithEllipsis(line, maxIn, style, false));
  if (lines.length <= limit) return lines.join("\n");
  const kept = lines.slice(0, limit);
  kept[limit - 1] = fitWithEllipsis(kept[limit - 1]!, maxIn, style, true);
  return kept.join("\n");
}

/** True when the title is longer than its box holds, so screen and paper cut it with "…". */
export function drawingTitleIsCut(text: string): boolean {
  const style = fittedStyle("drawingTitle", text);
  return clampedDrawingTitle(text) !== wrapLines(text, FIT_SPECS.drawingTitle.widthIn, style).join("\n");
}

/** Cuts a line to `maxIn` with "…"; `force` adds the "…" even when the line fits (more text follows). */
function fitWithEllipsis(line: string, maxIn: number, style: TextStyle, force: boolean): string {
  if (!force && widthIn(line, style) <= maxIn) return line;
  let head = line.trimEnd();
  while (head && widthIn(`${head}…`, style) > maxIn) head = head.slice(0, -1).trimEnd();
  return `${head}…`;
}
