import type { FigureLook } from "./figure-look.ts";
import type { TypicalImage } from "./typicals.ts";
import type { SymbolKey, SymbolStyle } from "./plan-symbols.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { CONTENT_LEFT_PT, sheetIn } from "./paper-tokens.ts";

/** Front Sheets draw inside this inset from the frame (front-layout.ts): the one left edge schedule pages share (UI audit 4). */
export const FRONT_PAD_IN = sheetIn(CONTENT_LEFT_PT);

/**
 * A front Sheet's drawing as plain items in Viewport inches, like the detail
 * Sheets' (detail-layout.ts): the desk paints them as SVG and the Issue writes
 * them to the PDF, so screen and paper agree line for line. A `hint` is a
 * screen-only line that tells him what fills an empty part; paper never gets it.
 */
export type FrontItem =
  | { readonly kind: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly bold: boolean; readonly anchor: "start" | "middle" | "end"; readonly flip?: string }
  | { readonly kind: "hint"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly anchor?: "start" | "middle"; /** The field a double-click on the hint opens (page-sources.ts `coverFieldOf`'s names). */ readonly field?: string }
  /** A screen-only dashed box that marks where a missing part goes (the cover's picture); paper never gets it. */
  | { readonly kind: "slot"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly field: string; readonly tip: string }
  | { readonly kind: "rule"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly weight: number }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  | { readonly kind: "circle"; readonly cx: number; readonly cy: number; readonly r: number }
  /** A closed outline: a revision cloud's scallops or a delta's triangle. */
  | { readonly kind: "ring"; readonly points: readonly { readonly x: number; readonly y: number }[]; readonly weight: number; /** A tint inside the ring: a color and how much of it shows over the paper. */ readonly fill?: { readonly color: string; readonly alpha: number } }
  | { readonly kind: "figure"; readonly customArt?: import("./custom-symbol.ts").CustomArt; readonly figure: SymbolKey; readonly style?: SymbolStyle; readonly cx: number; readonly cy: number; readonly size: number; readonly flip?: string; /** Drawn as a Device of that status draws on the plan: existing in screened gray, demolition dashed too (print-figures.ts). */ readonly look?: FigureLook }
  | { readonly kind: "logo"; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  /** The cover's picture (Calvary gap 15), fitted in its box. */
  | { readonly kind: "picture"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly image: TypicalImage; /** The firm's logo, which has no picture place of its own to open. */ readonly mark?: true; /** Degrees clockwise the picture turns to fill its box (a phone photo stored on its side). */ readonly turn?: PhotoTurn };

export type PhotoTurn = 90 | 180 | 270;

export const THIN = 0.01;
export const HEAVY = 0.025;

export function widthOf(text: string, sizePt: number, bold: boolean): number {
  return bold ? boldWidthIn(text, sizePt) : regularWidthIn(text, sizePt);
}

export function lineIn(sizePt: number, leading = 1.3): number {
  return (sizePt / 72) * leading;
}

export function text(x: number, y: number, value: string, sizePt: number, bold = false, anchor: "start" | "middle" | "end" = "start"): FrontItem {
  return { kind: "text", x, y, text: value, sizePt, bold, anchor };
}

export function rule(x1: number, y1: number, x2: number, y2: number, weight = THIN): FrontItem {
  return { kind: "rule", x1, y1, x2, y2, weight };
}

/**
 * A word wider than the line, broken where it must: a part number such as
 * "24130091000" runs on to the next line whole, never cut to "2413009..."
 * (Schneider fidelity audit, the Legend's A1).
 */
function breakWord(word: string, maxIn: number, sizePt: number, bold: boolean): string[] {
  if (widthOf(word, sizePt, bold) <= maxIn) return [word];
  const out: string[] = [];
  let piece = "";
  for (const ch of word) {
    if (piece && widthOf(piece + ch, sizePt, bold) > maxIn) {
      out.push(piece);
      piece = "";
    }
    piece += ch;
  }
  if (piece) out.push(piece);
  return out;
}

/** Words wrapped at spaces to `maxIn`; a word wider than the line breaks across lines. */
export function wrap(value: string, maxIn: number, sizePt: number, bold = false): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/).filter(Boolean).flatMap((one) => breakWord(one, maxIn, sizePt, bold))) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && widthOf(candidate, sizePt, bold) > maxIn) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.map((item) => clip(item, maxIn, sizePt, bold));
}

/** The text cut with "..." so it fits `maxIn`. */
export function clip(value: string, maxIn: number, sizePt: number, bold = false): string {
  if (widthOf(value, sizePt, bold) <= maxIn) return value;
  let cut = value;
  while (cut.length > 1 && widthOf(`${cut}...`, sizePt, bold) > maxIn) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

/**
 * A name fitted to `maxIn`: when it runs long, a closing "(...)" goes first
 * ("Door Contact (Door Position Switch)" reads "Door Contact", the word
 * Schneider's legends use), and only then is it cut with "...".
 */
export function fitName(value: string, maxIn: number, sizePt: number, bold = false): string {
  if (widthOf(value, sizePt, bold) <= maxIn) return value;
  const short = value.replace(/\s*\([^()]*\)$/, "");
  return clip(short || value, maxIn, sizePt, bold);
}

/** A bold section heading with a heavy rule under it, Schneider's Legend style. Returns the y below it. */
export function heading(out: FrontItem[], x: number, y: number, w: number, value: string, sizePt: number): number {
  out.push(text(x, y + sizePt / 72, value, sizePt, true));
  const under = y + lineIn(sizePt, 1.45);
  out.push(rule(x, under, x + w, under, HEAVY));
  return under + 0.18;
}

export type Column = { readonly label: string; readonly w: number; readonly align?: "start" | "middle" };

/**
 * A ruled table: a header row and one row per entry, cells clipped to their
 * column, a box around every cell. Returns the y under the last row.
 */
/**
 * `wrapPad`: more height (inches) for a body row whose words wrap, its words centered from cap top to descender, so the
 * last line stands as clear of the rule under it as the first does of the rule over it (the Pending RFI Log, blind test 01 round 5, bug 2). Without it a wrapped row's last
 * line sits on that rule.
 */
export function table(out: FrontItem[], input: { x: number; y: number; columns: readonly Column[]; rows: readonly (readonly string[])[]; sizePt: number; rowH: number; headH?: number; wrapPad?: number }): number {
  const { x, columns, sizePt, rowH } = input;
  const headH = input.headH ?? rowH;
  const pad = 0.08;
  let y = input.y;
  const cells = (values: readonly string[], minH: number, bold: boolean, header = false): void => {
    // A long cell wraps onto more lines and the whole row grows with it, as Excel's wrap does.
    const lines = columns.map((column, index) => wrap(values[index] ?? "", column.w - pad * 2, sizePt, bold));
    const most = Math.max(1, ...lines.map((cell) => cell.length));
    const step = lineIn(sizePt, 1.2);
    const h = Math.max(minH, minH + (most - 1) * step) + (most > 1 && !header ? input.wrapPad ?? 0 : 0);
    let left = x;
    columns.forEach((column, index) => {
      out.push({ kind: "box", x: left, y, w: column.w, h });
      const cell = lines[index]!;
      // A padded wrapped row centers its words from cap top to descender, so its last line clears the rule as its first does.
      const lift = most > 1 && !header && input.wrapPad ? 0.255 : 0.35;
      const top = y + h / 2 - ((cell.length - 1) * step) / 2 + (sizePt / 72) * lift;
      cell.forEach((value, line) => {
        const base = top + line * step;
        // Header words sit centered over every column, as SE-011's Revision Log and Drawing List set them.
        out.push(column.align === "middle" || header ? text(left + column.w / 2, base, value, sizePt, bold, "middle") : text(left + pad, base, value, sizePt, bold));
      });
      left += column.w;
    });
    y += h;
  };
  if (headH > 0) cells(columns.map((column) => column.label), headH, true, true);
  input.rows.forEach((row) => cells(row, rowH, false));
  return y;
}

/**
 * A revision cloud round a box: half-circle scallops about `chord` inches
 * across, bulging out, meeting in cusps on the box's edge, as a hand-drawn
 * AutoCAD REVCLOUD does.
 */
export function cloud(x: number, y: number, w: number, h: number, weight = THIN * 1.6, chord = 0.22): FrontItem {
  const corners = [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  const points: { x: number; y: number }[] = [];
  corners.forEach((from, side) => {
    const to = corners[(side + 1) % 4]!;
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    const count = Math.max(1, Math.round(len / chord));
    const ux = (to.x - from.x) / len;
    const uy = (to.y - from.y) / len;
    // Clockwise in y-down screen space, so the outward normal is (uy, -ux).
    const nx = uy;
    const ny = -ux;
    const r = len / count / 2;
    for (let i = 0; i < count; i += 1) {
      const mid = (i + 0.5) * 2 * r;
      for (let step = 0; step < 8; step += 1) {
        const angle = Math.PI - (Math.PI * step) / 8;
        const along = mid + r * Math.cos(angle);
        const out = r * Math.sin(angle);
        points.push({ x: from.x + ux * along + nx * out, y: from.y + uy * along + ny * out });
      }
    }
  });
  return { kind: "ring", points, weight };
}

/** The revision delta: a triangle `size` tall with the number inside, as Schneider tags a cloud. */
export function delta(out: FrontItem[], cx: number, bottom: number, size: number, label: string): void {
  const half = size / Math.sqrt(3);
  out.push({ kind: "ring", points: [{ x: cx, y: bottom - size }, { x: cx + half, y: bottom }, { x: cx - half, y: bottom }], weight: THIN * 1.4 });
  const pt = Math.max(6, size * 72 * 0.42);
  out.push(text(cx, bottom - size * 0.18, label, pt, false, "middle"));
}
