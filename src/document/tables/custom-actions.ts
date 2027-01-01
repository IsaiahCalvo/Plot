import { emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, withSetWideTitle, type Sheet } from "../sheet.ts";
import { nextFreeSheetId } from "../sheet-actions.ts";
import { EDC_ARCH_D_TEMPLATE } from "../template.ts";
import { customTablesOf, STARTER_COLUMNS, type CustomColumn, type CustomTable } from "./custom.ts";
import { isPlotRunTitle } from "./custom-pages.ts";
import { clearCovered, mergeFloor, mergesAfterColumns, mergesAfterDelete, mergesAfterInsert, normalizeMerges, type CellMerge } from "./custom-merges.ts";

/**
 * The steps that make and change a custom table (BUILD-PLAN slice 17). Each
 * is one Plot action, so a typed cell, a 300-row paste, a renamed column or
 * an Excel import is one undo step. The grid, the Columns panel, Excel and
 * `plot table` all write through these.
 */

export type CustomCell = { readonly row: number; readonly col: string; readonly value: string };

export type CustomTableAction =
  | {
      readonly type: "addCustomTable";
      readonly section: string;
      readonly title?: string;
      /** Its column names; absent: Item, Description, Location, Notes. */
      readonly headers?: readonly string[];
      readonly rows?: readonly (readonly string[])[];
    }
  | {
      readonly type: "editCustomTable";
      /** The table's id, "t1". */
      readonly table: string;
      readonly title?: string;
      /** The new column list: same key keeps its cells (rename, reorder); a key left out drops its column; a new key starts blank. */
      readonly columns?: readonly CustomColumn[];
      /** Rows to drop, by index. */
      readonly deleteRows?: readonly number[];
      /** Blank rows to put in before row `at`. */
      readonly insertRows?: { readonly at: number; readonly count: number };
      /** The whole row list, in the (new) columns' order. */
      readonly rows?: readonly (readonly string[])[];
      /** Cells to set; a row past the end adds rows. */
      readonly cells?: readonly CustomCell[];
      /** The whole list of merged cells, by index in the changed table (Merge cells, Unmerge cells). */
      readonly merges?: readonly CellMerge[];
      /** The undo step's name: "Paste 12 cells into Owner Equipment". */
      readonly what?: string;
    };

export const CUSTOM_ACTION_TYPES = ["addCustomTable", "editCustomTable"] as const;

export function isCustomTableAction(action: { readonly type: string }): action is CustomTableAction {
  return (CUSTOM_ACTION_TYPES as readonly string[]).includes(action.type);
}

export class CustomTableError extends Error {
  readonly name = "CustomTableError";
}

type Section = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };
type Host = { readonly project: { readonly name: string }; readonly sections: readonly Section[] };

/** The next unused table id: "t1", "t2". */
export function nextTableId(host: Pick<Host, "sections">): string {
  const used = new Set(customTablesOf(host).map((item) => item.table.id));
  for (let n = 1; ; n += 1) if (!used.has(`t${n}`)) return `t${n}`;
}

/** The next unused column key in a table: "c5". */
export function nextColumnKey(columns: readonly CustomColumn[]): string {
  const used = new Set(columns.map((column) => column.key));
  for (let n = columns.length + 1; ; n += 1) if (!used.has(`c${n}`)) return `c${n}`;
}

/** Column names made fit to print: blanks named "Column 3", repeats "Location (2)". */
export function cleanHeaders(headers: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return headers.map((raw, index) => {
    const base = raw.replace(/\s+/g, " ").trim() || `Column ${index + 1}`;
    const fold = base.toLowerCase();
    const count = (seen.get(fold) ?? 0) + 1;
    seen.set(fold, count);
    return count > 1 ? `${base} (${count})` : base;
  });
}

/** Columns for a list of names, keyed c1, c2… */
export function columnsOf(headers: readonly string[]): CustomColumn[] {
  return cleanHeaders(headers).map((header, index) => ({ key: `c${index + 1}`, header, weight: 1 }));
}

/** Trailing rows with nothing typed go: a cleared last row leaves no blank line on paper. The rows a merge covers stay. */
function trimRows(rows: string[][], floor = 0): string[][] {
  let end = rows.length;
  while (end > floor && rows[end - 1]!.every((cell) => !cell.trim())) end -= 1;
  return end === rows.length ? rows : rows.slice(0, end);
}

const fit = (row: readonly string[] | undefined, width: number): string[] => Array.from({ length: width }, (_, at) => String(row?.[at] ?? ""));

/** A new Sheet in `section` holding a new table, numbered after the Section's own Sheets. */
function addCustomTableOn(host: Host, action: Extract<CustomTableAction, { type: "addCustomTable" }>): Host {
  const section = host.sections.find((item) => item.letter === action.section);
  if (!section) throw new CustomTableError(`There is no Section ${action.section}.`);
  const title = action.title?.replace(/\s+/g, " ").trim() || "Your table";
  const columns = columnsOf(action.headers && action.headers.length > 0 ? action.headers : STARTER_COLUMNS);
  const rows = trimRows((action.rows ?? []).map((row) => fit(row, columns.length)));
  const id = nextFreeSheetId(host.sections, section.letter);
  const table: CustomTable = { id: nextTableId(host), title, columns, rows };
  const sheet: Sheet = {
    id,
    name: title,
    kind: "schedule",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName: host.project.name, drawingTitle: title, template: EDC_ARCH_D_TEMPLATE }), titleSourceSheet(host as never)?.titleBlock),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
    customTable: table,
  };
  return { ...host, sections: host.sections.map((item) => (item === section ? { ...item, sheets: [...item.sheets, sheet] } : item)) };
}

function editTable(table: CustomTable, action: Extract<CustomTableAction, { type: "editCustomTable" }>): CustomTable {
  let columns = table.columns;
  let rows: string[][] = table.rows.map((row) => fit(row, columns.length));
  let merges: readonly CellMerge[] = table.merges ?? [];
  if (action.columns) {
    const next = action.columns.map((column) => ({ key: column.key, header: column.header.replace(/\s+/g, " ").trim(), weight: column.weight > 0 ? column.weight : 1 }));
    if (next.length === 0) throw new CustomTableError("A table needs one column at least.");
    if (new Set(next.map((column) => column.key)).size !== next.length) throw new CustomTableError("Two columns share one key. Try again.");
    const blank = next.find((column) => !column.header);
    if (blank) throw new CustomTableError("Type a name for the column.");
    const names = new Map<string, number>();
    for (const column of next) {
      const fold = column.header.toLowerCase();
      if (names.has(fold)) throw new CustomTableError(`There is already a column called ${column.header}. Pick another name.`);
      names.set(fold, 1);
    }
    const from = next.map((column) => columns.findIndex((old) => old.key === column.key));
    rows = rows.map((row) => from.map((at) => (at >= 0 ? row[at] ?? "" : "")));
    merges = mergesAfterColumns(merges, columns.map((column) => column.key), next.map((column) => column.key));
    columns = next;
  }
  if (action.deleteRows && action.deleteRows.length > 0) {
    const gone = new Set(action.deleteRows);
    rows = rows.filter((_, index) => !gone.has(index));
    merges = mergesAfterDelete(merges, action.deleteRows);
  }
  if (action.insertRows && action.insertRows.count > 0) {
    const at = Math.max(0, Math.min(rows.length, Math.floor(action.insertRows.at)));
    const blank = Array.from({ length: action.insertRows.count }, () => columns.map(() => ""));
    rows = [...rows.slice(0, at), ...blank, ...rows.slice(at)];
    merges = mergesAfterInsert(merges, at, action.insertRows.count);
  }
  if (action.rows) rows = action.rows.map((row) => fit(row, columns.length));
  for (const cell of action.cells ?? []) {
    const col = columns.findIndex((column) => column.key === cell.col);
    if (col < 0 || !Number.isInteger(cell.row) || cell.row < 0) continue;
    while (rows.length <= cell.row) rows.push(columns.map(() => ""));
    rows[cell.row] = rows[cell.row]!.map((value, at) => (at === col ? cell.value : value));
  }
  if (action.merges) merges = action.merges;
  // Blank rows inside the table stay (he put them there); trailing blanks go.
  rows = action.insertRows ? rows : trimRows(rows, Math.min(rows.length, mergeFloor(merges)));
  merges = normalizeMerges(merges, rows.length, columns.length);
  // The words of a merged block live in its top-left cell; the cells it covers stay blank, as in Excel.
  rows = clearCovered(rows, merges);
  const title = action.title === undefined ? table.title : action.title.replace(/\s+/g, " ").trim();
  if (!title) throw new CustomTableError("Type a name for the table.");
  const { merges: _old, ...rest } = table;
  return { ...rest, title, columns, rows, ...(merges.length > 0 ? { merges } : {}) };
}

/** The job with one custom table changed; a renamed table renames its Sheet when the Sheet still had the table's name. */
function editCustomTableOn(host: Host, action: Extract<CustomTableAction, { type: "editCustomTable" }>): Host {
  let found = false;
  const sections = host.sections.map((section) => {
    const at = section.sheets.findIndex((sheet) => sheet.customTable?.id === action.table);
    if (at < 0) return section;
    found = true;
    const sheet = section.sheets[at]!;
    const table = editTable(sheet.customTable!, action);
    if (JSON.stringify(table) === JSON.stringify(sheet.customTable)) return section;
    const renamed = table.title !== sheet.customTable!.title && isPlotRunTitle(sheet.titleBlock.drawingTitle, sheet.customTable!.title);
    const next: Sheet = { ...sheet, customTable: table, ...(renamed ? { name: table.title, titleBlock: { ...sheet.titleBlock, drawingTitle: table.title } } : {}) };
    return { ...section, sheets: section.sheets.map((item, index) => (index === at ? next : item)) };
  });
  if (!found) throw new CustomTableError("That table is gone. It may have been deleted with its Page.");
  return sections.some((section, index) => section !== host.sections[index]) ? { ...host, sections } : host;
}

export function applyCustomTableAction<D extends Host>(document: D, action: CustomTableAction): D {
  const next = action.type === "addCustomTable" ? addCustomTableOn(document, action) : editCustomTableOn(document, action);
  return next as D;
}
