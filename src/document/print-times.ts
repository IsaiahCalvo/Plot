import { linePieces } from "./line-breaks.ts";

/**
 * The Notes frame is set in "Times New Roman" on screen (src/styles/draw.css
 * `.notes-heading`, `.notes-number`, `.notes-text`). The PDF uses the standard
 * Times-Roman and Times-Bold, whose advances Times New Roman shares. These are
 * their standard widths per 1000 em for ASCII 32 to 126.
 */
const TIMES_ROMAN = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444,
  921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722,
  556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500,
  333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500,
  500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541,
];

const TIMES_BOLD = [
  250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500,
  930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778,
  611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500,
  333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500,
  556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520,
];

export function timesWidthIn(text: string, sizePt: number, bold = false): number {
  const table = bold ? TIMES_BOLD : TIMES_ROMAN;
  let units = 0;
  for (const ch of text) {
    units += table[ch.charCodeAt(0) - 32] ?? 500;
  }
  return (units / 1000) * (sizePt / 72);
}

/**
 * Lines as the note's textarea wraps them (`pre-wrap`, `overflow-wrap:
 * anywhere`): at the author's line breaks, at spaces, and mid-word when one
 * word is wider than the box.
 */
export function wrapTimes(text: string, maxIn: number, sizePt: number): string[] {
  const fits = (line: string): boolean => timesWidthIn(line.trimEnd(), sizePt) <= maxIn;
  const out: string[] = [];
  for (const paragraph of text.replaceAll("\r\n", "\n").split("\n")) {
    let line = "";
    for (const word of linePieces(paragraph)) {
      if (!line || fits(line + word)) {
        line += word;
      } else {
        out.push(line.trimEnd());
        line = word;
      }
      while (!fits(line) && line.trimEnd().length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && !fits(line.slice(0, cut))) {
          cut -= 1;
        }
        out.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}
