/**
 * Takes the words a crop hides out of a PDF page's content, so a reader's Find does not land on text
 * nobody can see: a cropped architect's sheet kept its whole title block in the issued set's text layer
 * (Rahway Franklin gap 11).
 *
 * It is careful before it is thorough. Only text-showing operators go (Tj, TJ, ' and "), and only when
 * the whole run of them between two moves of the text position lies outside `keep`, by a reach that
 * overstates every font. Every other byte stays as it was. Anything the reader does not know for sure
 * (an inline image, a broken string, an operand it cannot read) gives null, and the page prints whole.
 * Words inside a nested Form XObject are left alone.
 */

export type KeepBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

type Matrix = readonly [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
/** `a` then `b`: a point goes through `a` first. */
const mul = (a: Matrix, b: Matrix): Matrix => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

/** A number as a content stream takes it: no exponent. */
const plain = (value: number): string => value.toFixed(6).replace(/\.?0+$/, "") || "0";

type Token = { readonly kind: "number" | "string" | "name" | "array" | "dict" | "op"; readonly start: number; readonly end: number; readonly value?: number; readonly op?: string; readonly glyphs?: number; readonly kern?: number };

const WHITE = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);

/** No glyph of a sane font is wider than this many ems; two-byte codes are counted a byte each, which only adds. */
const EM_REACH = 1.3;
/** Points kept clear around the crop, so a letter that touches the edge stays. */
const EDGE_PT = 2;

class Reader {
  at = 0;
  readonly bytes: Uint8Array;
  // No parameter property: Node runs this file with its types stripped (the command line and the site build).
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  private skip(): void {
    const b = this.bytes;
    for (;;) {
      while (this.at < b.length && WHITE.has(b[this.at]!)) this.at += 1;
      if (b[this.at] !== 37) return;
      while (this.at < b.length && b[this.at] !== 10 && b[this.at] !== 13) this.at += 1;
    }
  }

  /** The next token, null at the end. Throws on anything malformed. */
  next(): Token | null {
    this.skip();
    const b = this.bytes;
    const start = this.at;
    if (start >= b.length) return null;
    const c = b[start]!;
    if (c === 40) {
      const glyphs = this.literal();
      return { kind: "string", start, end: this.at, glyphs };
    }
    if (c === 60 && b[start + 1] !== 60) {
      let digits = 0;
      this.at += 1;
      while (this.at < b.length && b[this.at] !== 62) {
        if (!WHITE.has(b[this.at]!)) digits += 1;
        this.at += 1;
      }
      if (this.at >= b.length) throw new Error("hex string");
      this.at += 1;
      return { kind: "string", start, end: this.at, glyphs: Math.ceil(digits / 2) };
    }
    if (c === 60) {
      this.at += 2;
      for (;;) {
        this.skip();
        if (this.at >= b.length) throw new Error("dict");
        if (b[this.at] === 62 && b[this.at + 1] === 62) break;
        if (!this.next()) throw new Error("dict");
      }
      this.at += 2;
      return { kind: "dict", start, end: this.at };
    }
    if (c === 91) {
      this.at += 1;
      let glyphs = 0;
      let kern = 0;
      for (;;) {
        this.skip();
        if (this.at >= b.length) throw new Error("array");
        if (b[this.at] === 93) break;
        const item = this.next();
        if (!item) throw new Error("array");
        if (item.kind === "string") glyphs += item.glyphs ?? 0;
        if (item.kind === "number") kern += Math.abs(item.value ?? 0);
      }
      this.at += 1;
      return { kind: "array", start, end: this.at, glyphs, kern };
    }
    if (c === 47) {
      this.at += 1;
      while (this.at < b.length && !WHITE.has(b[this.at]!) && !DELIM.has(b[this.at]!)) this.at += 1;
      return { kind: "name", start, end: this.at };
    }
    if (c === 41 || c === 62 || c === 93 || c === 123 || c === 125) throw new Error("delimiter");
    while (this.at < b.length && !WHITE.has(b[this.at]!) && !DELIM.has(b[this.at]!)) this.at += 1;
    const word = String.fromCharCode(...b.subarray(start, this.at));
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) return { kind: "number", start, end: this.at, value: Number(word) };
    return { kind: "op", start, end: this.at, op: word };
  }

  /** Reads a ( ) string from its opening bracket and gives its length in bytes. */
  private literal(): number {
    const b = this.bytes;
    let depth = 0;
    let count = 0;
    for (; this.at < b.length; this.at += 1) {
      const c = b[this.at]!;
      if (c === 92) {
        const n = b[this.at + 1]!;
        if (n >= 48 && n <= 55) {
          // Up to three octal digits are one byte.
          let more = 1;
          while (more < 3 && b[this.at + 1 + more]! >= 48 && b[this.at + 1 + more]! <= 55) more += 1;
          this.at += more;
          count += 1;
        } else if (n === 10 || n === 13) {
          this.at += n === 13 && b[this.at + 2] === 10 ? 2 : 1;
        } else {
          this.at += 1;
          count += 1;
        }
      } else if (c === 40) {
        depth += 1;
        if (depth > 1) count += 1;
      } else if (c === 41) {
        depth -= 1;
        if (depth === 0) {
          this.at += 1;
          return count;
        }
        count += 1;
      } else {
        count += 1;
      }
    }
    throw new Error("string");
  }
}

/** One text-showing operator: its bytes, what replaces them, and how far its words can reach along the line (text space). */
type Show = { readonly start: number; readonly end: number; readonly put: string; readonly reach: number; readonly tall: number };

/**
 * The content with every wholly hidden run of words taken out, the same bytes when there is none, or
 * null when it could not be read for sure. `keep` is in the content's own space (the page's user space).
 */
export function dropTextOutside(bytes: Uint8Array, keep: KeepBox): Uint8Array | null {
  const cuts: { start: number; end: number; put: string }[] = [];
  try {
    const reader = new Reader(bytes);
    let ctm: Matrix = IDENTITY;
    const stack: Matrix[] = [];
    let tm: Matrix = IDENTITY;
    let tlm: Matrix = IDENTITY;
    let size = 0;
    let leading = 0;
    let charSpace = 0;
    let wordSpace = 0;
    let stretch = 1;
    let inText = false;
    // The shows since the text position was last set: they share one line, so they stay or go together.
    let run: Show[] = [];
    let runAt: Matrix = IDENTITY;
    const close = (): void => {
      if (run.length === 0) return;
      const m = mul(runAt, ctm);
      // How far the line can run in text space, and how tall a letter can stand, both overstated.
      const reach = run.reduce((sum, show) => sum + show.reach, 0);
      const tall = Math.max(...run.map((show) => show.tall));
      const corners = [[-reach, -tall], [reach, -tall], [reach, tall], [-reach, tall]].map(([x, y]) => [x! * m[0] + y! * m[2] + m[4], x! * m[1] + y! * m[3] + m[5]] as const);
      const xs = corners.map((p) => p[0]);
      const ys = corners.map((p) => p[1]);
      const out = Math.max(...xs) < keep.x0 - EDGE_PT || Math.min(...xs) > keep.x1 + EDGE_PT || Math.max(...ys) < keep.y0 - EDGE_PT || Math.min(...ys) > keep.y1 + EDGE_PT;
      if (out && [...xs, ...ys].every(Number.isFinite)) for (const show of run) cuts.push({ start: show.start, end: show.end, put: show.put });
      run = [];
    };
    let blind = false;
    let rise = 0;
    /** The graphics state changed mid-line: the line so far stays, and so does the rest of it. */
    const giveUp = (): void => {
      if (inText) {
        run = [];
        blind = true;
      }
    };
    const moveTo = (next: Matrix): void => {
      close();
      blind = false;
      tlm = next;
      tm = next;
    };
    let operands: Token[] = [];
    const num = (i: number): number => {
      const token = operands[operands.length + i];
      if (!token || token.kind !== "number") throw new Error("operand");
      return token.value!;
    };
    for (let token = reader.next(); token; token = reader.next()) {
      if (token.kind !== "op") {
        operands.push(token);
        continue;
      }
      const first = operands[0]?.start ?? token.start;
      const show = (glyphs: number, kern: number, put: string): void => {
        if (!inText) throw new Error("text outside BT");
        // After a q, Q or cm inside the text the place is not known again until the next move.
        if (blind) return;
        if (run.length === 0) runAt = tm;
        const reach = (glyphs * (Math.abs(size) * EM_REACH + Math.abs(charSpace) + Math.abs(wordSpace)) + (kern / 1000) * Math.abs(size)) * Math.max(1, Math.abs(stretch));
        run.push({ start: first, end: token!.end, put, reach, tall: Math.abs(size) * 1.5 + Math.abs(rise) });
      };
      switch (token.op) {
        case "q":
          giveUp();
          stack.push(ctm);
          break;
        case "Q":
          giveUp();
          ctm = stack.pop() ?? ctm;
          break;
        case "cm":
          giveUp();
          ctm = mul([num(-6), num(-5), num(-4), num(-3), num(-2), num(-1)], ctm);
          break;
        case "BT":
          close();
          inText = true;
          blind = false;
          tm = IDENTITY;
          tlm = IDENTITY;
          break;
        case "ET":
          close();
          inText = false;
          break;
        case "Tf":
          size = num(-1);
          break;
        case "Ts":
          rise = num(-1);
          break;
        case "TL":
          leading = num(-1);
          break;
        case "Tc":
          charSpace = num(-1);
          break;
        case "Tw":
          wordSpace = num(-1);
          break;
        case "Tz":
          stretch = num(-1) / 100;
          break;
        case "Td":
          moveTo(mul([1, 0, 0, 1, num(-2), num(-1)], tlm));
          break;
        case "TD":
          leading = -num(-1);
          moveTo(mul([1, 0, 0, 1, num(-2), num(-1)], tlm));
          break;
        case "Tm":
          moveTo([num(-6), num(-5), num(-4), num(-3), num(-2), num(-1)]);
          break;
        case "T*":
          moveTo(mul([1, 0, 0, 1, 0, -leading], tlm));
          break;
        case "Tj": {
          const text = operands.at(-1);
          if (text?.kind !== "string") throw new Error("Tj");
          show(text.glyphs ?? 0, 0, " ");
          break;
        }
        case "TJ": {
          const text = operands.at(-1);
          if (text?.kind !== "array") throw new Error("TJ");
          show(text.glyphs ?? 0, text.kern ?? 0, " ");
          break;
        }
        case "'": {
          const text = operands.at(-1);
          if (text?.kind !== "string") throw new Error("'");
          moveTo(mul([1, 0, 0, 1, 0, -leading], tlm));
          // The move to the next line stays; only the words go.
          show(text.glyphs ?? 0, 0, " T* ");
          break;
        }
        case '"': {
          const text = operands.at(-1);
          if (text?.kind !== "string") throw new Error('"');
          wordSpace = num(-3);
          charSpace = num(-2);
          moveTo(mul([1, 0, 0, 1, 0, -leading], tlm));
          show(text.glyphs ?? 0, 0, ` ${plain(wordSpace)} Tw ${plain(charSpace)} Tc T* `);
          break;
        }
        case "BI":
          // An inline image holds raw bytes this reader would have to trust a guess to step over.
          return null;
        default:
          break;
      }
      operands = [];
    }
    close();
    if (inText || operands.length > 0) return null;
  } catch {
    return null;
  }
  if (cuts.length === 0) return bytes;
  cuts.sort((a, b) => a.start - b.start);
  const parts: Uint8Array[] = [];
  let from = 0;
  let total = 0;
  const push = (part: Uint8Array): void => {
    parts.push(part);
    total += part.length;
  };
  for (const cut of cuts) {
    if (cut.start < from) return null;
    push(bytes.subarray(from, cut.start));
    push(Uint8Array.from(cut.put, (ch) => ch.charCodeAt(0)));
    from = cut.end;
  }
  push(bytes.subarray(from));
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
