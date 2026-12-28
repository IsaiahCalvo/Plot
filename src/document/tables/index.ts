import { toTsv } from "../delimited.ts";
import type { PlotDocument } from "../model.ts";
import { serializeSetScheduleTsv, serializeSetScheduleXlsx, serializeSetSchedulesBook, setScheduleTab } from "../set-schedules/excel.ts";
import { writeXlsxSheet, type XlsxTab } from "../xlsx.ts";
import { boardSpec } from "./board.ts";
import { cameraSpec } from "./camera.ts";
import { cableTypesSpec } from "./cable-types.ts";
import { doorSpec } from "./door.ts";
import { enclosureSpec } from "./enclosure.ts";
import { patchingSpec } from "./patching.ts";
import { PATCHING_TITLE, patchingTableOf } from "../patching.ts";
import { scheduleTableOf, scheduleTitle } from "../schedule.ts";
import { terminationSpec } from "./termination.ts";
import { MODEL_SET_KINDS, setTableSpec, type ModelSetKind } from "./set.ts";
import { tableLines, type TableData, type TableId, type TableSpec } from "./spec.ts";
import { excelViewOf } from "../schedule-placement.ts";
import { customSpec, customTablesOf, isCustomKind, customKind } from "./custom.ts";
import { laborSpec } from "../labor/table.ts";
import { mergesForColumns } from "./custom-merges.ts";

export * from "./spec.ts";
export { MODEL_SET_KINDS, type ModelSetKind } from "./set.ts";

/**
 * Every table in the job, in the Schedules pane's order: the three Device
 * schedules, the set schedules, then the Enclosure and Board schedules the
 * G and H Sheets open with.
 */
export const TABLE_SPECS: readonly TableSpec[] = [
  cameraSpec,
  doorSpec,
  patchingSpec,
  ...MODEL_SET_KINDS.map(setTableSpec),
  enclosureSpec,
  boardSpec,
  terminationSpec,
  cableTypesSpec,
];

const BY_ID = new Map<TableId, TableSpec>(TABLE_SPECS.map((spec) => [spec.id, spec]));

export function tableSpec(id: TableId): TableSpec {
  if (isCustomKind(id)) return customSpec(id);
  if (id === "labor") return laborSpec;
  return BY_ID.get(id)!;
}

/** Every table in this job: Plot's, then his own custom tables in Sheet order. */
export function tableSpecsOf(document: PlotDocument): TableSpec[] {
  return [...TABLE_SPECS, ...customTablesOf(document).map((item) => customSpec(customKind(item.table.id)))];
}

export function isModelSetKind(id: unknown): id is ModelSetKind {
  return typeof id === "string" && (MODEL_SET_KINDS as readonly string[]).includes(id);
}

/** One read per model state and table: the grid, the count and the export share it. */
const cache = new WeakMap<PlotDocument, Map<TableId, TableData>>();

export function tableData(document: PlotDocument, id: TableId): TableData {
  let byId = cache.get(document);
  if (!byId) {
    byId = new Map();
    cache.set(document, byId);
  }
  // The Labor table also reads the company's rates, which change apart from the job: read fresh each time.
  if (id === "labor") return laborSpec.data(document);
  const hit = byId.get(id);
  if (hit) return hit;
  const data = tableSpec(id).data(document);
  byId.set(id, data);
  return data;
}

/** The table as Excel and the clipboard take it: header, group rows, rows, total. */
export function tableTextRows(document: PlotDocument, id: TableId): string[][] {
  return tableLines(tableData(document, id));
}

/** One table read off the model as an Excel workbook tab. */
export function modelTableTab(document: PlotDocument, id: TableId): XlsxTab {
  if (isModelSetKind(id)) return setScheduleTab(document, id);
  const data = excelData(document, id);
  // A custom table's merged blocks, a row down for the header (its rows come in no groups).
  const merges = data.merges?.map((merge) => ({ ...merge, row: merge.row + 1 }));
  return { sheetName: tableSpec(id).sheetName, rows: tableLines(data), ...tableLook(data), ...(merges?.length ? { merges } : {}) };
}

/**
 * Export for a table read off the model. A set schedule writes the file it
 * always wrote (set-schedules/excel.ts); the Enclosure and Board schedules
 * write theirs from the spec, the same way.
 */
export function serializeModelTableXlsx(document: PlotDocument, id: TableId): Uint8Array {
  if (isModelSetKind(id)) return serializeSetScheduleXlsx(document, id);
  return writeXlsxSheet(modelTableTab(document, id));
}

/** The panel schedules (G and H Sheets) that sit outside the set-schedule list. */
const PANEL_SCHEDULE_KINDS = ["enclosure", "board", "termination"] as const;

/**
 * Every schedule the set prints, one tab each, in one Excel workbook: the set
 * schedules plus each populated panel schedule (Enclosure, Board and Power
 * Supply, Termination) that prints on G and H Sheets, and the tables he made or
 * imported.
 */
export function serializeAllSchedulesBook(document: PlotDocument): Uint8Array {
  // The Patching Schedule takes its tab once it has a row, the same rows its own export writes (#667).
  const patching = patchingTableOf(document, "grid");
  // So does the Door Schedule: the workbook left it out, with doors on the plan and its page in the set (KAL-1016).
  const doors = scheduleTableOf(document, "door");
  const extra = [
    ...(doors.length > 1 ? [{ sheetName: scheduleTitle("door"), rows: doors, textColumns: [0] }] : []),
    ...(patching.length > 1 ? [{ sheetName: PATCHING_TITLE, rows: patching }] : []),
    ...PANEL_SCHEDULE_KINDS.filter((id) => tableData(document, id).rows.length > 0).map((id) => modelTableTab(document, id)),
    ...customTablesOf(document).map((item) => modelTableTab(document, customKind(item.table.id))).filter((tab) => tab.rows.length > 1),
  ];
  return serializeSetSchedulesBook(document, extra);
}

export function serializeModelTableTsv(document: PlotDocument, id: TableId): string {
  if (isModelSetKind(id)) return serializeSetScheduleTsv(document, id);
  return toTsv(tableLines(excelData(document, id)));
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * The table as Excel takes it: a table the job prints its own way (a custom
 * table) keeps every column, the printed ones first in print order, and its
 * rows in the print sort, inside each group (excelViewOf).
 */
/** Part numbers and tags stay text in Excel, so "0725936" keeps its zero and a long one never reads 2.41E+10. */
const TEXT_KEYS = new Set(["partNumber", "part", "model", "tag"]);

/** The rows tableLines prints bold (group headings, the total) and the columns kept as text. */
function tableLook(data: TableData): { boldRows: number[]; textColumns: number[] } {
  const boldRows: number[] = [];
  let at = 1;
  let group: string | undefined;
  for (const row of data.rows) {
    if (data.groupHeader && row.group && row.group !== group) boldRows.push(at++);
    group = row.group;
    at += 1;
  }
  if (data.total) boldRows.push(at);
  const textColumns = data.columns.flatMap((column, index) => (TEXT_KEYS.has(column.key) ? [index] : []));
  return { boldRows, textColumns };
}

function excelData(document: PlotDocument, id: TableId): TableData {
  const data = tableData(document, id);
  const keys = data.columns.map((column) => column.key);
  const view = excelViewOf(keys, document.tableViews?.[id]);
  if (!view) return data;
  const idx = (view.order ?? keys).map((key) => keys.indexOf(key));
  const pick = (cells: readonly string[]): string[] => idx.map((at) => cells[at] ?? "");
  // A custom table's rows come back by number, so its file keeps their order (ruling 2026-10-06).
  const sortAt = view.sort && !isCustomKind(id) ? keys.indexOf(view.sort.col) : -1;
  const sign = view.sort?.dir === "desc" ? -1 : 1;
  // Each group keeps its place; its rows sort inside it.
  const groups = [...new Set(data.rows.map((row) => row.group ?? ""))];
  const rows = sortAt < 0 ? data.rows : groups.flatMap((group) => data.rows.filter((row) => (row.group ?? "") === group).sort((a, b) => sign * collator.compare(a.cells[sortAt] ?? "", b.cells[sortAt] ?? "")));
  const { merges, ...rest } = data;
  const shown = merges ? mergesForColumns(merges, idx) : [];
  return { ...rest, columns: idx.map((at) => data.columns[at]!), rows: rows.map((row) => ({ ...row, cells: pick(row.cells) })), ...(data.total ? { total: pick(data.total) } : {}), ...(shown.length ? { merges: shown } : {}) };
}

/** "Sample School Enclosure Schedule.xlsx". */
export function tableFileName(projectName: string, id: TableId): string {
  const safe = projectName.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  return `${safe} ${tableSpec(id).title}.xlsx`;
}
