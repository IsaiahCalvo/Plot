import { autoRoomsFor, withAutoLocations, type AutoRooms } from "../document/auto-location.ts";
import { parseDelimited, tableText } from "../document/delimited.ts";
import { applyBatchWithHistory, type PlotHistory } from "../document/history.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { isReadOnlyScheduleKind, type ReadOnlyScheduleKind } from "../document/schedule.ts";
import { tableData, tableSpec, type TableId } from "../document/tables/index.ts";
import { planTableImport, TableClashError, tableImportLabel, tableImportSummary, type TableCellEdit, type TableClash, type TableClashResolution, type TableImportPlan } from "../document/tables/excel.ts";
import { fromHeader, readXlsxSheet, xlsxMergesOf, xlsxRowsUnfilled } from "../document/xlsx.ts";
import { customIdOf, customTableOf, isCustomKind } from "../document/tables/custom.ts";
import { planCustomImport } from "../document/tables/custom-excel.ts";
import { actionsForEdits, gridViewOf, type GridColumnKey, type GridEdit } from "./schedule-grid-map.ts";

/**
 * Cells by table key and column (an Excel import, `plot schedule set`) as
 * the Plot actions the grid would take for the same typing: a typed cell in
 * the grid and a cell from Excel write the model the same way, door fields
 * to every Device on the door, a Cable Tag to its run.
 */
export function tableEditActions(document: PlotDocument, id: TableId, edits: readonly TableCellEdit[]): PlotAction[] {
  // A column the table prints only once a row has a value (an import's first Area) is read on the table with every
  // column showing, so its cells land (tables/excel.ts planTableImport).
  const plain = tableData(document, id).columns;
  const view = edits.some((edit) => !plain.some((column) => column.key === edit.column)) ? ({ ...document, everyColumn: true } as PlotDocument) : document;
  const columns = view === document ? plain : tableData(view, id).columns;
  const grid: GridEdit[] = edits.flatMap((edit) => {
    const at = columns.findIndex((column) => column.key === edit.column);
    if (at < 0) return [];
    // A table read off the model draws its columns as set-1, set-2…; the Device tables keep their keys.
    const key = (isReadOnlyScheduleKind(id) ? `set-${at + 1}` : edit.column) as GridColumnKey;
    return [{ deviceId: edit.row, key, value: edit.value }];
  });
  return actionsForEdits(gridViewOf(view, id), grid);
}

/** A picked file's rows as text: a workbook's first tab, or CSV and TSV. */
export async function tableFileRows(name: string, bytes: Uint8Array): Promise<string[][]> {
  if (/\.(csv|tsv|txt)$/i.test(name)) return fromHeader(parseDelimited(tableText(bytes), /\.csv$/i.test(name) ? "csv" : "auto"));
  return readXlsxSheet(bytes);
}

export type TableImportOutcome =
  | { readonly kind: "done"; readonly document: PlotDocument; readonly message: string; readonly missed: boolean }
  | { readonly kind: "clash"; readonly clashes: readonly TableClash[]; readonly others: number };

/**
 * The desk's Import on a table read off the model: plan it against the table
 * as the export showed it (each blank Location its room), and apply every
 * cell as one undo step named "Import 2 cells into Cable Schedule". A cell
 * changed on both sides comes back as a clash for the dialog, nothing applied;
 * `others` counts the rows that change besides.
 */
export function importTableRows(input: {
  document: PlotDocument;
  id: ReadOnlyScheduleKind;
  rows: readonly (readonly string[])[];
  /** Rooms read off the PDF plan, by Device id (Zones are added here). */
  planRooms?: AutoRooms;
  resolutions?: readonly TableClashResolution[];
  history: PlotHistory;
}): TableImportOutcome {
  if (isCustomKind(input.id)) return importCustomRows(input);
  const shown = withAutoLocations(input.document, autoRoomsFor(input.document, input.planRooms));
  const copy = input.document.scheduleCopies.tables?.[input.id];
  let plan;
  try {
    plan = planTableImport({ shown, id: input.id, rows: input.rows, copy, ...(input.resolutions ? { resolutions: input.resolutions } : {}) });
  } catch (error) {
    if (!(error instanceof TableClashError)) throw error;
    const kept = error.clashes.map((clash) => ({ tag: clash.tag, field: clash.field, choice: "keep-mine" as const }));
    const others = planTableImport({ shown, id: input.id, rows: input.rows, copy, resolutions: kept }).report.changed.length;
    return { kind: "clash", clashes: error.clashes, others };
  }
  const document = applyBatchWithHistory({
    history: input.history,
    document: input.document,
    actions: tableImportSteps(input.document, input.id, plan.edits, input.planRooms, plan.fileCopy),
    label: tableImportLabel(plan.report, input.id),
    // Nothing to change: the copy is kept, but no empty undo step.
    policy: plan.edits.length ? "normal" : "skip",
  });
  return { kind: "done", document, message: `Imported from Excel. ${tableImportSummary(plan.report, tableSpec(input.id).unit)}`, missed: plan.report.notImported.length > 0 };
}

/** The import's actions, then the copy it leaves as the base for the next import: one undo step. */
export function tableImportSteps(document: PlotDocument, id: TableId, edits: readonly TableCellEdit[], rooms?: Readonly<Record<string, string>>, fileCopy?: TableImportPlan["fileCopy"]): PlotAction[] {
  const actions = tableEditActions(document, id, edits);
  return [...actions, { type: "exportSchedule", kind: id, ...(rooms ? { rooms } : {}), ...(fileCopy ? { fileCopy } : {}) } as PlotAction];
}

/**
 * Import into a custom table (slice 17): rows by number, new rows and columns
 * come in, a cell changed on both sides asks. One undo step, and the file
 * becomes the base the next import compares against.
 */
function importCustomRows(input: Parameters<typeof importTableRows>[0]): TableImportOutcome {
  const found = customTableOf(input.document, customIdOf(input.id));
  if (!found) throw new Error("That table is gone. It may have been deleted with its Page.");
  const copy = input.document.scheduleCopies.tables?.[input.id];
  const rows = xlsxRowsUnfilled(input.rows);
  let plan;
  try {
    plan = planCustomImport({ table: found.table, rows, merges: xlsxMergesOf(input.rows), ...(copy ? { copy } : {}), ...(input.resolutions ? { resolutions: input.resolutions } : {}) });
  } catch (error) {
    if (!(error instanceof TableClashError)) throw error;
    const kept = error.clashes.map((clash) => ({ tag: clash.tag, field: clash.field, choice: "keep-mine" as const }));
    const others = planCustomImport({ table: found.table, rows, ...(copy ? { copy } : {}), resolutions: kept }).report.changed.length;
    return { kind: "clash", clashes: error.clashes, others };
  }
  const actions: PlotAction[] = [...(plan.action ? [plan.action] : []), { type: "exportSchedule", kind: input.id } as PlotAction];
  const document = applyBatchWithHistory({ history: input.history, document: input.document, actions, label: plan.action?.what ?? `Import into ${found.table.title}`, policy: plan.action ? "normal" : "skip" });
  return { kind: "done", document, message: `Imported from Excel. ${tableImportSummary(plan.report, "row")}`, missed: false };
}
