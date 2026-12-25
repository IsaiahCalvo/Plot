import { boldWidthIn, narrowWidthIn } from "../print-text.ts";
import type { SetTable } from "./table.ts";
import { SCHEDULE_TABLE_TOP_IN, SCHEDULE_TITLE_BASELINE_IN, SCHEDULE_TITLE_PT } from "../schedule-title.ts";
import { canvasPt, CONTENT_LEFT_PT, LINE, sheetIn, SPACING, TYPE } from "../paper-tokens.ts";

/**
 * One schedule cut into printed pages, as items in Viewport inches: fills,
 * rules and words. The desk paints these items as SVG and the Issue prints
 * the same items, so the screen and the paper agree (as detail-layout.ts does
 * for Typicals). The header row repeats on every page; a row never splits.
 */

export type ScheduleItem =
  | { readonly kind: "fill"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly color: string }
  | { readonly kind: "rule"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly heavy?: boolean }
  | {
      readonly kind: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly bold: boolean;
      /** Words the desk shows after `text` and paper never prints: " (auto)" on a zone or supply Plot picked. */
      readonly screenTail?: string;
    };

/** Plot's mark on a pick it made ("BP-1-01 Z13 (auto)"): a note to the drafter, shown on the desk and left off the printed page and the issued PDF (Davion walk, Nov 9). */
const SCREEN_TAIL = /(^| )\(auto\)$/;

/** Arial Narrow is Helvetica at 82 % width, as pdf-write.ts sets it. */
const NARROW = 0.82;
/** The drawing area's inset, 0.4 in, the one left edge every schedule page shares (`CONTENT_LEFT_PT`: front, G01, H01, UI audit 4). */
export const PAGE_PAD_IN = sheetIn(CONTENT_LEFT_PT);
/** Schneider's 1.9 pt left padding and a 0.9 pt pad above and below the words, on 11x17 (`paper-tokens.ts`). */
const CELL_PAD_X = sheetIn(SPACING.cellPaddingLeft);
const CELL_PAD_Y = sheetIn(0.9);
/**
 * A row of stacked terminations pads 2.5 pt above and below, as SE-011 I02's
 * 36 pt rows hold four lines of 6.74 pt words: the lines never touch the rules (UI audit 29).
 */
const STACK_PAD_Y = sheetIn(2.5);
/** Line pitch: 1.15 times the type, so a one-line row is Schneider's 11.25 pt at 8.24 pt words. */
const LINE_PITCH = 1.15;
/** Every table rule is Schneider's Excel "thin", 0.75 pt on 11x17, header and edges included. */
export const TABLE_RULE_IN = sheetIn(LINE.tableRule);
/** Where a left-set word starts: the rule's inside edge, then Schneider's padding. */
const LEFT_INSET = CELL_PAD_X + TABLE_RULE_IN / 2;
export const HEADER_FILL = "#b9c5d1";
const ROW_FILL = "#f6f8fa";
const TOTAL_FILL = "#e4eaf0";
export const BAND_FILL = "#f4f4f4";

/** Fewer columns read larger: Schneider's 8.24 pt (G, H schedules) to 13 columns, then 6.74 pt (his I schedules, the floor), on 11x17. In canvas points. */
export function scheduleTypePt(columns: number): number {
  return canvasPt(columns <= 13 ? TYPE.tableGH : TYPE.tableI);
}

function widthIn(text: string, sizePt: number, bold: boolean): number {
  return bold ? boldWidthIn(text, sizePt) : narrowWidthIn(text, sizePt, NARROW);
}

/** Words wrapped to the cell, at spaces, slashes and commas; a word longer than the cell breaks where it must. */
export function wrapCell(text: string, maxIn: number, sizePt: number, bold = false): string[] {
  const key = `${bold ? 1 : 0}|${sizePt}|${maxIn}|${text}`;
  const hit = wrapCache.get(key);
  if (hit) return [...hit];
  const lines = text.split(/\r\n?|\n/).flatMap((line) => wrapCellNow(line, maxIn, sizePt, bold));
  if (wrapCache.size >= WRAP_CACHE_MAX) wrapCache.clear();
  wrapCache.set(key, lines);
  return [...lines];
}

/** Wrapped cells by words, width and type: a schedule lays out again on every Device change, and most rows read the same. */
const wrapCache = new Map<string, readonly string[]>();
const WRAP_CACHE_MAX = 20000;

function wrapCellNow(text: string, maxIn: number, sizePt: number, bold: boolean): string[] {
  const lines: string[] = [];
  let line = "";
  const push = (piece: string): void => {
    for (const ch of piece) {
      if (line && widthIn(line + ch, sizePt, bold) > maxIn) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  };
  for (const word of text.split(/(?<=[ /,])/)) {
    const candidate = line + word;
    if (!line || widthIn(candidate.trimEnd(), sizePt, bold) <= maxIn) {
      if (!line && widthIn(word.trimEnd(), sizePt, bold) > maxIn) push(word);
      else line = candidate;
      continue;
    }
    lines.push(line.trimEnd());
    line = "";
    if (widthIn(word.trimEnd(), sizePt, bold) > maxIn) push(word);
    else line = word;
  }
  if (line.trim() || lines.length === 0) lines.push(line.trimEnd());
  return lines;
}

type Line = {
  readonly kind: "row" | "band" | "total";
  readonly raw: readonly string[];
  readonly cells: readonly string[][];
  readonly h: number;
  /** Each cell carries on the cell above it: no rule over it, its words drawn once for the run. */
  readonly merged: readonly boolean[];
  /** A custom table's merged block: how many columns each cell spans, 0 under a block to its left. Absent: one each. */
  readonly span?: readonly number[];
  /** The words of the block a carried-on cell belongs to, shown again when the block runs on to the next page. */
  readonly carry?: readonly (string | undefined)[];
};

/** How a row of a custom table sits in its merged blocks (lineOf). */
type LineMerge = { readonly span?: readonly number[]; readonly carry?: readonly (string | undefined)[]; readonly tall?: readonly boolean[] };

export type SchedulePage = { readonly lines: readonly Line[] };

export type ScheduleLayout = {
  readonly typePt: number;
  readonly lineIn: number;
  readonly widths: readonly number[];
  readonly header: Line;
  readonly pages: readonly SchedulePage[];
  readonly top: number;
  /** The table's own title, "Access Control System Point Schedule". */
  readonly title: string;
  /** Columns whose short codes sit centered (Point Name, Floor, Cable, Typical). */
  readonly centered: readonly boolean[];
  readonly rightAligned?: readonly boolean[];
};

/** Columns that print one item per line: "CR(L1)-Reader 1 / DC(L3)-…" stacks as SE-011 stacks it. */
let stackedNow: readonly boolean[] = [];

/** The width a cell takes: its column, or every column its merged block spans. */
function spanWidth(widths: readonly number[], index: number, span: readonly number[] | undefined): number {
  const count = Math.max(1, span?.[index] ?? 1);
  let width = 0;
  for (let at = index; at < index + count; at += 1) width += widths[at] ?? 0;
  return width || 1;
}

function lineOf(kind: Line["kind"], cells: readonly string[], widths: readonly number[], typePt: number, lineIn: number, merged: readonly boolean[] = [], how: LineMerge = {}): Line {
  const bold = kind !== "row";
  const { span, carry, tall } = how;
  const fit = (text: string, index: number): string[] => wrapCell(text, spanWidth(widths, index, span) - LEFT_INSET * 2, typePt, bold);
  const wrapped =
    kind === "band"
      ? [wrapCell(cells[0] ?? "", widths.reduce((sum, width) => sum + width, 0) - LEFT_INSET * 2, typePt, true)]
      : cells.map((cell, index) => (merged[index] || span?.[index] === 0 ? [""] : kind === "row" && stackedNow[index] ? cell.split(" / ").flatMap((part) => fit(part, index)) : fit(cell, index)));
  // A block merged down several rows spreads its words over them: it does not stretch its first row (linesOf).
  const count = Math.max(1, ...wrapped.map((cell, index) => (tall?.[index] ? 1 : cell.length)));
  const stacked = kind === "row" && wrapped.some((cell, index) => stackedNow[index] && cell.length > 1);
  return { kind, raw: cells, cells: wrapped, h: count * lineIn + (stacked ? STACK_PAD_Y : CELL_PAD_Y) * 2, merged, ...(span ? { span } : {}), ...(carry ? { carry } : {}) };
}

/** The row's cells with a running block's words back in place, for its first row on a new page. */
function carried(line: Line): readonly string[] {
  const carry = line.carry;
  return carry ? line.raw.map((cell, index) => carry[index] ?? cell) : line.raw;
}

/** The table's rows as printed lines, each knowing its height, with merged repeats blanked. */
function linesOf(table: SetTable, widths: readonly number[], typePt: number, lineIn: number): Line[] {
  const out: Line[] = [];
  const merge = table.mergedColumns ?? 0;
  const flat = table.merges?.length ? table.groups.flatMap((group) => group.rows.map((row) => row.cells)) : [];
  const rowLine: number[] = [];
  for (const group of table.groups) {
    if (group.heading && group.rows.length > 0 && table.groups.length > 1) out.push(lineOf("band", [group.heading], widths, typePt, lineIn));
    let previous: readonly string[] | null = null;
    for (const row of group.rows) {
      const block = blockMerge(table, flat, rowLine.length);
      rowLine.push(out.length);
      const merged = block?.merged ?? row.cells.map((cell, index) => index < merge && previous !== null && row.cells.slice(0, index + 1).every((value, at) => value === previous![at]));
      out.push(lineOf("row", row.cells, widths, typePt, lineIn, merged, block?.how));
      previous = row.cells;
    }
  }
  // A block merged down whose words need more room than its rows give grows its last row, so the words never spill.
  for (const block of table.merges ?? []) {
    if (block.rows < 2 || block.row + block.rows > rowLine.length) continue;
    const lines = rowLine.slice(block.row, block.row + block.rows);
    const need = (out[lines[0]!]!.cells[block.col]?.length ?? 1) * lineIn + CELL_PAD_Y * 2;
    const have = lines.reduce((sum, at) => sum + out[at]!.h, 0);
    const last = lines.at(-1)!;
    if (need > have) out[last] = { ...out[last]!, h: out[last]!.h + need - have };
  }
  if (table.total) out.push(lineOf("total", table.total, widths, typePt, lineIn));
  return out;
}

/** A custom table row's place in its merged blocks: the columns each cell spans, the cells that carry on from above, and their words. */
function blockMerge(table: SetTable, flat: readonly (readonly string[])[], r: number): { merged: boolean[]; how: LineMerge } | null {
  const width = table.columns.length;
  const span = Array.from({ length: width }, () => 1);
  const merged = Array.from({ length: width }, () => false);
  const carry: (string | undefined)[] = Array.from({ length: width }, () => undefined);
  const tall = Array.from({ length: width }, () => false);
  let any = false;
  for (const block of table.merges ?? []) {
    if (r < block.row || r >= block.row + block.rows || block.col >= width) continue;
    any = true;
    for (let c = block.col; c < Math.min(width, block.col + block.cols); c += 1) {
      span[c] = c === block.col ? Math.min(block.cols, width - block.col) : 0;
      merged[c] = r > block.row;
    }
    if (r > block.row) carry[block.col] = flat[block.row]?.[block.col] ?? "";
    if (r === block.row && block.rows > 1) tall[block.col] = true;
  }
  return any ? { merged, how: { span, carry, tall } } : null;
}

/** True for a cell inside a block merged across columns: its words spread over the block, so it sizes no one column. */
function wideCellOf(table: SetTable): (row: number, col: number) => boolean {
  const wide = (table.merges ?? []).filter((block) => block.cols > 1);
  if (wide.length === 0) return () => false;
  return (row, col) => wide.some((block) => row >= block.row && row < block.row + block.rows && col >= block.col && col < block.col + block.cols);
}

/**
 * Column widths sized to their words, as Schneider's schedules are (set in Excel): each column takes
 * what its longest cell needs (or its header's longest word), and the room left goes by the columns'
 * weights. When the words need more than the page, a column that fits in its weighted share keeps
 * its need and the long columns (Cable Type, Terminations) split the rest by weight and wrap.
 * An empty table keeps the weighted widths.
 */
/** What each column needs at this size: its longest cell, or its header's longest word. */
function columnNeeds(table: SetTable, typePt: number, twoLines = false): number[] {
  const rows = table.groups.flatMap((group) => group.rows);
  const pad = LEFT_INSET * 2 + 0.02;
  const wide = wideCellOf(table);
  return table.columns.map((column, index) => {
    const header = Math.max(0, ...column.header.split(" ").map((word) => widthIn(word, typePt, true)));
    let cells = 0;
    for (const [at, row] of rows.entries()) {
      if (wide(at, index)) continue;
      const cell = row.cells[index] ?? "";
      for (const part of column.stack ? cell.split(" / ") : [cell]) {
        const whole = widthIn(part, typePt, false);
        // On two lines: half the words and a word's slack, and never less than its longest word.
        const words = part.split(" ");
        const need = twoLines && words.length > 1 ? Math.max(whole * 0.5 + Math.max(...words.map((word) => widthIn(word, typePt, false))) * 0.5, ...words.map((word) => widthIn(word, typePt, false))) : whole;
        cells = Math.max(cells, Math.min(whole, need));
      }
    }
    return Math.max(header, cells) + pad;
  });
}

/** A list this short wraps its long cells before it prints smaller than the schedules beside it. */
const SHORT_LIST_ROWS = 20;

/**
 * The type a schedule prints at. A camera or intercom list takes Schneider's 9 pt (SE-011 N01, K01),
 * else 8.24 pt, when every column's words fit across the page at that size; otherwise the size its
 * column count gives (Schneider comparison, 2026-10-22: twelve cameras printed at 6.74 pt in a strip
 * across the top of an empty N01).
 */
export function fittedTypePt(table: SetTable, inner: number): number {
  const base = scheduleTypePt(table.columns.length);
  if (!table.deviceList || table.groups.every((group) => group.rows.length === 0)) return base;
  for (const size of [canvasPt(TYPE.tableNK), canvasPt(TYPE.tableGH)]) {
    if (size <= base) break;
    if (columnNeeds(table, size).reduce((sum, width) => sum + width, 0) <= inner) return size;
  }
  // A long Location or two pushed a 25-column Camera Schedule to 6.7 pt beside 8.2 pt neighbours (Noor Add-on
  // G02, look 11). A short list whose every cell fits on two lines at the neighbours' size keeps that size and
  // wraps. Short only: on a long one the taller rows cost a Sheet (Davion N02, Saddle River K03).
  const two = canvasPt(TYPE.tableGH);
  const rows = table.groups.reduce((sum, group) => sum + group.rows.length, 0);
  if (two > base && rows <= SHORT_LIST_ROWS && columnNeeds(table, two, true).reduce((sum, width) => sum + width, 0) <= inner) return two;
  return base;
}

export function columnWidths(table: SetTable, inner: number, typePt: number): number[] {
  const all = table.columns.map((_, index) => index);
  const weights = table.columns.map((column) => column.weight);
  const byWeight = (cols: readonly number[], room: number): Map<number, number> => {
    const sum = cols.reduce((total, index) => total + weights[index]!, 0) || 1;
    return new Map(cols.map((index) => [index, (weights[index]! / sum) * room]));
  };
  const rows = table.groups.flatMap((group) => group.rows);
  if (rows.length === 0) return all.map((index) => byWeight(all, inner).get(index)!);
  const need = columnNeeds(table, typePt);
  const total = need.reduce((sum, width) => sum + width, 0);
  if (total <= inner) {
    const extra = byWeight(all, inner - total);
    return need.map((width, index) => width + extra.get(index)!);
  }
  // Water-fill: columns that fit their share keep their need; the rest share what is left. A column never
  // drops under its longest word while every column's longest word fits across, so "Unplaced" never
  // breaks into "Unplace" and "d" (Del Campo N01, blind test round 3).
  const floor = columnFloors(table, typePt);
  const floors = floor.reduce((sum, width) => sum + width, 0) <= inner;
  const fill = (start: ReadonlyMap<number, number>): number[] => {
    const fixed = new Map(start);
    for (;;) {
      const wide = all.filter((index) => !fixed.has(index));
      const used = [...fixed.values()].reduce((sum, width) => sum + width, 0);
      const share = byWeight(wide, inner - used);
      const fits = wide.filter((index) => need[index]! <= share.get(index)!);
      const pinned = floors ? wide.filter((index) => !fits.includes(index) && share.get(index)! < floor[index]!) : [];
      if (wide.length === 0 || (fits.length === 0 && pinned.length === 0) || fits.length === wide.length) {
        return need.map((width, index) => (fixed.has(index) ? fixed.get(index)! : fits.includes(index) ? width : share.get(index)!));
      }
      for (const index of fits) fixed.set(index, need[index]!);
      // Pin the short-changed columns only once no column fits its share, so a fitting column frees its room first.
      if (fits.length === 0) for (const index of pinned) fixed.set(index, floor[index]!);
    }
  };
  const plain = fill(new Map());
  // A one-line column (Building) keeps its words on one line when that prints fewer lines in all: Bellmawr's Cable
  // Schedule wrapped every school name once 12 backbone rows named the school in From and To, and took a fifth page.
  const oneLine = all.filter((index) => table.columns[index]!.oneLine && plain[index]! < need[index]!);
  const lifted = oneLine.reduce((sum, index) => sum + need[index]! - floor[index]!, 0);
  if (oneLine.length === 0 || !floors || oneLine.reduce((sum, index) => sum + need[index]!, 0) > inner / 4 || floor.reduce((sum, width) => sum + width, 0) + lifted > inner) return plain;
  const kept = fill(new Map(oneLine.map((index) => [index, need[index]!])));
  return wrappedLines(rows, kept, typePt) < wrappedLines(rows, plain, typePt) ? kept : plain;
}

/** How many printed lines the rows take at these widths. */
function wrappedLines(rows: readonly { readonly cells: readonly string[] }[], widths: readonly number[], typePt: number): number {
  return rows.reduce((sum, row) => sum + Math.max(1, ...row.cells.map((cell, index) => wrapCell(cell, (widths[index] ?? 1) - LEFT_INSET * 2, typePt).length)), 0);
}

/** The narrowest each column can print without breaking a word: its longest word, header (bold) or cell, where `wrapCell` may break. */
function columnFloors(table: SetTable, typePt: number): number[] {
  const rows = table.groups.flatMap((group) => group.rows);
  const pad = LEFT_INSET * 2 + 0.02;
  const longest = (text: string, bold: boolean): number => Math.max(0, ...text.split(/(?<=[ /,])/).map((word) => widthIn(word.trimEnd(), typePt, bold)));
  const wide = wideCellOf(table);
  return table.columns.map((column, index) => {
    let words = longest(column.header, true);
    for (const [at, row] of rows.entries()) if (!wide(at, index)) words = Math.max(words, longest(row.cells[index] ?? "", false));
    return words + pad;
  });
}

/**
 * A last page under this share of the Sheet's rows is a few rows alone. A fifth: Englewood's parts list left
 * eight rows and a total on G06, 12.2 % of the Sheet, just over the first line drawn at 12 % (look pass 5).
 * Not more: at 35 % Watchung's Cable Schedule evened its two pages and the last had no room left for the
 * Bill of Materials that rides it, which cost a Sheet (look pass 8). A third of a page with room for the
 * short schedules after it is worth more than two even pages.
 */
const ORPHAN_SHARE = 0.2;
/** How far the line pitch may close up to take those rows back onto the page before. */
const TIGHTER_PITCHES = [0.02, 0.04, 0.06, 0.08] as const;

/** The whole schedule cut into pages that fit a `w` by `h` Viewport. */
export function layoutSchedule(table: SetTable, box: { readonly w: number; readonly h: number }, empty = "No rows yet."): ScheduleLayout {
  stackedNow = table.columns.map((column) => column.stack === true);
  const centered = table.columns.map((column) => column.align === "center");
  const inner = box.w - PAGE_PAD_IN * 2;
  const typePt = fittedTypePt(table, inner);
  const lineIn = (typePt * LINE_PITCH) / 72;
  const widths = columnWidths(table, inner, typePt);
  const header = lineOf("total", table.columns.map((column) => column.header), widths, typePt, lineIn);
  const top = SCHEDULE_TABLE_TOP_IN;
  const room = box.h - top - PAGE_PAD_IN - header.h;
  /** The rows at one line pitch, cut into pages; `roomOf` gives a page less room than the Sheet has. */
  const paged = (pitch: number, roomOf: (index: number) => number = () => room): SchedulePage[] => {
    const lines = linesOf(table, widths, typePt, pitch);
    const all = lines.length > 0 ? lines : [lineOf("row", [empty, ...widths.slice(1).map(() => "")], widths, typePt, pitch)];
    const out: SchedulePage[] = [];
    let page: Line[] = [];
    let used = 0;
    const tableWidth = widths.reduce((sum, width) => sum + width, 0) - LEFT_INSET * 2;
    for (let index = 0; index < all.length; index += 1) {
      const line = all[index]!;
      const row = line.kind === "band" ? all[++index]! : line;
      let band = line.kind === "band" ? line : undefined;
      if (band) {
        const maxLines = Math.floor((room - row.h - CELL_PAD_Y * 2) / pitch);
        // An unusually tall row can use the whole page on its own.
        if (maxLines < 1) band = undefined;
        else if (band.cells[0]!.length > maxLines) {
          const kept = band.cells[0]!.slice(0, maxLines);
          let last = kept[maxLines - 1]!.trimEnd();
          while (last && widthIn(last + "…", typePt, true) > tableWidth) last = last.slice(0, -1).trimEnd();
          kept[maxLines - 1] = widthIn("…", typePt, true) <= tableWidth ? last + "…" : "";
          band = { ...band, cells: [kept], h: kept.length * pitch + CELL_PAD_Y * 2 };
        }
      }
      if (page.length > 0 && used + row.h + (band?.h ?? 0) > roomOf(out.length)) {
        out.push({ lines: page });
        page = [];
        used = 0;
      }
      if (band) {
        page.push(band);
        used += band.h;
      }
      // A merged run carries on onto the next page with its words shown again.
      const shown = page.length === 0 && row.merged.some(Boolean) ? lineOf(row.kind, carried(row), widths, typePt, pitch, [], row.span ? { span: row.span } : {}) : row;
      page.push(shown);
      used += shown.h;
    }
    out.push({ lines: page });
    return out;
  };
  const heightOf = (page: SchedulePage): number => page.lines.reduce((sum, line) => sum + line.h, 0);
  let pitch = lineIn;
  let pages = paged(pitch);
  // No table leaves a few rows alone on its last page (Elm Street's Cable Schedule spilled one row onto a second
  // Sheet; South Amboy G07 one, Watchung G13 four). First the rows close up a little, as Word's "shrink one page"
  // does: at most 8 % off the line pitch. When that is not enough, the last two pages share their rows evenly.
  if (pages.length > 1 && heightOf(pages.at(-1)!) < room * ORPHAN_SHARE) {
    const tight = TIGHTER_PITCHES.map((cut) => ({ pitch: lineIn * (1 - cut), pages: paged(lineIn * (1 - cut)) })).find((one) => one.pages.length < pages.length);
    if (tight) ({ pitch, pages } = tight);
    else {
      const half = (heightOf(pages.at(-2)!) + heightOf(pages.at(-1)!)) / 2;
      const tallest = Math.max(...pages.at(-2)!.lines.map((line) => line.h));
      const even = paged(pitch, (index) => (index === pages.length - 2 ? Math.min(room, half + tallest) : room));
      if (even.length === pages.length) pages = even;
    }
  }
  stackedNow = [];
  return { typePt, lineIn: pitch, widths, header, pages, top, title: table.title, centered, rightAligned: table.columns.map((col) => /^(qty|length|loss)$/.test(col.key)) };
}

/** Items moved down the Sheet by `dy`: a schedule that shares a Sheet sits under the one above it. */
export function shiftItems(items: readonly ScheduleItem[], dy: number): ScheduleItem[] {
  if (dy === 0) return [...items];
  return items.map((item) => (item.kind === "rule" ? { ...item, y1: item.y1 + dy, y2: item.y2 + dy } : { ...item, y: item.y + dy }));
}

/** One page's items, in Viewport inches: the title, the header row, then the rows. */
export function schedulePageItems(layout: ScheduleLayout, pageIndex: number, title = layout.title): ScheduleItem[] {
  const items: ScheduleItem[] = [];
  const page = layout.pages[pageIndex] ?? { lines: [] };
  const x0 = PAGE_PAD_IN;
  const right = x0 + layout.widths.reduce((sum, width) => sum + width, 0);
  const lefts = layout.widths.map((_, index) => x0 + layout.widths.slice(0, index).reduce((sum, width) => sum + width, 0));
  // Every schedule title shares one size and baseline, as SE-011's do (schedule-title.ts, UI audit 2).
  const size = SCHEDULE_TITLE_PT;
  items.push({ kind: "text", x: x0, y: SCHEDULE_TITLE_BASELINE_IN, text: title, sizePt: size, bold: true });
  // Every cell sits in the middle of its row, as SE-011's do; headers and
  // short codes are centered across the cell too.
  const words = (line: Line, top: number): void => {
    const at = page.lines.indexOf(line);
    line.cells.forEach((cell, col) => {
      // A merged run (Termination Location down a panel's doors) sits in the middle of the whole run.
      let span = line.h;
      for (let next = at + 1; at >= 0 && next < page.lines.length && page.lines[next]!.merged[col]; next += 1) span += page.lines[next]!.h;
      const shift = span > line.h ? (span - cell.length * layout.lineIn) / 2 - CELL_PAD_Y : (line.h - CELL_PAD_Y * 2 - cell.length * layout.lineIn) / 2;
      const middle = line === layout.header || ((line.kind === "row" || line.kind === "total") && layout.centered[col]);
      cell.forEach((text, at) => {
        if (!text) return;
        const bold = line.kind !== "row";
        const left = lefts[col] ?? x0;
        // Schneider's 1.9 pt is measured from the rule's inside edge: half the 0.75 pt rule sits in the cell (UI audit 16, Left 5).
        // The words that print sit where they would with no mark; the mark trails them on the desk.
        const tail = line.kind === "row" ? SCREEN_TAIL.exec(text)?.[0] ?? "" : "";
        const plain = tail ? text.slice(0, -tail.length) : text;
        const free = spanWidth(layout.widths, col, line.span) - widthIn(plain, layout.typePt, bold);
        const numeric = line.kind !== "band" && line !== layout.header && layout.rightAligned?.[col];
        const inset = numeric ? free - LEFT_INSET : middle ? free / 2 : LEFT_INSET;
        const x = left + Math.max(LEFT_INSET, inset);
        items.push({ kind: "text", x, y: top + CELL_PAD_Y + shift + layout.lineIn * (at + 0.78), text: plain, sizePt: layout.typePt, bold, ...(tail ? { screenTail: tail } : {}) });
      });
    });
  };
  let y = layout.top;
  items.push({ kind: "fill", x: x0, y, w: right - x0, h: layout.header.h, color: HEADER_FILL });
  words(layout.header, y);
  items.push({ kind: "rule", x1: x0, y1: y, x2: right, y2: y, heavy: true });
  y += layout.header.h;
  items.push({ kind: "rule", x1: x0, y1: y, x2: right, y2: y, heavy: true });
  const columnBreaks: { y0: number; y1: number; band: boolean; span?: readonly number[] }[] = [{ y0: layout.top, y1: y, band: false }];
  let stripe = false;
  let tinted: boolean[] = [];
  for (const line of page.lines) {
    if (line.kind === "band") {
      items.push({ kind: "fill", x: x0, y, w: right - x0, h: line.h, color: BAND_FILL });
      // The row above a heading closes with a line, as every row does (KAL-973). Under the header its own rule is there.
      if (line !== page.lines[0]) items.push({ kind: "rule", x1: x0, y1: y, x2: right, y2: y });
      words(line, y);
      stripe = false;
    } else {
      if (line.kind === "total") {
        items.push({ kind: "fill", x: x0, y, w: right - x0, h: line.h, color: TOTAL_FILL });
      } else {
        // A merged run keeps its first row's tint all the way down, so it reads as one cell with no stripes in it (KAL-973).
        tinted = lefts.map((_, col) => (line.merged[col] ? tinted[col] ?? stripe : stripe));
        for (let col = 0; col < tinted.length; col += 1) {
          if (!tinted[col]) continue;
          const from = col;
          while (tinted[col + 1]) col += 1;
          const end = lefts[col]! + layout.widths[col]!;
          items.push({ kind: "fill", x: lefts[from]!, y, w: end - lefts[from]!, h: line.h, color: ROW_FILL });
        }
      }
      stripe = !stripe;
      // A merged cell keeps its top open, so the run reads as one cell.
      lefts.forEach((left, col) => {
        if (!line.merged[col]) items.push({ kind: "rule", x1: left, y1: y, x2: left + (layout.widths[col] ?? 0), y2: y });
      });
      words(line, y);
    }
    columnBreaks.push({ y0: y, y1: y + line.h, band: line.kind === "band", ...(line.span ? { span: line.span } : {}) });
    y += line.h;
  }
  items.push({ kind: "rule", x1: x0, y1: y, x2: right, y2: y, heavy: true });
  for (const run of columnBreaks) {
    // A block merged across columns has no rule inside it.
    const edges = run.band ? [x0, right] : [...lefts.filter((_, col) => run.span?.[col] !== 0), right];
    for (const x of edges) items.push({ kind: "rule", x1: x, y1: run.y0, x2: x, y2: run.y1, heavy: x === x0 || x === right });
  }
  return [...items.filter((item) => item.kind === "fill"), ...items.filter((item) => item.kind !== "fill")];
}
