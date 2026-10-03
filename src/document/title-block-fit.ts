import { META_WIDTH_IN, PROJECT_WIDTH_IN, SYSTEMS_HEIGHT_IN } from "../sheet/title-block-layout.ts";
import { PX, TB_CSS, wrapLines, type TextStyle } from "./print-title-block-css.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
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

export type FitField = "systemsDescription" | "projectName" | "site" | "address" | "drawingTitle";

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
};

export type Fit = { readonly scale: number; readonly overflows: boolean; readonly lines?: 2 };

function lineHeightIn(spec: FitSpec, scale: number): number {
  return (spec.style.sizePt * scale * spec.style.line) / 72;
}

function linesAt(text: string, spec: FitSpec, scale: number): number {
  return wrapLines(text, spec.widthIn, { ...spec.style, sizePt: spec.style.sizePt * scale }).length;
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
export function titleBlockUnprintable(sheets: readonly Sheet[]): TitleUnprintable[] {
  const out: TitleUnprintable[] = [];
  for (const sheet of sheets) {
    const tb = sheet.titleBlock;
    const values: Record<FitField, string> = {
      systemsDescription: tb.systemsDescription,
      drawingTitle: tb.drawingTitle || sheet.name,
      projectName: tb.projectName,
      site: tb.site,
      address: tb.address,
    };
    for (const field of Object.keys(values) as FitField[]) {
      const letters = pdfUnprintable(values[field]);
      if (letters.length > 0) out.push({ sheetId: sheet.id, sheetNumber: drawingNumber(sheet.id), field, label: FIT_LABELS[field], letters });
    }
  }
  return out;
}
