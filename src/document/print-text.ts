/**
 * Line breaking for printed Text boxes and Callouts. The screen sets them in
 * bold 13 px type with pre-wrap and overflow-wrap:anywhere (src/styles/draw.css
 * `.shape-text`), so explicit line breaks stay, lines wrap at spaces, and a
 * word longer than the box breaks mid-word. The PDF uses Helvetica-Bold; these
 * are its standard advance widths per 1000 em for ASCII 32 to 126.
 */
const HELVETICA_BOLD_WIDTHS = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/** 13 CSS px at 96 px per inch, in points. */
export const SHAPE_TEXT_PT = 13 * 0.75;
export const SHAPE_TEXT_LINE_IN = (13 * 1.25) / 96;
export const SHAPE_TEXT_PAD_X_IN = 5 / 96;
export const SHAPE_TEXT_PAD_Y_IN = 4 / 96;
export const SHAPE_TEXT_COLOR = "#16324f";
export const SHAPE_TEXT_FILL = "#fbfaf7";

export function boldWidthIn(text: string, sizePt: number): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    units += HELVETICA_BOLD_WIDTHS[code - 32] ?? 556;
  }
  return (units / 1000) * (sizePt / 72);
}

function breakWord(word: string, maxIn: number, sizePt: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const ch of word) {
    if (current && boldWidthIn(current + ch, sizePt) > maxIn) {
      pieces.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) {
    pieces.push(current);
  }
  return pieces;
}

export function wrapShapeText(text: string, maxIn: number, sizePt = SHAPE_TEXT_PT): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replaceAll("\r\n", "\n").split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(?<= )/)) {
      const candidate = line + word;
      if (!line || boldWidthIn(candidate.trimEnd(), sizePt) <= maxIn) {
        line = candidate;
        if (boldWidthIn(line.trimEnd(), sizePt) > maxIn) {
          const pieces = breakWord(line, maxIn, sizePt);
          lines.push(...pieces.slice(0, -1));
          line = pieces[pieces.length - 1] ?? "";
        }
        continue;
      }
      lines.push(line.trimEnd());
      line = word;
      if (boldWidthIn(line.trimEnd(), sizePt) > maxIn) {
        const pieces = breakWord(line, maxIn, sizePt);
        lines.push(...pieces.slice(0, -1));
        line = pieces[pieces.length - 1] ?? "";
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
