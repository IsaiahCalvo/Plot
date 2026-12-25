import { decideField } from "../excel-import.ts";
import { parseDelimited } from "../delimited.ts";
import type { ScheduleClashChoice } from "../schedule.ts";
import { cleanHeaders, columnsOf, nextColumnKey, type CustomCell, type CustomTableAction } from "./custom-actions.ts";
import { customCopyKey, type CustomColumn, type CustomTable } from "./custom.ts";
import { TableClashError, type TableClash, type TableImportReport } from "./excel.ts";
import { normalizeMerges, type CellMerge } from "./custom-merges.ts";

/**
 * Paste and Excel for a custom table (BUILD-PLAN slice 17). A paste lands
 * cell for cell from the picked cell, as Excel pastes, and rows past the end
 * add rows. A block whose first row names the columns lands by name: on an
 * empty table it makes the columns, on a full one it adds its rows at the
 * foot. Import matches rows by their number (the table has no key) with
 * Survey's three-way rule against the last export or import.
 */

type Edit = Extract<CustomTableAction, { type: "editCustomTable" }>;
const fold = (value: string): string => value.replace(/\s+/g, " ").trim().toLowerCase();

/** Rows from the clipboard, trailing blank lines dropped. */
export function clipboardRows(text: string): string[][] {
  const rows = parseDelimited(text, "\t");
  while (rows.length > 0 && rows.at(-1)!.every((cell) => !cell.trim())) rows.pop();
  return rows;
}

/** True when a pasted first row reads as column names: every cell typed, no two alike, none a bare number. */
export function looksLikeHeaders(row: readonly string[]): boolean {
  const cells = row.map((cell) => cell.trim());
  return cells.length > 0 && cells.every((cell) => cell && !/^[-+]?[\d.,$%]+$/.test(cell)) && new Set(cells.map(fold)).size === cells.length;
}

/** The block's header cells matched to the table's columns, by name; null when a typed cell names no column. */
function byHeader(columns: readonly CustomColumn[], header: readonly string[]): number[] | null {
  const at = header.map((cell) => (cell.trim() ? columns.findIndex((column) => fold(column.header) === fold(cell)) : -1));
  return at.some((index, i) => index < 0 && header[i]!.trim()) || at.every((index) => index < 0) ? null : at;
}

export type CustomPastePlan = { readonly action: Edit | null; readonly said: string };

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

export function planCustomPaste(table: CustomTable, text: string, anchor: { readonly row: number; readonly col: number }): CustomPastePlan {
  const block = clipboardRows(text);
  if (block.length === 0) return { action: null, said: "Nothing to paste." };
  const what = (count: string): string => `Paste ${count} into ${table.title}`;
  const header = byHeader(table.columns, block[0]!);
  // Rows with their own header row, by column name, at the foot.
  if (header && block.length > 1) {
    const rows = block.slice(1).map((line) => table.columns.map((_, col) => line[header.indexOf(col)] ?? ""));
    const all = [...table.rows.map((row) => [...row]), ...rows];
    return { action: { type: "editCustomTable", table: table.id, rows: all, what: what(plural(rows.length, "row")) }, said: `Added ${plural(rows.length, "row")} at the foot, by column name.` };
  }
  // An empty table takes its columns from a pasted header row.
  if (table.rows.length === 0 && anchor.row === 0 && anchor.col === 0 && block.length > 1 && looksLikeHeaders(block[0]!)) {
    const names = cleanHeaders(block[0]!);
    // No rows yet, so no cell rides on a column key: fresh keys are safe.
    const fixed = columnsOf(names);
    const rows = block.slice(1).map((line) => names.map((_, at) => line[at] ?? ""));
    return {
      action: { type: "editCustomTable", table: table.id, columns: fixed, rows, what: what(plural(rows.length, "row")) },
      // Said first, so the toast shows it: a paste that renames the columns is worth a look (a plain "Pasted" stays quiet).
      said: `The first row named the ${plural(names.length, "column")}. Pasted ${plural(rows.length, "row")}. Ctrl+Z takes it back.`,
    };
  }
  // Cell for cell from the picked cell; columns past the last are added.
  let columns = [...table.columns];
  const width = Math.max(...block.map((line) => line.length));
  while (anchor.col + width > columns.length) columns.push({ key: nextColumnKey(columns), header: `Column ${columns.length + 1}`, weight: 1 });
  const cells: CustomCell[] = [];
  block.forEach((line, r) => line.forEach((value, c) => cells.push({ row: anchor.row + r, col: columns[anchor.col + c]!.key, value })));
  const added = columns.length - table.columns.length;
  const grew = Math.max(0, anchor.row + block.length - table.rows.length);
  const action: Edit = { type: "editCustomTable", table: table.id, cells, ...(added > 0 ? { columns } : {}), what: what(plural(cells.length, "cell")) };
  const parts = [`Pasted ${plural(cells.length, "cell")}.`];
  if (grew > 0) parts.push(`${plural(grew, "row")} added.`);
  if (added > 0) parts.push(`${plural(added, "column")} added.`);
  return { action, said: parts.join(" ") };
}

export type CustomImportPlan = { readonly action: Edit | null; readonly report: TableImportReport };


/**
 * What a file changes in a custom table. Rows match by number; a column the
 * table lacks is added; rows past the end come in as new rows; rows the file
 * lacks stay. Throws `TableClashError` when a cell changed on both sides and
 * no resolution names it.
 */
export function planCustomImport(input: {
  table: CustomTable;
  rows: readonly (readonly string[])[];
  copy?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  resolutions?: readonly { readonly tag: string; readonly field: string; readonly choice: ScheduleClashChoice }[];
  /** The workbook's merged blocks, by row in `rows` and column in the file. */
  merges?: readonly CellMerge[];
}): CustomImportPlan {
  const { table } = input;
  const headerAt = input.rows.findIndex((row) => row.some((cell) => cell.trim()));
  if (headerAt < 0) throw new Error("The file has no rows. Keep the header row the export wrote.");
  const header = input.rows[headerAt]!;
  // A blank row a merged block covers stays, so the block keeps its rows.
  const inBlock = (at: number): boolean => (input.merges ?? []).some((merge) => at >= merge.row && at < merge.row + merge.rows);
  const kept = input.rows.map((line, at) => at > headerAt && (line.some((cell) => cell.trim()) || inBlock(at)));
  const lineOf = new Map(kept.flatMap((on, at) => (on ? [at] : [])).map((at, index) => [at, index]));
  const lines0 = input.rows.filter((_, at) => kept[at]);
  /** The file's blocks on the table's rows and columns; `place` gives a file column's table column, or -1. */
  const blocksOn = (place: (col: number) => number): CellMerge[] =>
    (input.merges ?? []).flatMap((merge): CellMerge[] => {
      const row = lineOf.get(merge.row);
      const cols = Array.from({ length: merge.cols }, (_, at) => place(merge.col + at));
      if (row === undefined || cols.some((col, at) => col < 0 || (at > 0 && col !== cols[at - 1]! + 1))) return [];
      return [{ row, col: cols[0]!, rows: merge.rows, cols: merge.cols }];
    });
  // An empty table takes the file's columns and rows as they are, as a paste with headers does.
  if (table.rows.length === 0) {
    const columns = columnsOf(header);
    const rows = lines0.map((line) => columns.map((_, at) => (line[at] ?? "").trim()));
    const cells = rows.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
    const report: TableImportReport = { changed: rows.map((_, index) => customCopyKey(index)), cells, kept: 0, notImported: [] };
    const merges = normalizeMerges(blocksOn((col) => (col < columns.length ? col : -1)), rows.length, columns.length);
    return { action: { type: "editCustomTable", table: table.id, columns, rows, ...(merges.length ? { merges } : {}), what: `Import ${plural(rows.length, "row")} into ${table.title}` }, report };
  }
  const columns = [...table.columns];
  const mapped = header.map((cell) => {
    if (!cell.trim()) return -1;
    const at = columns.findIndex((column) => fold(column.header) === fold(cell));
    if (at >= 0) return at;
    columns.push({ key: nextColumnKey(columns), header: cell.replace(/\s+/g, " ").trim(), weight: 1 });
    return columns.length - 1;
  });
  const lines = lines0;
  const rows = table.rows.map((row) => columns.map((_, at) => row[at] ?? ""));
  const clashes: TableClash[] = [];
  const changed = new Set<string>();
  let cells = 0;
  lines.forEach((line, index) => {
    const tag = customCopyKey(index);
    if (index >= rows.length) rows.push(columns.map(() => ""));
    const row = rows[index]!;
    const base = input.copy?.[tag];
    mapped.forEach((col, at) => {
      if (col < 0) return;
      const excel = (line[at] ?? "").trim();
      const mine = (row[col] ?? "").trim();
      const decision = decideField(base?.[columns[col]!.header] ?? mine, mine, excel);
      if (decision === "same" || decision === "mine") return;
      if (decision === "clash") {
        const choice = input.resolutions?.find((item) => item.tag === tag && item.field === columns[col]!.header)?.choice;
        if (!choice) {
          clashes.push({ tag, field: columns[col]!.header, mine, excel });
          return;
        }
        if (choice === "keep-mine") return;
      }
      row[col] = excel;
      cells += 1;
      changed.add(tag);
    });
  });
  if (clashes.length > 0) throw new TableClashError(clashes);
  const report: TableImportReport = { changed: [...changed], cells, kept: 0, notImported: [] };
  // A block merged in Excel comes in where it sits on no merge of the table's own; Unmerge in Plot takes one apart.
  const before = table.merges ?? [];
  const merges = normalizeMerges([...before, ...blocksOn((col) => mapped[col] ?? -1)], rows.length, columns.length);
  const merged = merges.length !== before.length;
  if (cells === 0 && columns.length === table.columns.length && !merged) return { action: null, report };
  const what = cells === 0 && merged ? `Import merged cells into ${table.title}` : `Import ${plural(cells, "cell")} into ${table.title}`;
  return { action: { type: "editCustomTable", table: table.id, ...(columns.length > table.columns.length ? { columns } : {}), rows, ...(merged ? { merges } : {}), what }, report };
}
