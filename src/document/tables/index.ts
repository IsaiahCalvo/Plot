import { toTsv } from "../delimited.ts";
import type { PlotDocument } from "../model.ts";
import { serializeSetScheduleTsv, serializeSetScheduleXlsx } from "../set-schedules/excel.ts";
import { writeXlsxSheet } from "../xlsx.ts";
import { boardSpec } from "./board.ts";
import { cameraSpec } from "./camera.ts";
import { cableTypesSpec } from "./cable-types.ts";
import { doorSpec } from "./door.ts";
import { enclosureSpec } from "./enclosure.ts";
import { patchingSpec } from "./patching.ts";
import { terminationSpec } from "./termination.ts";
import { MODEL_SET_KINDS, setTableSpec, type ModelSetKind } from "./set.ts";
import { tableLines, type TableData, type TableId, type TableSpec } from "./spec.ts";
import { customSpec, customTablesOf, isCustomKind, customKind } from "./custom.ts";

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

/**
 * Export for a table read off the model. A set schedule writes the file it
 * always wrote (set-schedules/excel.ts); the Enclosure and Board schedules
 * write theirs from the spec, the same way.
 */
export function serializeModelTableXlsx(document: PlotDocument, id: TableId): Uint8Array {
  if (isModelSetKind(id)) return serializeSetScheduleXlsx(document, id);
  return writeXlsxSheet({ sheetName: tableSpec(id).sheetName, rows: tableTextRows(document, id) });
}

export function serializeModelTableTsv(document: PlotDocument, id: TableId): string {
  if (isModelSetKind(id)) return serializeSetScheduleTsv(document, id);
  return toTsv(tableTextRows(document, id));
}

/** "Sample School Enclosure Schedule.xlsx". */
export function tableFileName(projectName: string, id: TableId): string {
  const safe = projectName.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  return `${safe} ${tableSpec(id).title}.xlsx`;
}
