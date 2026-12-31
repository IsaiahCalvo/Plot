import { importDestination, inspectTabular, planTabularImport, readTabularRows } from "../document/csv-import.ts";
import { sameHeading } from "../document/tables/old-headings.ts";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { autoRoomsFor, withAutoLocations, type AutoRooms } from "../document/auto-location.ts";
import { planRoomsCli } from "./plan-rooms-cli.ts";
import { parseDelimited, tableText } from "../document/delimited.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { serializePatchingTsv, serializePatchingXlsx } from "../document/patching.ts";
import { serializeScheduleTsv, serializeScheduleXlsx } from "../document/schedule.ts";
import { planTableImport, TableClashError, tableImportLabel, tableImportSummary, type TableClashResolution } from "../document/tables/excel.ts";
import { serializeModelTableTsv, serializeModelTableXlsx, tableData, tableFileName, tableSpec, type TableId } from "../document/tables/index.ts";
import { readXlsxSheet } from "../document/xlsx.ts";
import { tableEditActions, tableImportSteps } from "../sheet/table-import.ts";
import { arg, ArgsError, bool, flag, need, type Args } from "./args.ts";
import { importDeviceTable } from "./schedule-device-import.ts";
import { AgentError, applySteps, openJob } from "./session.ts";
import type { Command, Ctx } from "./command-types.ts";
import { findScheduleRef, tableIdOf, titleOf } from "./commands-schedule.ts";
import { otherRowChanges } from "./row-changes.ts";

/**
 * `plot schedule set|import|export`: every table's white cells from the
 * command line, the same way the grid and the desk's Import do it (tables.md).
 * A cell set here is the grid's typing; an import matches rows by the table's
 * key with Survey's rules and stops on a cell changed on both sides until
 * --keep plot or --keep excel; an export writes what the desk's Export
 * writes and keeps the copy the next import compares against.
 */

const fold = (value: string) => value.trim().toLowerCase();
const shown = (value: string) => value || "(blank)";

function tableOf(args: Args): TableId {
  // camera is the printed Camera Schedule: its cells and its Excel are the camera grid's (issue 910).
  return tableIdOf(findScheduleRef(arg(args, 1, "the schedule, like cable"))) ?? "camera";
}

/** The document as Excel sees it: each blank Location its room (a Zone on the plan, or the room the PDF plan names), as the printed schedule shows it. */
function asExcelSees(document: PlotDocument, rooms: AutoRooms): PlotDocument {
  return withAutoLocations(document, autoRoomsFor(document, rooms));
}

export function scheduleSet(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const id = tableOf(args);
  const spec = tableSpec(id);
  const data = tableData(job.document, id);
  const wantCol = need(args, "col", `the column, like ${data.columns.find((column) => column.edit)?.header ?? spec.matchBy}`);
  const column = data.columns.find((item) => sameHeading(item.header, wantCol) || fold(item.key) === fold(wantCol));
  if (!column) throw new ArgsError(`The ${spec.title} has no column "${wantCol}". It has: ${data.columns.map((item) => item.header).join(", ")}.`);
  if (!column.edit) throw new ArgsError(`${column.header} is Plot's own value, so you can't type in it. ${column.why ?? "Change it on the plan."}`);
  const wantRow = need(args, "row", `the row, by its ${spec.matchBy}`);
  const key = data.columns.findIndex((item) => sameHeading(item.header, spec.matchBy));
  const rows = data.rows.filter((row) => fold(row.cells[Math.max(key, 0)] ?? "") === fold(wantRow) || row.key === wantRow);
  if (rows.length === 0) throw new ArgsError(`No row in the ${spec.title} has the ${spec.matchBy} "${wantRow}". plot schedule show lists them.`);
  if (rows.length > 1) throw new ArgsError(`${rows.length} rows in the ${spec.title} have the ${spec.matchBy} "${wantRow}". Give the row's Device id instead: ${rows.map((row) => row.key).join(", ")}.`);
  const row = rows[0]!;
  if (row.locked?.includes(column.key)) throw new ArgsError(`${column.header} on ${wantRow} is Plot's own value, so you can't type in it.`);
  const reset = bool(args, "reset");
  const value = reset ? "" : need(args, "value", `the new ${column.header}, or --reset to clear it`);
  const actions = tableEditActions(job.document, id, [{ row: row.key, column: column.key, value }]);
  if (actions.length === 0) return { job: job.relative, changed: false, message: `${column.header} on ${wantRow} already reads ${shown(value)}.` };
  const { document: after, ...step } = applySteps(job, actions, { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  // What else moved: a Port typed on one door can swap another door off it (UI audit 11, Left 7).
  const alsoChanged = otherRowChanges(data, tableData(after, id), row.key, Math.max(key, 0));
  return alsoChanged.length > 0 ? { ...step, alsoChanged, message: `It also changed ${alsoChanged.join("; ")}.` } : step;
}

/** Excel's Notes: one note on one cell, by the row's key and the column's header; never printed (cell-notes.ts). */
export function scheduleNote(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const id = tableOf(args);
  const spec = tableSpec(id);
  const data = tableData(job.document, id);
  const notes = (job.document.cellNotes ?? []).filter((note) => note.kind === id);
  const headerOf = (key: string) => data.columns.find((column) => column.key === key)?.header ?? key;
  const key = Math.max(data.columns.findIndex((item) => sameHeading(item.header, spec.matchBy)), 0);
  const nameOf = (rowKey: string) => data.rows.find((row) => row.key === rowKey)?.cells[key] || rowKey;
  if (flag(args, "row") === undefined && flag(args, "col") === undefined) {
    const other = ["text", "delete"].find((name) => flag(args, name) !== undefined);
    if (other) throw new ArgsError(`Name the cell with --${other}: --row and --col, like --row C-1-01 --col Location.`);
    return { job: job.relative, notes: notes.map((note) => ({ row: nameOf(note.row), col: headerOf(note.col), text: note.text })) };
  }
  const wantCol = need(args, "col", "the column, by its header");
  const column = data.columns.find((item) => sameHeading(item.header, wantCol) || fold(item.key) === fold(wantCol));
  if (!column) throw new ArgsError(`The ${spec.title} has no column "${wantCol}". It has: ${data.columns.map((item) => item.header).join(", ")}.`);
  const wantRow = need(args, "row", `the row, by its ${spec.matchBy}`);
  const rows = data.rows.filter((row) => fold(row.cells[key] ?? "") === fold(wantRow) || row.key === wantRow);
  if (rows.length === 0) throw new ArgsError(`No row in the ${spec.title} has the ${spec.matchBy} "${wantRow}". plot schedule show lists them.`);
  if (rows.length > 1) throw new ArgsError(`${rows.length} rows in the ${spec.title} have the ${spec.matchBy} "${wantRow}". Give the row's id instead: ${rows.map((row) => row.key).join(", ")}.`);
  const row = rows[0]!;
  const text = bool(args, "delete") ? "" : flag(args, "text");
  const now = notes.find((note) => note.row === row.key && note.col === column.key)?.text ?? "";
  if (text === undefined) return { job: job.relative, row: wantRow, col: column.header, text: now };
  if (text.trim() === now) return { job: job.relative, changed: false, message: now ? `${column.header} on ${wantRow} already has that note.` : `${column.header} on ${wantRow} has no note.` };
  const { document: _document, ...result } = applySteps(job, [{ type: "setCellNote", kind: id, row: row.key, col: column.key, text } as PlotAction], { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  return result;
}

/** The file's rows as text: a workbook's first tab, or CSV and TSV (the delimiter told from the text). */
export async function fileRows(file: string): Promise<string[][]> {
  const bytes = new Uint8Array(readFileSync(file));
  if (/\.(xlsx|xls|ods)$/i.test(file)) return readXlsxSheet(bytes);
  // A .csv is commas (semicolons from Excel in Germany) even when a cell holds a tab; a .tsv is tabs; any other text file is told from its text.
  return parseDelimited(tableText(bytes), /\.csv$/i.test(file) ? "csv" : /\.tsv$/i.test(file) ? "\t" : "auto");
}

function keepOf(args: Args): "mine" | "excel" | undefined {
  const keep = flag(args, "keep");
  if (keep !== undefined && keep !== "plot" && keep !== "mine" && keep !== "excel") throw new ArgsError(`--keep takes plot or excel (got "${keep}")`);
  // "mine" is the old word for "plot" (UI audit 5), still taken.
  return keep === undefined ? undefined : keep === "excel" ? "excel" : "mine";
}

export function clashText(clashes: readonly { tag: string; field: string; mine: string; excel: string }[]): string {
  const count = clashes.length;
  return [
    `Plot and Excel disagree on ${count} cell${count === 1 ? "" : "s"}. ${count === 1 ? "This cell was" : `These ${count} cells were`} changed in Plot and in Excel since the last copy. Pick which one to keep: run it again with --keep plot or --keep excel.`,
    ...clashes.map((c) => `- ${c.tag} ${c.field}: Plot ${shown(c.mine)}, Excel ${shown(c.excel)}`),
  ].join("\n");
}

export async function scheduleImport(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const id = tableOf(args);
  const file = path.resolve(need(args, "file", "the Excel file, like --file cable.xlsx (.xlsx, .csv or .tsv)"));
  const keep = keepOf(args);
  const rows = await fileRows(file);
  const rooms = await planRoomsCli(job.document);
  if (tableSpec(id).source === "devices") return importDeviceTable(job, id, rows, keep, args, rooms);
  const spec = tableSpec(id);
  const shownDoc = asExcelSees(job.document, rooms);
  const copy = job.document.scheduleCopies.tables?.[id];
  // A trial first, as the desk does: a clash stops here, before the job changes.
  let resolutions: TableClashResolution[] | undefined;
  let plan;
  try {
    plan = planTableImport({ shown: shownDoc, id, rows, copy });
  } catch (error) {
    if (!(error instanceof TableClashError)) throw new AgentError(error instanceof Error ? error.message : String(error));
    if (!keep) throw new AgentError(clashText(error.clashes));
    resolutions = error.clashes.map((c) => ({ tag: c.tag, field: c.field, choice: keep !== "excel" ? ("keep-mine" as const) : ("take-excel" as const) }));
    plan = planTableImport({ shown: shownDoc, id, rows, copy, resolutions });
  }
  const message = `Imported from Excel. ${tableImportSummary(plan.report, spec.unit)}`;
  const steps: PlotAction[] = tableImportSteps(job.document, id, plan.edits, rooms, plan.fileCopy);
  const { document: _document, ...step } = applySteps(job, steps, { label: flag(args, "label") ?? tableImportLabel(plan.report, id), dryRun: bool(args, "dry-run") });
  return {
    ...step,
    message,
    changedRows: plan.report.changed,
    cells: plan.report.cells,
    ...(plan.report.kept ? { kept: plan.report.kept } : {}),
    ...(plan.report.notImported.length ? { notImported: plan.report.notImported } : {}),
  };
}

export async function scheduleExport(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const id = tableOf(args);
  const out = path.resolve(flag(args, "out") ?? tableFileName(job.document.project.name, id));
  const tsv = /\.(tsv|txt)$/i.test(out);
  const rooms = await planRoomsCli(job.document);
  const doc = asExcelSees(job.document, rooms);
  if (/\.csv$/i.test(out)) throw new ArgsError("Plot writes .xlsx or .tsv. Excel opens both.");
  const bytes =
    id === "patching" ? (tsv ? serializePatchingTsv(doc) : serializePatchingXlsx(doc))
    : id === "camera" || id === "door" ? (tsv ? serializeScheduleTsv(doc, id) : serializeScheduleXlsx(doc, id))
    : tsv ? serializeModelTableTsv(doc, id) : serializeModelTableXlsx(doc, id);
  writeFileSync(out, bytes);
  // The copy the next import compares against, kept in the job (no undo step when it is the same).
  const { document: _document, ...step } = applySteps(job, [{ type: "exportSchedule", kind: id, rooms }], { label: `Export ${tableSpec(id).title}` });
  return { file: out, rows: tableData(doc, id).rows.length, copyKept: step.changed, revision: step.revision };
}

async function scheduleImportData(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job"));
  const file = path.resolve(need(args, "file", "an Excel, CSV, or TSV file"));
  const data = inspectTabular(await readTabularRows(file, readFileSync(file)));
  const destination = importDestination(need(args, "into", "devices, table, or bom"));
  const title = flag(args, "title") ?? path.basename(file, path.extname(file));
  const section = (flag(args, "section") ?? "G").toUpperCase();
  const { actions, ...preview } = planTabularImport({ document: job.document, data, mapping: data.mapping, destination, title, section });
  const detail = { headers: data.headers, mapping: data.mapping, rows: data.records.length, ...preview };
  if (bool(args, "dry-run") || !actions.length) return { job: job.relative, changed: false, ...detail };
  const { document: _document, ...step } = applySteps(job, actions, { label: `Import ${title}`, holdPages: true });
  return { ...step, ...detail };
}

export const SCHEDULE_EXCEL_COMMANDS: Command[] = [
  {
    name: "schedule import-data",
    usage: "plot schedule import-data <job> --file rows.xlsx --into devices|table|bom [--section G] [--title Title] [--dry-run]",
    summary: "Import a workbook, CSV, or TSV with detected columns. Use --dry-run to see the mapping and row warnings before saving.",
    run: scheduleImportData,
  },
  {
    name: "schedule set",
    usage: 'plot schedule set <job> <schedule> --row C-1-01 --col Location --value "Corridor 104" | --reset',
    summary: "Type one white cell, as the grid does: the row by its key (Cable Tag, Tag, Device Name, Point Name), the column by its header. --reset clears it (a Location goes back to the plan's room). A gray cell says why it takes no typing.",
    run: (ctx, args) => scheduleSet(ctx, args),
  },
  {
    name: "schedule note",
    usage: 'plot schedule note <job> <schedule> [--row C-1-01 --col Location [--text "Verify with the PM" | --delete]]',
    summary: "Excel's Notes on a schedule's cells: with no --row and --col it lists them; with them it says the cell's note, --text writes it and --delete (or a blank --text) takes it off. Notes never print or go to Excel. One undo step.",
    run: (ctx, args) => scheduleNote(ctx, args),
  },
  {
    name: "schedule import",
    usage: "plot schedule import <job> <schedule> --file cable.xlsx|rows.csv [--keep plot|excel] [--dry-run]",
    summary: "Bring an Excel file (.xlsx, .csv or .tsv) in, as the desk's Import does: a header row naming the columns (the key column, like Tag or Cable Tag, and the ones you change), then rows. Rows match by the table's key, each white cell by Survey's rules against the last export or import. A cell changed in Plot and in Excel stops it, nothing written, until --keep plot or --keep excel. Gray cells stay Plot's and are counted. One undo step.",
    run: (ctx, args) => scheduleImport(ctx, args),
  },
  {
    name: "schedule export",
    usage: "plot schedule export <job> <schedule> [--out cable.xlsx]",
    summary: "Write the table as the desk's Export does (.xlsx, or .tsv by the name), and keep its white cells in the job as the base the next import compares against.",
    run: (ctx, args) => scheduleExport(ctx, args),
  },
];
