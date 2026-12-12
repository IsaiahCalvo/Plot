/**
 * Merged cells in a custom table (Rayon's Merge cells, Excel's Merge & Center).
 * A merge is a block of cells, by row and column index, that reads and prints
 * as one cell. The top-left cell holds the words; the cells it covers stay
 * blank, as Excel keeps them. Generated schedules never take a merge.
 */

export type CellMerge = { readonly row: number; readonly col: number; readonly rows: number; readonly cols: number };

/** A block of cells by its corners, both ends inside. */
export type CellBox = { readonly row1: number; readonly col1: number; readonly row2: number; readonly col2: number };

const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);

export function boxOf(merge: CellMerge): CellBox {
  return { row1: merge.row, col1: merge.col, row2: merge.row + merge.rows - 1, col2: merge.col + merge.cols - 1 };
}

export function mergeOfBox(box: CellBox): CellMerge {
  return { row: box.row1, col: box.col1, rows: box.row2 - box.row1 + 1, cols: box.col2 - box.col1 + 1 };
}

export function boxesTouch(a: CellBox, b: CellBox): boolean {
  return a.row1 <= b.row2 && b.row1 <= a.row2 && a.col1 <= b.col2 && b.col1 <= a.col2;
}

/** Merges kept inside a table of this size: clipped to it, one cell alone dropped, a later one that overlaps an earlier one dropped. */
export function normalizeMerges(merges: readonly CellMerge[], rowCount: number, colCount: number): CellMerge[] {
  const out: CellMerge[] = [];
  for (const merge of merges) {
    const row2 = Math.min(rowCount - 1, merge.row + merge.rows - 1);
    const col2 = Math.min(colCount - 1, merge.col + merge.cols - 1);
    if (merge.row < 0 || merge.col < 0 || row2 < merge.row || col2 < merge.col) continue;
    const box: CellBox = { row1: merge.row, col1: merge.col, row2, col2 };
    if (row2 === merge.row && col2 === merge.col) continue;
    if (out.some((other) => boxesTouch(boxOf(other), box))) continue;
    out.push(mergeOfBox(box));
  }
  return out.sort((a, b) => a.row - b.row || a.col - b.col);
}

/** A saved list; anything damaged reads as no merge, so the table still opens. */
export function parseMerges(value: unknown, rowCount: number, colCount: number): CellMerge[] {
  if (!Array.isArray(value)) return [];
  const merges = value.flatMap((item): CellMerge[] => {
    if (typeof item !== "object" || item === null) return [];
    const raw = item as Record<string, unknown>;
    if (!whole(raw.row) || !whole(raw.col) || !whole(raw.rows) || !whole(raw.cols) || raw.rows < 1 || raw.cols < 1) return [];
    return [{ row: raw.row, col: raw.col, rows: raw.rows, cols: raw.cols }];
  });
  return normalizeMerges(merges, rowCount, colCount);
}

/** The merge that holds this cell, anchor or covered. */
export function mergeAt(merges: readonly CellMerge[], row: number, col: number): CellMerge | undefined {
  return merges.find((merge) => row >= merge.row && row < merge.row + merge.rows && col >= merge.col && col < merge.col + merge.cols);
}

/** True for a cell a merge covers: inside one, not its top-left. */
export function isCovered(merges: readonly CellMerge[], row: number, col: number): boolean {
  const merge = mergeAt(merges, row, col);
  return Boolean(merge && (merge.row !== row || merge.col !== col));
}

/** The box grown to take in every merge it touches, as Excel's pick grows over a merged cell. */
export function snapBox(merges: readonly CellMerge[], box: CellBox): CellBox {
  let out = box;
  for (let grew = true; grew; ) {
    grew = false;
    for (const merge of merges) {
      const other = boxOf(merge);
      if (!boxesTouch(out, other)) continue;
      const next = { row1: Math.min(out.row1, other.row1), col1: Math.min(out.col1, other.col1), row2: Math.max(out.row2, other.row2), col2: Math.max(out.col2, other.col2) };
      if (next.row1 !== out.row1 || next.col1 !== out.col1 || next.row2 !== out.row2 || next.col2 !== out.col2) {
        out = next;
        grew = true;
      }
    }
  }
  return out;
}

/** The list with the box merged: it grows over the merges it touches and takes their place. One cell alone changes nothing. */
export function withMerge(merges: readonly CellMerge[], box: CellBox): CellMerge[] {
  const snapped = snapBox(merges, box);
  if (snapped.row1 === snapped.row2 && snapped.col1 === snapped.col2) return [...merges];
  const kept = merges.filter((merge) => !boxesTouch(boxOf(merge), snapped));
  return normalizeMerges([...kept, mergeOfBox(snapped)], Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
}

/** The list with every merge the box touches taken apart. */
export function withoutMergesIn(merges: readonly CellMerge[], box: CellBox): CellMerge[] {
  return merges.filter((merge) => !boxesTouch(boxOf(merge), box));
}

/** How many cells in the box, past its top-left, hold words a merge would drop. */
export function wordsLost(rows: readonly (readonly string[])[], box: CellBox): number {
  let count = 0;
  for (let row = box.row1; row <= box.row2; row += 1) {
    for (let col = box.col1; col <= box.col2; col += 1) {
      if ((row !== box.row1 || col !== box.col1) && (rows[row]?.[col] ?? "").trim()) count += 1;
    }
  }
  return count;
}

/** Rows with every covered cell blank: the words live in the top-left cell only. */
export function clearCovered(rows: readonly (readonly string[])[], merges: readonly CellMerge[]): string[][] {
  if (merges.length === 0) return rows.map((row) => [...row]);
  return rows.map((row, r) => row.map((cell, c) => (cell && isCovered(merges, r, c) ? "" : cell)));
}

/** The row count a table keeps so no merge loses its last rows: the bottom of the lowest merge. */
export function mergeFloor(merges: readonly CellMerge[]): number {
  return merges.reduce((most, merge) => Math.max(most, merge.row + merge.rows), 0);
}

/**
 * Merges after rows go out: a merge loses the rows taken from it and moves up
 * past the rows above it that went. A merge left one cell is gone.
 */
export function mergesAfterDelete(merges: readonly CellMerge[], gone: readonly number[]): CellMerge[] {
  if (gone.length === 0) return [...merges];
  const out = new Set(gone);
  const above = (row: number): number => [...out].filter((at) => at < row).length;
  const kept = merges.flatMap((merge): CellMerge[] => {
    const left: number[] = [];
    for (let row = merge.row; row < merge.row + merge.rows; row += 1) if (!out.has(row)) left.push(row);
    if (left.length === 0) return [];
    return [{ ...merge, row: left[0]! - above(left[0]!), rows: left.length }];
  });
  return normalizeMerges(kept, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
}

/** Merges after `count` blank rows go in before row `at`: one below moves down, one they land inside grows, as Excel's do. */
export function mergesAfterInsert(merges: readonly CellMerge[], at: number, count: number): CellMerge[] {
  if (count <= 0) return [...merges];
  return merges.map((merge) => {
    if (merge.row >= at) return { ...merge, row: merge.row + count };
    if (at < merge.row + merge.rows) return { ...merge, rows: merge.rows + count };
    return merge;
  });
}

/**
 * Merges after the columns change (rename, reorder, add, take out), by column
 * key. A merge keeps the columns of its own that stay; a new column put in
 * among them widens it; a column of another block moved in among them breaks
 * it, since its words would hide.
 */
export function mergesAfterColumns(merges: readonly CellMerge[], before: readonly string[], after: readonly string[]): CellMerge[] {
  const old = new Set(before);
  const kept = merges.flatMap((merge): CellMerge[] => {
    const own = before.slice(merge.col, merge.col + merge.cols);
    const places = own.map((key) => after.indexOf(key)).filter((at) => at >= 0);
    if (places.length === 0) return [];
    const first = Math.min(...places);
    const last = Math.max(...places);
    for (let at = first; at <= last; at += 1) if (old.has(after[at]!) && !own.includes(after[at]!)) return [];
    return [{ ...merge, col: first, cols: last - first + 1 }];
  });
  return normalizeMerges(kept, Number.MAX_SAFE_INTEGER, after.length);
}

/**
 * Merges as they print or export when only some columns show, or in another
 * order: `shown[at]` is the table column at place `at`. A merge spans the
 * places its columns land on, and is dropped when they no longer sit side by side.
 */
export function mergesForColumns(merges: readonly CellMerge[], shown: readonly number[]): CellMerge[] {
  const out = merges.flatMap((merge): CellMerge[] => {
    const places = shown.flatMap((col, at) => (col >= merge.col && col < merge.col + merge.cols ? [at] : []));
    if (places.length === 0) return [];
    if (places.some((at, index) => index > 0 && at !== places[index - 1]! + 1)) return [];
    return [{ ...merge, col: places[0]!, cols: places.length }];
  });
  return normalizeMerges(out, Number.MAX_SAFE_INTEGER, shown.length);
}
