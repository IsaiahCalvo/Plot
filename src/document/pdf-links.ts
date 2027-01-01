import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRef, type PDFDocument } from "pdf-lib";
import { regularWidthIn } from "./print-text.ts";

/**
 * Links in the issued PDF: wherever a page's text names another Sheet of the
 * set ("See C01", "A8 (L01)", a Drawing List row), a click goes to that Sheet.
 *
 * Schneider's SE-011 has none (its 493 annotations are all revision clouds),
 * so a reviewer pages by hand from a Point Schedule's "A1 (SEC-L01)" to the
 * detail. Owner standards ask for bookmarked, searchable sets (UCLA Capital
 * Programs drawing submittal guidelines 2022), and a linked set is what
 * Bluebeam's Batch Link makes of a paper one. The links draw nothing: the
 * print does not change.
 */

export type SheetLink = {
  /** The link's box on the page, in points: left, bottom, right, top. */
  readonly rect: readonly [number, number, number, number];
  /** The page it opens, counted from 0. */
  readonly target: number;
};

type Matrix = readonly [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `a` then `b`, as PDF's `cm` joins them: a point goes through `a` first. */
function join(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
  ];
}

function through(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

type Token = { readonly kind: "number"; readonly value: number } | { readonly kind: "string"; readonly value: string } | { readonly kind: "name" | "op" | "other"; readonly value: string };

const SPACE = /[\x00\t\n\f\r ]/;
const DELIMITER = /[\x00\t\n\f\r ()<>[\]{}/%]/;

/** The tokens of a page's operators. Strings come back decoded (WinAnsi, one char a byte). */
function* tokens(source: string): Generator<Token> {
  let i = 0;
  const length = source.length;
  while (i < length) {
    const ch = source[i]!;
    if (SPACE.test(ch)) {
      i += 1;
    } else if (ch === "%") {
      while (i < length && source[i] !== "\n" && source[i] !== "\r") i += 1;
    } else if (ch === "(") {
      let depth = 1;
      let out = "";
      i += 1;
      while (i < length && depth > 0) {
        const c = source[i]!;
        if (c === "\\") {
          const next = source[i + 1] ?? "";
          const octal = /^[0-7]{1,3}/.exec(source.slice(i + 1, i + 4));
          if (octal) {
            out += String.fromCharCode(parseInt(octal[0], 8) & 0xff);
            i += 1 + octal[0].length;
          } else {
            out += next === "n" ? "\n" : next === "r" ? "\r" : next === "t" ? "\t" : next === "\n" ? "" : next;
            i += 2;
          }
        } else {
          if (c === "(") depth += 1;
          if (c === ")") depth -= 1;
          if (depth > 0) out += c;
          i += 1;
        }
      }
      yield { kind: "string", value: out };
    } else if (ch === "<" && source[i + 1] !== "<") {
      // A hex string: an embedded face's glyph numbers, which name no Sheet.
      const end = source.indexOf(">", i);
      i = end < 0 ? length : end + 1;
      yield { kind: "other", value: "<>" };
    } else if (ch === "[" || ch === "]" || ch === "{" || ch === "}") {
      i += 1;
      yield { kind: "other", value: ch };
    } else if (ch === "<" || ch === ">") {
      i += 2;
      yield { kind: "other", value: ch + ch };
    } else if (ch === ")") {
      i += 1;
    } else {
      let end = ch === "/" ? i + 1 : i;
      while (end < length && !DELIMITER.test(source[end]!)) end += 1;
      const word = source.slice(i, end);
      i = Math.max(end, i + 1);
      if (ch === "/") yield { kind: "name", value: word.slice(1) };
      else if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) yield { kind: "number", value: Number(word) };
      else yield { kind: "op", value: word };
    }
  }
}

/** One run of text as the page shows it: its words and the matrix that carries text space to the page. */
type Run = { readonly text: string; readonly sizePt: number; readonly stretch: number; readonly narrow: boolean; readonly at: Matrix };

/** Every text run in a one-byte face, with where it lands. Halo runs (under the ink) are left out. */
function textRuns(operators: string): Run[] {
  const runs: Run[] = [];
  const stack: Matrix[] = [];
  let ctm: Matrix = IDENTITY;
  let textMatrix: Matrix = IDENTITY;
  let lineMatrix: Matrix = IDENTITY;
  let font = "";
  let sizePt = 0;
  let stretch = 1;
  let leading = 0;
  let mode = 0;
  let operands: Token[] = [];
  const number = (index: number): number => {
    const token = operands[index];
    return token?.kind === "number" ? token.value : 0;
  };
  const show = (text: string): void => {
    // Mode 1 is the white halo under a tag, mode 3 draws nothing; H faces are the halo's own.
    // An embedded face (PF0 and on, the details and panel schedules) holds the same one-byte codes; PH is its halo twin.
    const run = { text, sizePt, stretch, narrow: font === "ArialNarrow", at: join(textMatrix, ctm) };
    const shown = text.trim() !== "" && sizePt > 0 && mode !== 1 && mode !== 3 && !/^(H\d|PH)/.test(font);
    if (shown) runs.push(run);
    // The next string of the same line starts where this one ends.
    if (sizePt > 0) textMatrix = join([1, 0, 0, 1, widthPt(run, text), 0], textMatrix);
  };
  for (const token of tokens(operators)) {
    if (token.kind !== "op") {
      operands.push(token);
      continue;
    }
    switch (token.value) {
      case "q":
        stack.push(ctm);
        break;
      case "Q":
        ctm = stack.pop() ?? ctm;
        break;
      case "cm":
        if (operands.length >= 6) ctm = join([number(0), number(1), number(2), number(3), number(4), number(5)], ctm);
        break;
      case "BT":
        textMatrix = IDENTITY;
        lineMatrix = IDENTITY;
        mode = 0;
        break;
      case "Tf":
        font = operands[0]?.kind === "name" ? operands[0].value : "";
        sizePt = number(1);
        break;
      case "Tz":
        stretch = number(0) / 100;
        break;
      case "TL":
        leading = number(0);
        break;
      case "Tr":
        mode = number(0);
        break;
      case "Td":
      case "TD":
        if (token.value === "TD") leading = -number(1);
        lineMatrix = join([1, 0, 0, 1, number(0), number(1)], lineMatrix);
        textMatrix = lineMatrix;
        break;
      case "Tm":
        if (operands.length >= 6) lineMatrix = [number(0), number(1), number(2), number(3), number(4), number(5)];
        textMatrix = lineMatrix;
        break;
      case "T*":
        lineMatrix = join([1, 0, 0, 1, 0, -leading], lineMatrix);
        textMatrix = lineMatrix;
        break;
      case "Tj":
        if (operands[0]?.kind === "string") show(operands[0].value);
        break;
      case "TJ":
        show(operands.filter((item): item is Token & { kind: "string" } => item.kind === "string").map((item) => item.value).join(""));
        break;
      default:
        break;
    }
    operands = [];
  }
  return runs;
}

function widthPt(run: Run, text: string): number {
  return regularWidthIn(text, run.sizePt) * 72 * run.stretch * (run.narrow ? 0.82 : 1);
}

/** One shown run for a check of an issued page: its words, its height on the page (points) and where it starts. */
/** `sizePt` is the glyph height: the font size through the page's vertical scale. A word pressed narrower (Tz, or a text matrix narrower than tall) keeps its height, so it reads the same here as in pdf.js; `stretch` says how far it is pressed. */
export type PageText = { readonly text: string; readonly sizePt: number; readonly stretch: number; readonly x: number; readonly y: number };

/** Every text run a page shows, at the size it prints (the page's own scale folded in). */
export function pageTexts(operators: string): PageText[] {
  return textRuns(operators).map((run) => {
    const [x, y] = through(run.at, 0, 0);
    const tall = Math.hypot(run.at[2], run.at[3]);
    const wide = Math.hypot(run.at[0], run.at[1]) * run.stretch;
    return { text: run.text, sizePt: run.sizePt * tall, stretch: tall > 0 ? wide / tall : 1, x, y };
  });
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The links on one page: each place its text names another Sheet's number,
 * whole (never the "B01" inside "CB01" or "B011"). The page's own number
 * links nowhere. A number two Sheets share links nowhere either.
 */
export function sheetLinksOf(operators: string, labels: readonly string[], ownIndex: number, codes: ReadonlyMap<string, string> = new Map()): SheetLink[] {
  const targets = new Map<string, number>();
  const twice = new Set<string>();
  labels.forEach((label, index) => {
    const key = label.trim();
    // A page number alone ("7") is no Sheet number: it would match any 7 in a table.
    if (!key || /^\d+$/.test(key)) return;
    if (targets.has(key)) twice.add(key);
    else targets.set(key, index);
  });
  for (const key of twice) targets.delete(key);
  const own = labels[ownIndex]?.trim();
  if (own) targets.delete(own);
  // A code that stands for a Sheet ("A6", the door detail on L01): linked only where it is a run's whole text,
  // a schedule cell or a bubble's half, since the same letters turn up inside part numbers.
  const whole = new Map<string, number>();
  for (const [code, label] of codes) {
    const index = labels.findIndex((item) => item.trim() === label.trim());
    if (code.trim() && index >= 0 && index !== ownIndex && !twice.has(label.trim())) whole.set(code.trim(), index);
  }
  if (targets.size === 0 && whole.size === 0) return [];
  const pattern = targets.size === 0 ? /(?!)/g : new RegExp(`(?<![A-Za-z0-9])(${[...targets.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|")})(?![A-Za-z0-9])`, "g");
  const links: SheetLink[] = [];
  for (const run of textRuns(operators)) {
    const cell = whole.get(run.text.trim());
    const found: { index: number; text: string; target: number }[] = cell === undefined ? [] : [{ index: run.text.indexOf(run.text.trim()), text: run.text.trim(), target: cell }];
    for (const match of run.text.matchAll(pattern)) found.push({ index: match.index, text: match[0], target: targets.get(match[0])! });
    for (const match of found) {
      const x0 = widthPt(run, run.text.slice(0, match.index));
      const x1 = x0 + widthPt(run, match.text);
      // A little room each side and the face's rise and fall, so the box is easy to hit. In the run's own units: a detail's text is sized in inches.
      const pad = 0.1 * run.sizePt;
      const corners = [through(run.at, x0 - pad, -0.25 * run.sizePt), through(run.at, x1 + pad, -0.25 * run.sizePt), through(run.at, x0 - pad, 0.85 * run.sizePt), through(run.at, x1 + pad, 0.85 * run.sizePt)];
      const xs = corners.map((corner) => corner[0]);
      const ys = corners.map((corner) => corner[1]);
      const rect: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      if (rect.every(Number.isFinite) && rect[2] - rect[0] > 0.5 && rect[3] - rect[1] > 0.5) links.push({ rect, target: match.target });
    }
  }
  return links;
}

export const round = (value: number): number => Math.round(value * 100) / 100;

/** Where the page left a named point for a Note or a Hyperlink (pdf-mark-annots.ts), with its box in page points. */
export function markSpots(operators: string): { readonly id: string; readonly rect: [number, number, number, number] }[] {
  const out: { id: string; rect: [number, number, number, number] }[] = [];
  const stack: Matrix[] = [];
  let ctm: Matrix = IDENTITY;
  let operands: Token[] = [];
  for (const token of tokens(operators)) {
    if (token.kind !== "op") {
      operands.push(token);
      continue;
    }
    const numbers = operands.flatMap((item) => (item.kind === "number" ? [item.value] : []));
    if (token.value === "q") stack.push(ctm);
    else if (token.value === "Q") ctm = stack.pop() ?? ctm;
    else if (token.value === "cm" && numbers.length >= 6) ctm = join(numbers.slice(-6) as unknown as Matrix, ctm);
    else if (token.value === "DP" && operands[0]?.kind === "name" && operands[0].value === "PlotMark") {
      const id = operands.find((item) => item.kind === "string")?.value;
      const [x0, y0, x1, y1] = numbers;
      if (typeof id === "string" && y1 !== undefined) {
        const a = through(ctm, x0!, y0!);
        const b = through(ctm, x1!, y1);
        out.push({ id, rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] });
      }
    }
    operands = [];
  }
  return out;
}

/** Writes each page's links as Link annotations that open the Sheet whole, with no border drawn. */
export function writeSheetLinks(doc: PDFDocument, operators: readonly string[], labels: readonly string[], codes: ReadonlyMap<string, string> = new Map()): void {
  const pages = doc.getPages();
  const context = doc.context;
  operators.forEach((content, index) => {
    const page = pages[index];
    if (!page) return;
    const refs: PDFRef[] = [];
    for (const link of sheetLinksOf(content, labels, index, codes)) {
      const target = pages[link.target];
      if (!target) continue;
      refs.push(context.register(context.obj({ Type: "Annot", Subtype: "Link", Rect: link.rect.map(round), Border: [0, 0, 0], H: "I", Dest: [target.ref, PDFName.of("Fit")] })));
    }
    if (refs.length > 0) page.node.set(PDFName.of("Annots"), context.obj(refs));
  });
}

/** Moves every annotation's box through a page transform (half size, Arch D), so links stay on their words. */
export function scaleAnnotations(doc: PDFDocument, at: { readonly scale: number; readonly tx: number; readonly ty: number }): void {
  for (const page of doc.getPages()) {
    const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i += 1) {
      const annot = annots.lookupMaybe(i, PDFDict);
      const rect = annot?.lookupMaybe(PDFName.of("Rect"), PDFArray);
      if (!annot || !rect || rect.size() !== 4) continue;
      const value = (index: number): number => rect.lookupMaybe(index, PDFNumber)?.asNumber() ?? 0;
      annot.set(PDFName.of("Rect"), doc.context.obj([round(value(0) * at.scale + at.tx), round(value(1) * at.scale + at.ty), round(value(2) * at.scale + at.tx), round(value(3) * at.scale + at.ty)]));
      // A link to an area names it in points too: [page /FitR left bottom right top].
      const dest = annot.lookupMaybe(PDFName.of("Dest"), PDFArray);
      if (dest?.size() !== 6) continue;
      for (let part = 2; part < 6; part += 1) dest.set(part, PDFNumber.of(round((dest.lookupMaybe(part, PDFNumber)?.asNumber() ?? 0) * at.scale + (part % 2 === 0 ? at.tx : at.ty))));
    }
  }
}

/** The links a PDF carries, page by page: for tests and for checks of an issued file. */
export function readSheetLinks(doc: PDFDocument): SheetLink[][] {
  const pages = doc.getPages();
  return pages.map((page) => {
    const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    const out: SheetLink[] = [];
    for (let i = 0; i < (annots?.size() ?? 0); i += 1) {
      const annot = annots!.lookupMaybe(i, PDFDict);
      const rect = annot?.lookupMaybe(PDFName.of("Rect"), PDFArray);
      const dest = annot?.lookupMaybe(PDFName.of("Dest"), PDFArray);
      const ref = dest?.get(0);
      const target = ref instanceof PDFRef ? pages.findIndex((item) => item.ref === ref) : -1;
      if (!rect || target < 0) continue;
      const value = (index: number): number => rect.lookupMaybe(index, PDFNumber)?.asNumber() ?? 0;
      out.push({ rect: [value(0), value(1), value(2), value(3)], target });
    }
    return out;
  });
}
