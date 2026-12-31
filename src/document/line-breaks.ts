/**
 * Where a browser may end a line inside a run of words: Survey's own rule, carried byte for byte, so words print on
 * the lines the desk shows them on in all three apps (test/line-breaks.test.ts holds what Chrome does).
 */
export { linePieces } from "../vendor/survey-feel/linePieces.js";

const RIGHT_LETTER = /[\u0590-\u07bf\u0860-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const LETTER = /\p{L}/gu;

/**
 * Lines cut from Hebrew or Arabic, each still reading as a part of its paragraph: a comma or a number at the end of a
 * line stands on the side it has when the words go on, not where it would in a line of its own. Marks that draw
 * nothing say so to the page's writer (`drawnRuns`).
 */
export function keepRightToLeft(lines: readonly string[], text: string): readonly string[] {
  if (!RIGHT_LETTER.test(text)) return lines;
  const whole = text.replaceAll("\r\n", "\n");
  let at = 0;
  return lines.map((line) => {
    const start = whole.indexOf(line, at);
    if (!line || start < 0) return line;
    at = start + line.length;
    const before = whole.slice(whole.lastIndexOf("\n", start - 1) + 1, start).match(LETTER)?.at(-1);
    const after = whole.slice(at).split("\n", 1)[0]!.match(LETTER)?.[0];
    const own = line.match(LETTER);
    const right = (letter: string | undefined): boolean => letter !== undefined && RIGHT_LETTER.test(letter);
    const first = right(before) && right(own ? own[0] : after);
    const last = right(after) && right(own ? own.at(-1) : before);
    return `${first ? "\u200f" : ""}${line}${last ? "\u200f" : ""}`;
  });
}
