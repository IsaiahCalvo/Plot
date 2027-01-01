import { linePieces } from "./line-breaks.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";

/**
 * The title block's box model, copied from src/styles/title-block.css so the
 * print lays the strip out the way Chrome does. Every size here is in paper
 * inches (1 CSS px = 1/96 in, 1 pt = 1/72 in), since the strip is laid out in
 * real CSS inches and the desk only scales it. `test/print-title-block.test.ts`
 * reads the stylesheet and fails if any of these drift from it.
 */
export const PX = 1 / 96;
const PT = 1 / 72;

export type TextStyle = { readonly sizePt: number; readonly line: number; readonly bold?: boolean };

export const TB_CSS = {
  /** Every rule is 1 CSS px: `1px`, and `1.15px` borders floor to one px. */
  rule: PX,
  /** `.tb-main` and `.tb-brand` `border-radius: 0.25in`. */
  radius: 0.25,
  ink: "#111111",
  lab: { sizePt: 12.9, line: 1.08 },
  val: { sizePt: 17.2, line: 1.08 },
  valGap: 0.05,
  systemsVal: { sizePt: 19.5, line: 1.08 },
  systemsGap: 0.03,
  systemsPad: { top: 0.09, x: 0.1 },
  cellPad: { top: 0.14, x: 0.08 },
  projPad: { top: 0.1, x: 0.22, bottom: 0.07 },
  projName: { sizePt: 19.5, line: 1.08 },
  projSite: { sizePt: 12.9, line: 1.12 },
  projAddr: { sizePt: 17.2, line: 1.08 },
  /** `.proj-job`: the job number line, only when one is typed. */
  projJob: { sizePt: 12.9, line: 1.12 },
  projGap: 0.04,
  /** Above and below: the lines stand in the middle of the box. The same left edge as the project lines. */
  titlePad: { top: 0.165, x: 0.22 },
  title: { sizePt: 21.6, line: 1.05 },
  revHeadPad: { top: 0.22, x: 0.12 },
  revHeadGap: 0.28,
  revision: { sizePt: 17.2, line: 1 },
  record: { sizePt: 19.5, line: 1 },
  recordColor: "#c41212",
  table: { sizePt: 12.9, line: 1.08 },
  tableCols: [0.08, 0.2, 0.6, 0.12],
  tablePad: { y: 0.029, x: 0.05 },
  brandPad: { top: 0.1, x: 0.18 },
  brandGap: 0.07,
  logoH: 0.68,
  contact: { sizePt: 9.5, line: 1.14, bold: true },
  legal: { sizePt: 8.6, line: 1.12 },
  legalW: 3.45,
} as const;

/** The line box height of a style, in inches. */
export function lineIn(style: TextStyle): number {
  return style.sizePt * style.line * PT;
}

/**
 * Where the baseline sits below the top of a line box, in inches. Chrome gives
 * Arial (Liberation Sans on Linux) an ascent of 0.905 em and a descent of 0.212
 * em, each rounded to whole CSS px, and splits the leading evenly above and below.
 */
export function baselineIn(style: TextStyle): number {
  const sizePx = (style.sizePt * 96) / 72;
  const ascent = Math.round(0.905 * sizePx);
  const descent = Math.round(0.212 * sizePx);
  const linePx = sizePx * style.line;
  return ((linePx - ascent - descent) / 2 + ascent) * PX;
}

export function widthIn(text: string, style: TextStyle): number {
  return style.bold ? boldWidthIn(text, style.sizePt) : regularWidthIn(text, style.sizePt);
}

/**
 * Lines as `white-space: pre-wrap; overflow-wrap: normal` breaks them: at the
 * author's line breaks, then at spaces when a line would pass `maxIn`. A word
 * wider than the box stays whole and runs past it, as on screen. Trailing
 * spaces hang, so they are dropped from the line that is measured and centered.
 */
export function wrapLines(text: string, maxIn: number, style: TextStyle): string[] {
  if (text === "") {
    return [];
  }
  const out: string[] = [];
  for (const paragraph of text.replaceAll("\r\n", "\n").split("\n")) {
    let line = "";
    for (const word of linePieces(paragraph)) {
      const candidate = line + word;
      if (line && widthIn(candidate.trimEnd(), style) > maxIn) {
        out.push(line.trimEnd());
        line = word;
      } else {
        line = candidate;
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

export type TbRect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
export type TbText = {
  readonly x: number;
  readonly baseline: number;
  readonly text: string;
  readonly sizePt: number;
  readonly bold: boolean;
  readonly color: string;
};

export type Align = "left" | "center";

/**
 * A block of wrapped text whose line boxes start at `top`, set in `box` (x, w)
 * with `align`. Returns the block's height, zero when it is empty, as an empty
 * div is on screen.
 */
export function block(
  out: TbText[],
  text: string,
  style: TextStyle,
  box: { x: number; w: number },
  top: number,
  align: Align,
  color: string = TB_CSS.ink,
): number {
  const lines = wrapLines(text, box.w, style);
  lines.forEach((line, index) => {
    const w = widthIn(line, style);
    out.push({
      x: align === "center" ? box.x + (box.w - w) / 2 : box.x,
      baseline: top + index * lineIn(style) + baselineIn(style),
      text: line,
      sizePt: style.sizePt,
      bold: style.bold === true,
      color,
    });
  });
  return lines.length * lineIn(style);
}

export function blockHeight(text: string, style: TextStyle, maxIn: number): number {
  return wrapLines(text, maxIn, style).length * lineIn(style);
}

