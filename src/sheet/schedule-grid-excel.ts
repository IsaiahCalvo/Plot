/**
 * Excel's rules for the Schedule grid that the engine (Jspreadsheet CE) does
 * not follow, kept as plain functions so they test without a browser. Each
 * one names the Microsoft Support page it copies.
 */

/** A cell's place in the grid: column x, row y. */
export type Cell = { readonly x: number; readonly y: number };
export type Box = { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number };

const NUMBER = /^-?\d+(?:\.\d+)?$/;
/** The last run of digits in a cell, with the words before and after it ("Item1", "CAM-07", "Room 101A"). */
const LAST_NUMBER = /^(.*?)(\d+)(\D*)$/;

/** How a fill runs: `back` for a drag up or left, `flip` for Ctrl held, `mode` for an Auto Fill Options pick. */
export type FillHow = { readonly back?: boolean; readonly flip?: boolean; readonly mode?: "copy" | "series" };

type Part = { readonly head: string; readonly digits: string; readonly tail: string };

function partOf(value: string): Part | null {
  const match = LAST_NUMBER.exec(value);
  return match ? { head: match[1]!, digits: match[2]!, tail: match[3]! } : null;
}

function stepOf(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const step = values[1]! - values[0]!;
  return values.every((value, at) => at === 0 || value - values[at - 1]! === step) ? step : null;
}

function decimals(value: string): number {
  const dot = value.indexOf(".");
  return dot < 0 ? 0 : value.length - dot - 1;
}

/**
 * What the fill handle writes past the picked cells, in the order it is
 * dragged (Microsoft, "Enter a series of numbers, dates, or other items" and
 * "Fill data automatically in worksheet cells"):
 * - "enter Item1 in a cell, and then fill the cells ... with Item2, Item3, Item4": text that ends in a
 *   number counts on, keeping its leading zeros (CAM-09, CAM-10).
 * - "2, 2, 2, 2 ... type 2 in first cell only": one plain number copies.
 * - "2, 4, 6, 8 ..., type 2 and 4 in the two starting cells": two or more cells that step evenly keep
 *   stepping, numbers or text-and-number alike.
 * - Two or more numbers that step unevenly carry on along their best-fit line (bestFit).
 * - Anything else repeats the picked cells in turn.
 * `source` runs in the drag's direction, so a drag up or left hands it reversed and the count runs down;
 * `back` says so for one cell, where the order alone cannot ("Holding Ctrl and dragging up will decrement
 * the values by 1", BetterSolutions, "Auto Fill").
 *
 * `flip` is Ctrl held while dragging: "Holding the Ctrl key while dragging the fill handle will do the
 * opposite of whatever the fill handle does" (Excel Campus, "Copy Dates & Fill Series of Numbers with the
 * Fill Handle"); "If you hold down Ctrl while dragging, Excel will fill 1, 2, 3" (MrExcel, "Excel Fill
 * Handle 1, 2, 3"). A series copies instead, and one plain number counts by 1.
 */
export function fillSeries(source: readonly string[], count: number, how: FillHow = {}): string[] {
  const out: string[] = [];
  if (source.length === 0 || count <= 0) return out;
  const repeat = (): string[] => Array.from({ length: count }, (_, at) => source[at % source.length]!);
  // Auto Fill Options: Copy Cells always repeats; Fill Series counts even one plain number on.
  if (how.mode === "copy") return repeat();
  if (how.mode === "series") {
    const numeric = source.every((value) => NUMBER.test(value.trim()));
    const single = numeric && source.length === 1;
    return fillSeries(source, count, { back: how.back, flip: single });
  }
  const one = how.back ? -1 : 1;
  if (source.every((value) => NUMBER.test(value.trim()))) {
    if (source.length === 1 && !how.flip) return repeat();
    const numbers = source.map((value) => Number(value.trim()));
    if (source.length > 1 && !how.flip && stepOf(numbers) === null) return bestFit(numbers, count);
    const step = source.length === 1 ? one : how.flip ? null : stepOf(numbers);
    if (step === null) return repeat();
    const places = Math.max(...source.map((value) => decimals(value.trim())));
    const last = numbers[numbers.length - 1]!;
    for (let at = 1; at <= count; at += 1) out.push(String(Number((last + step * at).toFixed(places))));
    return out;
  }
  const parts = source.map(partOf);
  const first = parts[0];
  if (!first || parts.some((part) => !part || part.head !== first.head || part.tail !== first.tail)) return repeat();
  if (how.flip) return repeat();
  const numbers = parts.map((part) => Number(part!.digits));
  const step = source.length === 1 ? one : stepOf(numbers);
  if (step === null) return repeat();
  const width = first.digits.length;
  const last = numbers[numbers.length - 1]!;
  for (let at = 1; at <= count; at += 1) {
    // Below zero Excel counts back up (Item0, Item1); the number never takes a minus sign.
    const next = Math.abs(last + step * at);
    out.push(`${first.head}${String(next).padStart(width, "0")}${first.tail}`);
  }
  return out;
}

/**
 * The cells the fill handle writes and what goes in each: the picked box
 * dragged over `target` (the cells past it, one side only). Each column (or
 * row, for a drag sideways) continues its own series.
 */
export function fillEdits(box: Box, target: Box, valueAt: (x: number, y: number) => string, flip = false, mode?: "copy" | "series"): { x: number; y: number; value: string }[] {
  const out: { x: number; y: number; value: string }[] = [];
  const down = target.y1 > box.y2, up = target.y2 < box.y1, right = target.x1 > box.x2, left = target.x2 < box.x1;
  if (down || up) {
    for (let x = box.x1; x <= box.x2; x += 1) {
      const column: string[] = [];
      for (let y = box.y1; y <= box.y2; y += 1) column.push(valueAt(x, y));
      const rows = target.y2 - target.y1 + 1;
      const values = fillSeries(down ? column : [...column].reverse(), rows, { back: up, flip, ...(mode ? { mode } : {}) });
      values.forEach((value, at) => out.push({ x, y: down ? target.y1 + at : target.y2 - at, value }));
    }
  } else if (right || left) {
    for (let y = box.y1; y <= box.y2; y += 1) {
      const row: string[] = [];
      for (let x = box.x1; x <= box.x2; x += 1) row.push(valueAt(x, y));
      const cols = target.x2 - target.x1 + 1;
      const values = fillSeries(right ? row : [...row].reverse(), cols, { back: left, flip, ...(mode ? { mode } : {}) });
      values.forEach((value, at) => out.push({ x: right ? target.x1 + at : target.x2 - at, y, value }));
    }
  }
  return out;
}

/**
 * Excel's Enter and Tab inside a picked range ("Keyboard shortcuts in Excel":
 * "Move from top to bottom within the selected range", "Move from left to
 * right within the selected range"): the active cell walks the range and
 * wraps, and the range stays picked. Enter runs down a column then on to the
 * next; Tab runs along a row then on to the next; Shift walks back.
 */
export function stepInBox(box: Box, at: Cell, by: "Enter" | "Tab", back: boolean): Cell {
  const width = box.x2 - box.x1 + 1, height = box.y2 - box.y1 + 1, size = width * height;
  const index = by === "Enter" ? (at.x - box.x1) * height + (at.y - box.y1) : (at.y - box.y1) * width + (at.x - box.x1);
  const next = (index + (back ? -1 : 1) + size) % size;
  return by === "Enter"
    ? { x: box.x1 + Math.floor(next / height), y: box.y1 + (next % height) }
    : { x: box.x1 + (next % width), y: box.y1 + Math.floor(next / width) };
}

/**
 * Where a double-click puts the insertion point: Excel's "double-click the
 * cell ... position the insertion point where you want" (Microsoft, "Edit
 * cell contents"). The index whose left edge sits nearest the click.
 */
export function caretAtX(text: string, x: number, widthOf: (prefix: string) => number): number {
  if (x <= 0) return 0;
  let best = 0;
  let bestGap = Number.POSITIVE_INFINITY;
  for (let at = 0; at <= text.length; at += 1) {
    const gap = Math.abs(widthOf(text.slice(0, at)) - x);
    if (gap < bestGap) {
      best = at;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * A range dragged by its border to `to` (its new top-left cell): each cell's
 * words land at the same place in the new range, and on a move the cells left
 * behind are emptied ("Move or copy cells and cell contents"). On a copy
 * (Ctrl held) the old range keeps its words.
 */
export function moveEdits(from: Box, to: Cell, valueAt: (x: number, y: number) => string, copy: boolean): { x: number; y: number; value: string }[] {
  const dx = to.x - from.x1, dy = to.y - from.y1;
  const out = new Map<string, { x: number; y: number; value: string }>();
  if (!copy) {
    for (let y = from.y1; y <= from.y2; y += 1) for (let x = from.x1; x <= from.x2; x += 1) out.set(`${x},${y}`, { x, y, value: "" });
  }
  for (let y = from.y1; y <= from.y2; y += 1) {
    for (let x = from.x1; x <= from.x2; x += 1) out.set(`${x + dx},${y + dy}`, { x: x + dx, y: y + dy, value: valueAt(x, y) });
  }
  return [...out.values()];
}

/** The cells of the new range that already hold words and are not part of the range moved: Excel asks before it replaces them. */
export function cellsReplaced(from: Box, to: Cell, valueAt: (x: number, y: number) => string): number {
  let count = 0;
  for (let y = 0; y <= from.y2 - from.y1; y += 1) {
    for (let x = 0; x <= from.x2 - from.x1; x += 1) {
      const tx = to.x + x, ty = to.y + y;
      const inside = tx >= from.x1 && tx <= from.x2 && ty >= from.y1 && ty <= from.y2;
      if (!inside && valueAt(tx, ty).trim() !== "") count += 1;
    }
  }
  return count;
}

/**
 * The cells a copy takes. Excel copies a nonadjacent pick only when its ranges
 * share the same columns (stacked, top to bottom) or the same rows (side by
 * side); any other pick says it won't work on multiple selections.
 */
export function copyBlock(boxes: readonly Box[], cell: (x: number, y: number) => string): string[][] | null {
  const rowsOf = (box: Box): string[][] => {
    const rows: string[][] = [];
    for (let y = box.y1; y <= box.y2; y += 1) {
      const row: string[] = [];
      for (let x = box.x1; x <= box.x2; x += 1) row.push(cell(x, y));
      rows.push(row);
    }
    return rows;
  };
  const first = boxes[0];
  if (!first) return null;
  if (boxes.length === 1) return rowsOf(first);
  if (boxes.every((box) => box.x1 === first.x1 && box.x2 === first.x2)) {
    return [...boxes].sort((a, b) => a.y1 - b.y1).flatMap(rowsOf);
  }
  if (boxes.every((box) => box.y1 === first.y1 && box.y2 === first.y2)) {
    const parts = [...boxes].sort((a, b) => a.x1 - b.x1).map(rowsOf);
    return parts[0]!.map((_, y) => parts.flatMap((part) => part[y]!));
  }
  return null;
}

/**
 * Excel's AutoComplete: "If the first few characters that you type in a cell
 * match an existing entry in that column, Excel automatically enters the
 * remaining characters for you" (Microsoft, "Automatically complete or fill
 * data in worksheet cells"). It looks in "just that column of the current
 * region" and only once the letters name one entry; "AutoComplete does not
 * work on numbers" (BetterSolutions, "AutoComplete"). The rest shows picked,
 * so Enter or Tab takes it, typing on replaces it and Delete or Backspace
 * drops it. The letters take the earlier entry's capitals (OfficeToolTips).
 */
export function completeFrom(typed: string, entries: readonly string[]): string | null {
  const want = typed.toLowerCase();
  if (!want.trim()) return null;
  const found = new Map<string, string>();
  for (const entry of entries) {
    const key = entry.toLowerCase();
    if (!entry.trim() || NUMBER_ONLY.test(entry.trim()) || !key.startsWith(want) || found.has(key)) continue;
    found.set(key, entry);
  }
  // An entry he has typed in full still counts, so "Lobby" offers nothing while "Lobby 2" is there too.
  return found.size === 1 && !found.has(want) ? [...found.values()][0]! : null;
}

const NUMBER_ONLY = /^[-+]?[\d.,]+$/;

/**
 * Numbers that do not step evenly carry on along their straight best-fit
 * line: "Fill a linear best-fit trend ... Select at least two cells that
 * contain the starting values for the trend" (Microsoft, "Project values in
 * a series"; its table: 1, 3, 4 fills 5.67, 7.17, 8.67). The picked cells
 * keep their own values; the line is the least squares one through them.
 */
export function bestFit(numbers: readonly number[], count: number): string[] {
  const n = numbers.length;
  const meanX = (n - 1) / 2;
  const meanY = numbers.reduce((sum, value) => sum + value, 0) / n;
  let top = 0, bottom = 0;
  numbers.forEach((value, at) => {
    top += (at - meanX) * (value - meanY);
    bottom += (at - meanX) ** 2;
  });
  const slope = bottom === 0 ? 0 : top / bottom;
  return Array.from({ length: count }, (_, at) => generalNumber(meanY + slope * (n + at - meanX)));
}

/**
 * Excel's status bar for a pick of two or more cells: "automatically
 * summarizes that data and shows the average, count, and sum" (Microsoft,
 * "View summary data on the status bar"). Count is the cells that hold
 * anything; Average and Sum show only when some hold numbers. Null for one
 * cell or an empty pick, where Excel shows nothing.
 */
export function pickSummary(values: readonly string[]): string | null {
  const stats = pickStats(values);
  if (!stats) return null;
  return stats.filter((stat) => stat.id === "average" || stat.id === "count" || stat.id === "sum").map((stat) => `${stat.label}: ${stat.value}`).join("   ");
}

export type PickStat = { readonly id: "average" | "count" | "numCount" | "min" | "max" | "sum"; readonly label: string; readonly value: string };

/**
 * Every figure Excel's status bar can show for the pick, in its order
 * (Microsoft, "Excel status bar options"): Average, Count, Numerical Count,
 * Minimum, Maximum, Sum. The figures from numbers show only when some cells
 * hold numbers. Which of them the line shows is the viewer's choice
 * (schedule-grid-status.ts).
 */
export function pickStats(values: readonly string[]): PickStat[] | null {
  if (values.length < 2) return null;
  const filled = values.map((value) => value.trim()).filter(Boolean);
  if (filled.length === 0) return null;
  const numbers = filled.filter((value) => NUMBER.test(value)).map(Number);
  const count: PickStat = { id: "count", label: "Count", value: String(filled.length) };
  if (numbers.length === 0) return [count];
  const sum = numbers.reduce((total, value) => total + value, 0);
  return [
    { id: "average", label: "Average", value: generalNumber(sum / numbers.length) },
    count,
    { id: "numCount", label: "Numerical Count", value: String(numbers.length) },
    { id: "min", label: "Min", value: generalNumber(Math.min(...numbers)) },
    { id: "max", label: "Max", value: generalNumber(Math.max(...numbers)) },
    { id: "sum", label: "Sum", value: generalNumber(sum) },
  ];
}

/**
 * A number as Excel's General format shows it: it "rounds the numbers with
 * decimals" to fit, and "uses scientific (exponential) notation for large
 * numbers (12 or more digits)" (Microsoft, "Available number formats in
 * Excel"), so at most 11 digits: 2.666666667, not the sixteen a division
 * leaves. Trailing zeros dropped.
 */
export function generalNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const whole = Math.abs(Math.trunc(value)).toString().length;
  const places = Math.max(0, 10 - whole);
  return String(Number(value.toFixed(places)));
}

/**
 * Go To Special's pick as ranges: in each column of `box`, each run of rows
 * whose cells match. Columns side by side with the same runs join into one
 * range. `skip(y)` drops rows a filter hides.
 */
export function matchingRuns(box: Box, match: (x: number, y: number) => boolean, skip: (y: number) => boolean = () => false): Box[] {
  const byColumn: Box[][] = [];
  for (let x = box.x1; x <= box.x2; x += 1) {
    const runs: Box[] = [];
    let start = -1;
    for (let y = box.y1; y <= box.y2 + 1; y += 1) {
      // A hidden row ends a run: the ranges hold only cells that show.
      const hit = y <= box.y2 && !skip(y) && match(x, y);
      if (hit && start < 0) start = y;
      if (!hit && start >= 0) {
        runs.push({ x1: x, y1: start, x2: x, y2: y - 1 });
        start = -1;
      }
    }
    byColumn.push(runs);
  }
  const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (const runs of byColumn) {
    for (const run of runs) {
      const left = out.find((box) => box.x2 === run.x1 - 1 && box.y1 === run.y1 && box.y2 === run.y2);
      if (left) left.x2 = run.x2;
      else out.push({ ...run });
    }
  }
  return out;
}
