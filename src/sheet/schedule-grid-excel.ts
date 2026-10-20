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
 * - Anything else repeats the picked cells in turn.
 * `source` runs in the drag's direction, so a drag up or left hands it reversed and the count runs down.
 */
export function fillSeries(source: readonly string[], count: number): string[] {
  const out: string[] = [];
  if (source.length === 0 || count <= 0) return out;
  const repeat = (): string[] => Array.from({ length: count }, (_, at) => source[at % source.length]!);
  if (source.every((value) => NUMBER.test(value.trim()))) {
    if (source.length === 1) return repeat();
    const numbers = source.map((value) => Number(value.trim()));
    const step = stepOf(numbers);
    if (step === null) return repeat();
    const places = Math.max(...source.map((value) => decimals(value.trim())));
    const last = numbers[numbers.length - 1]!;
    for (let at = 1; at <= count; at += 1) out.push(String(Number((last + step * at).toFixed(places))));
    return out;
  }
  const parts = source.map(partOf);
  const first = parts[0];
  if (!first || parts.some((part) => !part || part.head !== first.head || part.tail !== first.tail)) return repeat();
  const numbers = parts.map((part) => Number(part!.digits));
  const step = source.length === 1 ? 1 : stepOf(numbers);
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
export function fillEdits(box: Box, target: Box, valueAt: (x: number, y: number) => string): { x: number; y: number; value: string }[] {
  const out: { x: number; y: number; value: string }[] = [];
  const down = target.y1 > box.y2, up = target.y2 < box.y1, right = target.x1 > box.x2, left = target.x2 < box.x1;
  if (down || up) {
    for (let x = box.x1; x <= box.x2; x += 1) {
      const column: string[] = [];
      for (let y = box.y1; y <= box.y2; y += 1) column.push(valueAt(x, y));
      const rows = target.y2 - target.y1 + 1;
      const values = fillSeries(down ? column : [...column].reverse(), rows);
      values.forEach((value, at) => out.push({ x, y: down ? target.y1 + at : target.y2 - at, value }));
    }
  } else if (right || left) {
    for (let y = box.y1; y <= box.y2; y += 1) {
      const row: string[] = [];
      for (let x = box.x1; x <= box.x2; x += 1) row.push(valueAt(x, y));
      const cols = target.x2 - target.x1 + 1;
      const values = fillSeries(right ? row : [...row].reverse(), cols);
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
export function stepInBox(box: Box, at: Cell, key: "Enter" | "Tab", back: boolean): Cell {
  const width = box.x2 - box.x1 + 1, height = box.y2 - box.y1 + 1, size = width * height;
  const index = key === "Enter" ? (at.x - box.x1) * height + (at.y - box.y1) : (at.y - box.y1) * width + (at.x - box.x1);
  const next = (index + (back ? -1 : 1) + size) % size;
  return key === "Enter"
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
