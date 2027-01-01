/**
 * A page's PDF operators read back as calls (slice 13 leftovers): Plot wrote
 * them (pdf-write.ts, print-front.ts, print.ts), so this reads what Plot
 * writes, not every PDF. Numbers, names, strings (literal and hex), arrays
 * and dictionaries are operands; every other word is an operator.
 */

export type PdfOperand = number | { readonly name: string } | { readonly bytes: readonly number[] } | readonly PdfOperand[] | { readonly dict: true };
export type PdfCall = { readonly op: string; readonly args: readonly PdfOperand[] };

const WHITE = new Set([0x20, 0x0a, 0x0d, 0x09, 0x0c, 0x00]);
const DELIM = new Set("()<>[]{}/%".split("").map((ch) => ch.charCodeAt(0)));

function isWhite(code: number): boolean {
  return WHITE.has(code);
}

/** A literal string's bytes, from just after "(" to its matching ")". */
function literal(text: string, at: number): { bytes: number[]; end: number } {
  const bytes: number[] = [];
  let depth = 1;
  let i = at;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === "\\") {
      const next = text[i + 1] ?? "";
      const named: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12, "(": 40, ")": 41, "\\": 92 };
      if (next in named) {
        bytes.push(named[next]!);
        i += 2;
      } else if (/[0-7]/.test(next)) {
        const oct = /^[0-7]{1,3}/.exec(text.slice(i + 1, i + 4))![0];
        bytes.push(parseInt(oct, 8) & 0xff);
        i += 1 + oct.length;
      } else {
        // A backslash before a line end continues the string; any other is dropped.
        i += next === "\r" || next === "\n" ? 2 : 1;
      }
      continue;
    }
    if (ch === "(") depth += 1;
    if (ch === ")") {
      depth -= 1;
      if (depth === 0) return { bytes, end: i + 1 };
    }
    bytes.push(ch.charCodeAt(0) & 0xff);
    i += 1;
  }
  return { bytes, end: i };
}

/** Every call in a content stream, in order. */
export function readPdfOps(text: string): PdfCall[] {
  const calls: PdfCall[] = [];
  const stack: PdfOperand[][] = [[]];
  const top = () => stack[stack.length - 1]!;
  let i = 0;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (isWhite(code)) {
      i += 1;
      continue;
    }
    const ch = text[i]!;
    if (ch === "%") {
      while (i < text.length && text[i] !== "\n" && text[i] !== "\r") i += 1;
      continue;
    }
    if (ch === "(") {
      const read = literal(text, i + 1);
      top().push({ bytes: read.bytes });
      i = read.end;
      continue;
    }
    if (ch === "<" && text[i + 1] === "<") {
      // A dictionary (a marked-content property list): kept as one opaque operand.
      let depth = 0;
      while (i < text.length) {
        if (text[i] === "<" && text[i + 1] === "<") {
          depth += 1;
          i += 2;
        } else if (text[i] === ">" && text[i + 1] === ">") {
          depth -= 1;
          i += 2;
          if (depth === 0) break;
        } else i += 1;
      }
      top().push({ dict: true });
      continue;
    }
    if (ch === "<") {
      const end = text.indexOf(">", i);
      const hex = text.slice(i + 1, end < 0 ? text.length : end).replace(/\s+/g, "");
      const bytes: number[] = [];
      for (let k = 0; k < hex.length; k += 2) bytes.push(parseInt((hex.slice(k, k + 2) + "0").slice(0, 2), 16) || 0);
      top().push({ bytes });
      i = end < 0 ? text.length : end + 1;
      continue;
    }
    if (ch === "[") {
      stack.push([]);
      i += 1;
      continue;
    }
    if (ch === "]") {
      const array = stack.length > 1 ? stack.pop()! : [];
      top().push(array);
      i += 1;
      continue;
    }
    let j = i + (ch === "/" ? 1 : 0);
    while (j < text.length && !isWhite(text.charCodeAt(j)) && !DELIM.has(text.charCodeAt(j))) j += 1;
    if (j === i) j = i + 1;
    const word = text.slice(i, j);
    i = j;
    if (word.startsWith("/")) top().push({ name: word.slice(1) });
    else if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) top().push(Number(word));
    else if (word === "true" || word === "false" || word === "null") top().push(0);
    else {
      calls.push({ op: word, args: stack.length === 1 ? top().splice(0) : [] });
    }
  }
  return calls;
}

/** A number operand, or 0. */
export function num(value: PdfOperand | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
