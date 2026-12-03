import { withAutoLocations, type AutoRooms } from "../auto-location.ts";
import { decideField } from "../excel-import.ts";
import type { PlotDocument } from "../model.ts";
import type { ScheduleClashChoice, ScheduleCopies, TableCopies } from "../schedule.ts";
import { tableData, tableSpec } from "./index.ts";
import { plural, type TableData, type TableId, type TableSpec } from "./spec.ts";
import { customCopyKey, isCustomKind } from "./custom.ts";
import { oldHeadingOf, sameHeading } from "./old-headings.ts";
import { STATUS_WORDS } from "../device-status.ts";

/**
 * Excel back into a table read off the model (the Cable, Access, AV, LENS,
 * amplifier, station and clock schedules), with Survey's rules: rows match by
 * the table's key (Cable Tag, Device Name, Point Name), and each white cell
 * takes the three-way rule against the last export or import (the base copy
 * in `scheduleCopies.tables`). One side changed it: that side wins. Both
 * changed it to different values: stop and ask. Gray cells are Plot's own
 * values: they never come in, and the import counts them.
 */

type Copy = TableCopies[string];

export type TableClash = { readonly tag: string; readonly field: string; readonly mine: string; readonly excel: string };
export type TableClashResolution = { readonly tag: string; readonly field: string; readonly choice: ScheduleClashChoice };

export class TableClashError extends Error {
  readonly name = "TableClashError";
  readonly clashes: readonly TableClash[];

  constructor(clashes: readonly TableClash[]) {
    super("Plot and Excel both changed this cell. Pick which one to keep.");
    this.clashes = clashes;
  }
}

/** One cell Excel changes: the row by its table key, the column by its spec key. */
export type TableCellEdit = { readonly row: string; readonly column: string; readonly value: string };

export type TableImportReport = {
  /** The rows (by their key cell) that take a change. */
  readonly changed: readonly string[];
  /** White cells that take Excel's value. */
  readonly cells: number;
  /** Cells Excel changed that are Plot's own (gray): they stay as Plot has them. */
  readonly kept: number;
  /** Rows in the file Plot can't match, with why. */
  readonly notImported: readonly { readonly tag: string; readonly why: string }[];
  /** Headings in the file that name no column of the table: their cells change nothing. */
  readonly ignored?: readonly string[];
};

/** `fileCopy`: the file's white cells by row key, the base the next import compares against. */
export type TableImportPlan = { readonly edits: readonly TableCellEdit[]; readonly report: TableImportReport; readonly fileCopy: Copy };

/** The table's white columns, by index. */
function whiteColumns(data: TableData): number[] {
  return data.columns.flatMap((column, index) => (column.edit ? [index] : []));
}

/** True when the table has a white cell, so Import and paste by key work on it. */
export function tableTakesImport(document: PlotDocument, id: TableId): boolean {
  const spec = tableSpec(id);
  // The Bill of Materials' white cells are its loose items, typed in the grid or by plot bom add: nothing in it matches a file's rows.
  if (id === "bom") return false;
  return spec.source === "devices" || whiteColumns(tableData(document, id)).length > 0;
}

function keyIndex(spec: TableSpec, data: TableData): number {
  const at = data.columns.findIndex((column) => sameHeading(column.header, spec.matchBy));
  return at >= 0 ? at : 0;
}

/**
 * Each row's key in the copy: its key cell, then "#2", "#3" for the next rows
 * with the same one (a composite cable's parts share one Cable Tag), so the
 * file's second row with that key matches Plot's second.
 */
function occurrenceKeys(cells: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return cells.map((cell) => {
    const tag = cell.trim();
    if (!tag) return "";
    const count = (seen.get(fold(tag)) ?? 0) + 1;
    seen.set(fold(tag), count);
    return count > 1 ? `${tag}#${count}` : tag;
  });
}

const STATUS_TAIL = new RegExp(
  // "Owner furnished, EDC installs": the owner's words in workbooks written before fix 160 still read as a status.
  `\\s+\\((?:Existing|Future|Replaces Existing|Relocated from [^()]*|Owner furnished, EDC installs|${Object.values(STATUS_WORDS)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})\\)$`,
  "i",
);

/** "DPC-1-01 (Existing)" as "DPC-1-01": the status word a renovation's schedule adds after a kept Device's name (set-schedules/demo.ts). */
export function withoutStatusWord(cell: string): string {
  return cell.trim().replace(STATUS_TAIL, "");
}

/** The white cells of every row, by its key cell. */
export function snapshotTable(shown: PlotDocument, id: TableId): Copy {
  const data = tableData(shown, id);
  const white = whiteColumns(data);
  const key = keyIndex(tableSpec(id), data);
  // A custom table has no key column: its rows are known by number (slice 17).
  const keys = isCustomKind(id) ? data.rows.map((_, index) => customCopyKey(index)) : occurrenceKeys(data.rows.map((row) => row.cells[key] ?? ""));
  const out: Record<string, Record<string, string>> = {};
  data.rows.forEach((row, index) => {
    if (keys[index]) out[keys[index]!] = Object.fromEntries(white.map((at) => [data.columns[at]!.header, (row.cells[at] ?? "").trim()]));
  });
  return out;
}

/**
 * The copies with this table's white cells as the file shows them (each blank Location its room).
 * After an import, `fileCopy` holds the file's own cells, and they are the base: a door's four
 * cable rows share one Location, so when he typed it on one row the file's other three still
 * read the old room, and each import of the same file flipped the Location back and forth (bughunt 13).
 */
export function markTableCopiedOn(document: PlotDocument, id: TableId, rooms?: AutoRooms, fileCopy?: Copy): ScheduleCopies {
  const shown = rooms ? withAutoLocations(document, rooms) : document;
  if (whiteColumns(tableData(shown, id)).length === 0) return document.scheduleCopies;
  const now = snapshotTable(shown, id);
  const copy = fileCopy ? Object.fromEntries(Object.entries(now).map(([key, cells]) => [key, { ...cells, ...pick(fileCopy[key], cells) }])) : now;
  return { ...document.scheduleCopies, tables: { ...document.scheduleCopies.tables, [id]: copy } };
}

/** The file's cells for the columns the copy keeps. */
function pick(file: Readonly<Record<string, string>> | undefined, cells: Readonly<Record<string, string>>): Record<string, string> {
  return file ? Object.fromEntries(Object.entries(file).filter(([header]) => header in cells)) : {};
}

const fold = (value: string) => value.trim().toLowerCase();

/** A column's cell in the saved copy, under its heading or the one it had before the suite words. */
function baseCell(base: Readonly<Record<string, string>> | undefined, header: string): string | undefined {
  if (!base) return undefined;
  if (header in base) return base[header];
  const old = oldHeadingOf(header);
  return old === null ? undefined : base[old];
}

/**
 * What an Excel file (its rows as text, header included) changes in a table.
 * `shown` is the document as the export showed it (each blank Location its
 * room). Throws `TableClashError` when a cell changed on both sides and no
 * resolution names it; nothing is applied then.
 */
export function planTableImport(input: {
  shown: PlotDocument;
  id: TableId;
  rows: readonly (readonly string[])[];
  copy?: Copy;
  resolutions?: readonly TableClashResolution[];
}): TableImportPlan {
  const spec = tableSpec(input.id);
  let data = tableData(input.shown, input.id);
  if (whiteColumns(data).length === 0) throw new Error(`Plot works out every cell of the ${spec.title}, so there is nothing to import. Change it on the plan.`);
  // A file from before the suite words still reads: its "Device Name" is the Block Name (old-headings.ts).
  const headerAt = input.rows.findIndex((row) => row.some((cell) => sameHeading(cell, spec.matchBy)));
  if (headerAt < 0) throw new Error(`Plot can't find the ${spec.matchBy} column. Keep the header row the export wrote.`);
  const header = input.rows[headerAt]!;
  const fileKey = header.findIndex((cell) => sameHeading(cell, spec.matchBy));
  // File column to table column, by header; a column the file lacks changes nothing.
  const mapOn = (table: TableData) => header.map((cell) => table.columns.findIndex((column) => sameHeading(column.header, cell)));
  let mapped = mapOn(data);
  // A column a schedule prints only once a row has a value (the Intrusion Zone Schedule's Area and Zone Type) still
  // reads from a file: the first import of burglary areas read "Import 0 cells" until one point had an Area typed
  // (blind test set 9 job 03 bug 3).
  if (header.some((cell, at) => cell.trim() && mapped[at]! < 0)) {
    const every = tableData({ ...input.shown, everyColumn: true } as PlotDocument, input.id);
    const wider = mapOn(every);
    if (wider.filter((at) => at >= 0).length > mapped.filter((at) => at >= 0).length) {
      data = every;
      mapped = wider;
    }
  }
  const ignored = header.filter((cell, at) => cell.trim() && mapped[at]! < 0).map((cell) => cell.trim());
  const key = keyIndex(spec, data);
  const plotKeys = occurrenceKeys(data.rows.map((row) => row.cells[key] ?? ""));
  const byKey = new Map(plotKeys.flatMap((tag, index) => (tag ? [[fold(tag), index] as const] : [])));
  // A kept Device's row reads "DPC-1-01 (Existing)"; a file typed from the old point schedule names it "DPC-1-01"
  // (Begich intrusion, set 9 job 03 bug 5). Its bare name matches that row when no other row has it; either way round.
  const byBare = new Map<string, number | null>();
  plotKeys.forEach((tag, index) => {
    const bare = fold(withoutStatusWord(tag));
    if (!tag || bare === fold(tag)) return;
    byBare.set(bare, byBare.has(bare) ? null : index);
  });
  const lookUp = (fileTag: string): number | undefined => {
    const exact = byKey.get(fold(fileTag));
    if (exact !== undefined) return exact;
    const bare = fold(withoutStatusWord(fileTag));
    return byKey.get(bare) ?? byBare.get(bare) ?? undefined;
  };
  const known = new Set(data.rows.flatMap((row) => [fold(row.cells[key] ?? ""), fold(withoutStatusWord(row.cells[key] ?? ""))]).filter(Boolean));
  const groups = new Set(data.rows.map((row) => fold(row.group ?? "")).filter(Boolean));
  // A Floor or group heading on a row of its own, as the export writes it, is no row.
  const lines = input.rows.slice(headerAt + 1).filter((line) => {
    const tag = (line[fileKey] ?? "").trim();
    return tag && !(groups.has(fold(tag)) && !known.has(fold(tag)) && line.every((cell, at) => at === fileKey || !cell.trim()));
  });
  const fileKeys = occurrenceKeys(lines.map((line) => line[fileKey] ?? ""));
  const edits: TableCellEdit[] = [];
  const changed = new Set<string>();
  const notImported: { tag: string; why: string }[] = [];
  const clashes: TableClash[] = [];
  const fileCopy: Record<string, Record<string, string>> = {};
  let kept = 0;
  lines.forEach((line, lineAt) => {
    const tag = (line[fileKey] ?? "").trim();
    const hit = lookUp(fileKeys[lineAt]!);
    if (hit === undefined) {
      notImported.push({ tag, why: known.has(fold(tag)) ? `This ${spec.matchBy} is on more rows in the file than in Plot. Plot matched the first ones.` : `No row in Plot has this ${spec.matchBy}. Add it on the plan.` });
      return;
    }
    const row = data.rows[hit]!;
    const rowTag = plotKeys[hit]!;
    const base = input.copy?.[rowTag];
    mapped.forEach((index, at) => {
      if (index < 0) return;
      const column = data.columns[index]!;
      const excel = (line[at] ?? "").trim();
      const mine = (row.cells[index] ?? "").trim();
      if (column.edit) (fileCopy[rowTag] ??= {})[column.header] = excel;
      // The key the row matched by, with or without its status word, is no change.
      if (index === key && excel !== mine && fold(withoutStatusWord(excel)) === fold(withoutStatusWord(mine))) return;
      if (!column.edit || row.locked?.includes(column.key)) {
        if (excel !== mine) kept += 1;
        return;
      }
      // No copy yet (a file from someone else): Excel's cell is the change.
      const decision = decideField(baseCell(base, column.header) ?? mine, mine, excel);
      if (decision === "same" || decision === "mine") return;
      if (decision === "clash") {
        const choice = input.resolutions?.find((item) => item.tag === rowTag && item.field === column.header)?.choice;
        if (!choice) {
          clashes.push({ tag: rowTag, field: column.header, mine, excel });
          return;
        }
        if (choice === "keep-mine") return;
      }
      edits.push({ row: row.key, column: column.key, value: excel });
      changed.add(rowTag);
    });
  });
  if (clashes.length > 0) throw new TableClashError(clashes);
  return { edits, report: { changed: [...changed], cells: edits.length, kept, notImported, ...(ignored.length ? { ignored } : {}) }, fileCopy };
}

/** "Changed 2 cells on 2 cables. 1 cell was Plot's own value and stayed. Plot could not match 1 row." */
export function tableImportSummary(report: TableImportReport, unit: string): string {
  const parts: string[] = [];
  const rows = report.changed.length;
  parts.push(report.cells === 0 ? "Nothing changed." : `Changed ${report.cells} cell${report.cells === 1 ? "" : "s"} on ${plural(rows, unit)}.`);
  if (report.kept > 0) parts.push(`${report.kept} cell${report.kept === 1 ? " was" : "s were"} Plot's own value${report.kept === 1 ? "" : "s"} and stayed.`);
  const missed = report.notImported.length;
  const names = report.notImported.slice(0, 3).map((row) => row.tag).join(", ");
  if (missed > 0) parts.push(`Plot could not match ${missed} row${missed === 1 ? "" : "s"}: ${names}${missed > 3 ? " and more" : ""}.`);
  const ignored = report.ignored ?? [];
  if (ignored.length > 0) parts.push(`This schedule has no ${ignored.length === 1 ? "column" : "columns"} named ${ignored.map((name) => `"${name}"`).join(", ")}, so Plot skipped ${ignored.length === 1 ? "it" : "them"}.`);
  return parts.join(" ");
}

/** The step's name: "Import 2 cells into Cable Schedule". */
export function tableImportLabel(report: TableImportReport, id: TableId): string {
  return `Import ${report.cells} cell${report.cells === 1 ? "" : "s"} into ${tableSpec(id).title}`;
}
