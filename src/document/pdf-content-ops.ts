/**
 * A PDF content stream read as its operators (PDF 32000-1, 7.8.2), each with its operands and where it sits in
 * the text, so a caller can drop or swap whole operators and leave every other byte as it was. Strings, arrays,
 * dictionaries and inline images are skipped whole, so a ")" or "Tj" inside one is never read as an operator.
 * The text is the stream's bytes as Latin-1, one character a byte (`latin1Text`, `latin1Bytes`).
 */

export type ContentArg = { readonly kind: "num"; readonly value: number } | { readonly kind: "name"; readonly value: string } | { readonly kind: "other" };

export type ContentOp = {
  /** The operator: "re", "f", "Tj", "Do"; "BI" for a whole inline image, BI to EI. */
  readonly op: string;
  readonly args: readonly ContentArg[];
  /** From its first operand (or the operator when it has none) to the end of the operator. */
  readonly start: number;
  readonly end: number;
};

export function latin1Text(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
}

export function latin1Bytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}

const SPACE = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const DELIM = new Set("()<>[]{}/%".split("").map((ch) => ch.charCodeAt(0)));

function isSpace(code: number): boolean {
  return SPACE.has(code);
}

/** The end of a literal string that opens at `at`: nested parentheses balance, a backslash escapes the next byte. */
function stringEnd(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\") i += 1;
    else if (ch === "(") depth += 1;
    else if (ch === ")" && --depth === 0) return i + 1;
  }
  return text.length;
}

/** The end of an array or dictionary that opens at `at`, skipping the strings inside it. */
function nestedEnd(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; ) {
    const ch = text[i];
    if (ch === "(") { i = stringEnd(text, i); continue; }
    if (ch === "[" || (ch === "<" && text[i + 1] === "<")) { depth += 1; i += ch === "[" ? 1 : 2; continue; }
    if (ch === "]" || (ch === ">" && text[i + 1] === ">")) { depth -= 1; i += ch === "]" ? 1 : 2; if (depth === 0) return i; continue; }
    if (ch === "<") { const close = text.indexOf(">", i); i = close < 0 ? text.length : close + 1; continue; }
    if (ch === "%") { while (i < text.length && text[i] !== "\n" && text[i] !== "\r") i += 1; continue; }
    i += 1;
  }
  return text.length;
}

/** The end of an inline image's data: past the "EI" that stands alone after the ID. */
function inlineImageEnd(text: string, at: number): number {
  const id = text.indexOf("ID", at);
  if (id < 0) return text.length;
  let i = id + 3;
  while (i < text.length) {
    const ei = text.indexOf("EI", i);
    if (ei < 0) return text.length;
    const before = text.charCodeAt(ei - 1);
    const after = ei + 2 >= text.length ? 0x20 : text.charCodeAt(ei + 2);
    if (isSpace(before) && (isSpace(after) || DELIM.has(after))) return ei + 2;
    i = ei + 2;
  }
  return text.length;
}

/** Every operator in the stream, in order. A stream that ends with loose operands leaves them out. */
export function contentOps(text: string): ContentOp[] {
  const ops: ContentOp[] = [];
  let args: ContentArg[] = [];
  let first = -1;
  let i = 0;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (isSpace(code)) { i += 1; continue; }
    const ch = text[i]!;
    if (ch === "%") { while (i < text.length && text[i] !== "\n" && text[i] !== "\r") i += 1; continue; }
    const at = i;
    if (ch === "(") { i = stringEnd(text, i); args.push({ kind: "other" }); }
    else if (ch === "[" || (ch === "<" && text[i + 1] === "<")) { i = nestedEnd(text, i); args.push({ kind: "other" }); }
    else if (ch === "<") { const close = text.indexOf(">", i); i = close < 0 ? text.length : close + 1; args.push({ kind: "other" }); }
    else if (ch === "/") {
      i += 1;
      while (i < text.length && !isSpace(text.charCodeAt(i)) && !DELIM.has(text.charCodeAt(i))) i += 1;
      args.push({ kind: "name", value: text.slice(at + 1, i) });
    } else if (ch === ")" || ch === "]" || ch === ">" || ch === "{" || ch === "}") { i += 1; continue; }
    else {
      while (i < text.length && !isSpace(text.charCodeAt(i)) && !DELIM.has(text.charCodeAt(i))) i += 1;
      const word = text.slice(at, i);
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) args.push({ kind: "num", value: Number(word) });
      else if (word === "true" || word === "false" || word === "null") args.push({ kind: "other" });
      else {
        if (word === "BI") i = inlineImageEnd(text, i);
        ops.push({ op: word, args, start: first < 0 ? at : first, end: i });
        args = [];
        first = -1;
        continue;
      }
    }
    if (first < 0) first = at;
  }
  return ops;
}
