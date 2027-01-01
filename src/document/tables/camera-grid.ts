import type { PlotDocument } from "../model.ts";
import { setScheduleOf } from "../set-schedules/index.ts";
import { toTsv } from "../delimited.ts";
import { writeXlsxSheet } from "../xlsx.ts";
import { CAMERA_COLUMNS, CAMERA_PRINT_WHY, cameraSpec } from "./camera.ts";
import { widthOf, type TableData } from "./spec.ts";

/**
 * The Camera Schedule as the grid shows it and Excel takes it: N01's printed
 * columns in N01's order and words, then the grid's own inputs that never
 * print (data rate, FPS, switch, length). Isaiah, 2026-11-16: a double-click
 * on N01 slid up a table with other columns. The export and Copy write the
 * same columns, so a bare block copied from the file pastes back in place.
 */

/** A printed Camera Schedule column and the Camera grid field it shows. */
export const CAMERA_PRINT_FIELD: Readonly<Record<string, string>> = {
  tag: "tag",
  location: "location",
  description: "description",
  surface: "surface",
  ceilingType: "ceilingType",
  wallType: "wallType",
  cables: "cable",
  detail: "typical",
  mount: "mountHeight",
  // N01's Camera Part Number is the Model he typed, else the Typical's part.
  part: "model",
  lens: "lens",
  angle: "angle",
  heading: "heading",
  purpose: "purpose",
  reach: "reach",
  sheet: "sheet",
};

/** The typed columns whose blank cell shows what N01 prints in their place. */
const FALLS_BACK = new Set(["model", "mountHeight"]);

export type CameraGridColumn = {
  /** The grid field, or `print-<key>` for a printed column the grid has no field for. */
  readonly key: string;
  readonly title: string;
  readonly readOnly: boolean;
  readonly width: number;
  readonly why?: string;
  /** The printed schedule's column this one shows. */
  readonly printKey?: string;
};

export type CameraGridTable = TableData & { readonly gridColumns: readonly CameraGridColumn[] };

const BASE: readonly CameraGridColumn[] = CAMERA_COLUMNS.map((column) => ({
  key: column.key,
  title: column.header,
  readOnly: !column.edit,
  width: widthOf(column),
  ...(column.why ? { why: column.why } : {}),
}));

/**
 * The Camera grid's columns and rows. `printed` (the grid's default) fills a
 * blank Model or Mount height with what N01 prints there; Excel takes only
 * what he typed, so a round trip never turns the Typical's part into his own.
 */
export function cameraGridTable(document: PlotDocument, data: TableData, opts: { readonly printed?: boolean } = {}): CameraGridTable {
  const printed = setScheduleOf(document, "camera");
  const byKey = new Map(BASE.map((column, index) => [column.key, index] as const));
  const used = new Set<string>();
  const plan: { column: CameraGridColumn; base: number; print: number }[] = printed.columns.map((column, print) => {
    const field = CAMERA_PRINT_FIELD[column.key];
    const base = field ? (byKey.get(field) ?? -1) : -1;
    if (field && base >= 0) {
      used.add(field);
      return { column: { ...BASE[base]!, title: column.header, printKey: column.key }, base, print };
    }
    const why = CAMERA_PRINT_WHY[column.key] ?? "Plot works this out from the camera, its Typical and the plan.";
    return { column: { key: `print-${column.key}`, title: column.header, readOnly: true, width: Math.round(48 + column.weight * 56), why, printKey: column.key }, base: -1, print };
  });
  for (const [index, column] of BASE.entries()) if (!used.has(column.key)) plan.push({ column, base: index, print: -1 });
  const printedRows = new Map(printed.groups.flatMap((group) => group.rows).map((row, order) => [row.deviceIds[0] ?? "", { row, order }] as const));
  // N01's row order (floor, then tag); a camera N01 leaves off comes last.
  const order = (key: string): number => printedRows.get(key)?.order ?? Number.MAX_SAFE_INTEGER;
  const fallBack = opts.printed !== false;
  const rows = [...data.rows].sort((a, b) => order(a.key) - order(b.key)).map((row) => {
    const print = printedRows.get(row.key)?.row.cells ?? [];
    // His own value where he typed one; a Model or Mount height left blank shows what N01 prints from the Typical.
    const cells = plan.map((item) => {
      const own = item.base >= 0 ? row.cells[item.base] ?? "" : "";
      const printedWords = item.print >= 0 ? print[item.print] ?? "" : "";
      return item.base < 0 ? printedWords : own || (fallBack && FALLS_BACK.has(item.column.key) ? printedWords : "");
    });
    return { ...row, cells };
  });
  return { ...data, rows, gridColumns: plan.map((item) => item.column) };
}

/**
 * The Camera Schedule as Excel and Copy take it: the grid's header row, then
 * one row per camera, with the same words the grid and N01 show. A blank Model
 * or Mount height goes out as the Typical's part and height, so the GC's copy
 * names the camera (real-user audit, Nov 17); those words coming back in are
 * no edit (`cameraPrintedWords`, applyScheduleExcel).
 */
export function cameraExcelRows(document: PlotDocument): string[][] {
  const table = cameraGridTable(document, cameraSpec.data(document));
  return [table.gridColumns.map((column) => column.title), ...table.rows.map((row) => [...row.cells])];
}

/** What N01 prints for each camera's Model (Camera Part Number) and Mount height, by Device id. */
export function cameraPrintedWords(document: PlotDocument): Map<string, { readonly model: string; readonly mountHeight: string }> {
  const printed = setScheduleOf(document, "camera");
  const part = printed.columns.findIndex((column) => column.key === "part");
  const mount = printed.columns.findIndex((column) => column.key === "mount");
  const words = new Map<string, { model: string; mountHeight: string }>();
  for (const row of printed.groups.flatMap((group) => group.rows)) {
    const id = row.deviceIds[0];
    if (id) words.set(id, { model: part >= 0 ? row.cells[part] ?? "" : "", mountHeight: mount >= 0 ? row.cells[mount] ?? "" : "" });
  }
  return words;
}

export function serializeCameraScheduleXlsx(document: PlotDocument): Uint8Array {
  const rows = cameraExcelRows(document);
  // Tags and part numbers stay text, so "0725936" keeps its zero.
  const textColumns = rows[0]!.flatMap((_title, index) => (["Block Name", "Camera Part Number", "Type"].includes(rows[0]![index]!) ? [index] : []));
  return writeXlsxSheet({ sheetName: cameraSpec.sheetName, rows, textColumns });
}

export function serializeCameraScheduleTsv(document: PlotDocument): string {
  return toTsv(cameraExcelRows(document));
}
