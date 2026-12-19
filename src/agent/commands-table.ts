import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseDelimited } from "../document/delimited.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { customKind, customTablesOf, type CustomColumn, type CustomTable } from "../document/tables/custom.ts";
import { nextColumnKey, nextTableId, type CustomCell } from "../document/tables/custom-actions.ts";
import { planCustomImport } from "../document/tables/custom-excel.ts";
import { TableClashError, tableImportSummary } from "../document/tables/excel.ts";
import { serializeModelTableTsv, serializeModelTableXlsx, tableFileName } from "../document/tables/index.ts";
import { readXlsxSheet } from "../document/xlsx.ts";
import { arg, ArgsError, bool, flag, need, type Args } from "./args.ts";
import { AgentError, applySteps, openJob } from "./session.ts";
import type { Command, Ctx } from "./command-types.ts";
import { clashText } from "./commands-schedule-excel.ts";

/**
 * `plot table`: tables he makes himself (BUILD-PLAN slice 17), so an agent
 * can build an owner equipment list, a door hardware set or a training
 * schedule the way the desk does. Each table lives on its own Sheet, prints
 * in the schedule style and runs on to more Sheets when long. Every write is
 * one undo step.
 */

const fold = (value: string): string => value.replace(/\s+/g, " ").trim().toLowerCase();

type Found = { table: CustomTable; sheetId: string };

/** A table by its id ("t1"), its kind ("custom:t1"), its title, or the Sheet it is on ("G05"). */
export function findCustomTable(document: PlotDocument, ref: string): Found {
  const want = fold(ref);
  const all = customTablesOf(document);
  const hit = all.find((item) => item.table.id === ref || customKind(item.table.id) === ref || fold(item.table.title) === want || fold(drawingNumber(item.sheet.id)) === want || fold(item.sheet.id) === want);
  if (!hit) {
    const names = all.map((item) => `${item.table.id} (${item.table.title}, ${drawingNumber(item.sheet.id)})`).join(", ");
    throw new AgentError(`There is no table "${ref}". ${names ? `The job has: ${names}.` : "Add one with plot table add."}`);
  }
  return { table: hit.table, sheetId: hit.sheet.id };
}

function sheetsOf(document: PlotDocument, id: string): string[] {
  return document.sections.flatMap((section) => section.sheets.filter((sheet) => sheet.customTable?.id === id || sheet.customPage?.table === id).map((sheet) => drawingNumber(sheet.id)));
}

export function tableList(document: PlotDocument) {
  return customTablesOf(document).map(({ table, sheet }) => ({
    table: table.id,
    schedule: customKind(table.id),
    title: table.title,
    sheets: sheetsOf(document, table.id),
    inSet: sheet.inSet !== false,
    columns: table.columns.map((column) => column.header),
    rows: table.rows.length,
  }));
}

function rowsOf(table: CustomTable) {
  return table.rows.map((row, index) => ({ row: index + 1, cells: Object.fromEntries(table.columns.map((column, at) => [column.header, row[at] ?? ""])) }));
}

async function fileRows(file: string): Promise<string[][]> {
  const bytes = new Uint8Array(readFileSync(file));
  if (/\.(xlsx|xls|ods)$/i.test(file)) return readXlsxSheet(bytes);
  return parseDelimited(new TextDecoder().decode(bytes));
}

function columnOf(table: CustomTable, name: string): CustomColumn {
  const hit = table.columns.find((column) => fold(column.header) === fold(name) || column.key === name);
  if (!hit) throw new ArgsError(`${table.title} has no column "${name}". It has: ${table.columns.map((column) => column.header).join(", ")}.`);
  return hit;
}

function list(value: string | undefined): string[] {
  return (value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
}

async function tableAdd(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const title = need(args, "title", 'the table\'s name, like --title "Owner Equipment"');
  const section = (flag(args, "section") ?? "G").trim().toUpperCase();
  const file = flag(args, "file");
  const fromFile = file ? (await fileRows(path.resolve(file))).filter((row) => row.some((cell) => cell.trim())) : [];
  const headers = fromFile.length > 0 ? fromFile[0]! : list(flag(args, "columns"));
  const id = nextTableId(job.document);
  const action: PlotAction = { type: "addCustomTable", section, title, ...(headers.length > 0 ? { headers } : {}), ...(fromFile.length > 1 ? { rows: fromFile.slice(1) } : {}) };
  const { document, ...step } = applySteps(job, [action], { label: flag(args, "label") ?? `Add ${title}`, dryRun: bool(args, "dry-run") });
  const made = customTablesOf(document).find((item) => item.table.id === id);
  return { ...step, table: id, schedule: customKind(id), sheets: made ? sheetsOf(document, id) : [], columns: made?.table.columns.map((column) => column.header) ?? [], rows: made?.table.rows.length ?? 0 };
}

/** The column list after --add, --rename Old=New, --remove, --move Name --before Other (in that order). */
function columnsFromArgs(table: CustomTable, args: Args): CustomColumn[] | null {
  let columns = [...table.columns];
  const before = JSON.stringify(columns);
  for (const name of list(flag(args, "add"))) columns.push({ key: nextColumnKey(columns), header: name, weight: 1 });
  for (const pair of list(flag(args, "rename"))) {
    const [from, to] = pair.split("=").map((part) => part.trim());
    if (!from || to === undefined) throw new ArgsError('--rename takes Old=New, like --rename "Item=Tag"');
    const key = columnOf({ ...table, columns }, from).key;
    columns = columns.map((column) => (column.key === key ? { ...column, header: to } : column));
  }
  for (const name of list(flag(args, "remove"))) {
    const key = columnOf({ ...table, columns }, name).key;
    columns = columns.filter((column) => column.key !== key);
  }
  const move = flag(args, "move");
  if (move !== undefined) {
    const moving = columnOf({ ...table, columns }, move);
    const rest = columns.filter((column) => column.key !== moving.key);
    const target = flag(args, "before");
    const at = target === undefined ? rest.length : rest.findIndex((column) => column.key === columnOf({ ...table, columns: rest }, target).key);
    columns = [...rest.slice(0, at), moving, ...rest.slice(at)];
  }
  return JSON.stringify(columns) === before ? null : columns;
}

function tableColumns(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const { table } = findCustomTable(job.document, arg(args, 1, "the table: its id, title or Sheet"));
  const columns = columnsFromArgs(table, args);
  const title = flag(args, "title");
  if (!columns && title === undefined) return { table: table.id, title: table.title, columns: table.columns.map((column) => column.header) };
  const action: PlotAction = { type: "editCustomTable", table: table.id, ...(columns ? { columns } : {}), ...(title !== undefined ? { title } : {}), what: `Change the columns of ${table.title}` };
  const { document, ...step } = applySteps(job, [action], { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  return { ...step, columns: findCustomTable(document, table.id).table.columns.map((column) => column.header) };
}

/** Rows from --add: a JSON list of cell lists, or of objects keyed by column name. */
function addedRows(table: CustomTable, text: string): string[][] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ArgsError('--add takes JSON rows, like --add \'[["OE-1","Smart board","Room 104"]]\' or \'[{"Tag":"OE-1"}]\'');
  }
  const rows = Array.isArray(parsed) && parsed.every((row) => !Array.isArray(row) && typeof row !== "object") ? [parsed] : parsed;
  if (!Array.isArray(rows)) throw new ArgsError("--add takes a JSON list of rows.");
  return rows.map((row) => {
    if (Array.isArray(row)) return table.columns.map((_, at) => String(row[at] ?? ""));
    if (row && typeof row === "object") {
      const record = row as Record<string, unknown>;
      for (const key of Object.keys(record)) columnOf(table, key);
      return table.columns.map((column) => String(Object.entries(record).find(([key]) => fold(key) === fold(column.header))?.[1] ?? ""));
    }
    throw new ArgsError("Each row in --add is a list of cells or an object keyed by column name.");
  });
}

function tableRows(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const { table } = findCustomTable(job.document, arg(args, 1, "the table: its id, title or Sheet"));
  const add = flag(args, "add");
  const del = list(flag(args, "delete")).map((word) => Number(word) - 1);
  const insert = flag(args, "insert");
  const setting = flag(args, "value") !== undefined || bool(args, "reset");
  if (add === undefined && del.length === 0 && insert === undefined && !setting && !bool(args, "clear")) return { table: table.id, title: table.title, columns: table.columns.map((column) => column.header), rows: rowsOf(table) };
  if (del.some((at) => !Number.isInteger(at) || at < 0 || at >= table.rows.length)) throw new ArgsError(`--delete takes row numbers from 1 to ${table.rows.length}, like --delete 3,4`);
  const cells: CustomCell[] = [];
  if (setting) {
    const row = Number(need(args, "row", "the row number, like --row 3")) - 1;
    if (!Number.isInteger(row) || row < 0) throw new ArgsError("--row takes a row number, 1 or more.");
    cells.push({ row, col: columnOf(table, need(args, "col", "the column, by name")).key, value: bool(args, "reset") ? "" : need(args, "value", "the cell's words") });
  }
  const rows = bool(args, "clear") ? [] : add !== undefined ? [...table.rows.map((row) => [...row]), ...addedRows(table, add)] : undefined;
  const at = insert === undefined ? undefined : Number(insert) - 1;
  if (at !== undefined && (!Number.isInteger(at) || at < 0)) throw new ArgsError("--insert takes the row number to put a blank row before, like --insert 3");
  const action: PlotAction = {
    type: "editCustomTable",
    table: table.id,
    ...(rows ? { rows } : {}),
    ...(del.length ? { deleteRows: del } : {}),
    ...(at !== undefined ? { insertRows: { at, count: 1 } } : {}),
    ...(cells.length ? { cells } : {}),
    what: `Change the rows of ${table.title}`,
  };
  const { document, ...step } = applySteps(job, [action], { label: flag(args, "label"), dryRun: bool(args, "dry-run") });
  return { ...step, rows: findCustomTable(document, table.id).table.rows.length, sheets: sheetsOf(document, table.id) };
}

function keepOf(args: Args): "keep-mine" | "take-excel" | undefined {
  const keep = flag(args, "keep");
  if (keep === undefined) return undefined;
  if (keep !== "plot" && keep !== "mine" && keep !== "excel") throw new ArgsError(`--keep takes plot or excel (got "${keep}")`);
  return keep === "excel" ? "take-excel" : "keep-mine";
}

async function tableImport(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const { table } = findCustomTable(job.document, arg(args, 1, "the table: its id, title or Sheet"));
  const rows = await fileRows(path.resolve(need(args, "file", "the Excel file, like --file owner.xlsx (.xlsx, .csv or .tsv)")));
  const kind = customKind(table.id);
  const copy = job.document.scheduleCopies.tables?.[kind];
  const keep = keepOf(args);
  let plan;
  try {
    plan = planCustomImport({ table, rows, ...(copy ? { copy } : {}) });
  } catch (error) {
    if (!(error instanceof TableClashError)) throw new AgentError(error instanceof Error ? error.message : String(error));
    if (!keep) throw new AgentError(clashText(error.clashes));
    plan = planCustomImport({ table, rows, ...(copy ? { copy } : {}), resolutions: error.clashes.map((clash) => ({ tag: clash.tag, field: clash.field, choice: keep })) });
  }
  const steps: PlotAction[] = [...(plan.action ? [plan.action] : []), { type: "exportSchedule", kind }];
  const { document, ...step } = applySteps(job, steps, { label: flag(args, "label") ?? plan.action?.what ?? `Import into ${table.title}`, dryRun: bool(args, "dry-run") });
  return { ...step, message: `Imported from Excel. ${tableImportSummary(plan.report, "row")}`, rows: findCustomTable(document, table.id).table.rows.length, sheets: sheetsOf(document, table.id) };
}

function tableExport(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const { table } = findCustomTable(job.document, arg(args, 1, "the table: its id, title or Sheet"));
  const kind = customKind(table.id);
  const out = path.resolve(flag(args, "out") ?? tableFileName(job.document.project.name, kind));
  if (/\.csv$/i.test(out)) throw new ArgsError("Plot writes .xlsx or .tsv. Excel opens both.");
  writeFileSync(out, /\.(tsv|txt)$/i.test(out) ? serializeModelTableTsv(job.document, kind) : serializeModelTableXlsx(job.document, kind));
  const { document: _document, ...step } = applySteps(job, [{ type: "exportSchedule", kind }], { label: `Export ${table.title}` });
  return { file: out, rows: table.rows.length, copyKept: step.changed, revision: step.revision };
}

const JOB = "<job>";

export const TABLE_COMMANDS: Command[] = [
  {
    name: "table list",
    usage: `plot table list ${JOB}`,
    summary: "The tables you made yourself: id, title, the Sheets each prints on, in the set or not, its columns and row count.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      return tableList(job.document);
    },
  },
  {
    name: "table add",
    usage: `plot table add ${JOB} --title "Owner Equipment" [--section G] [--columns "Tag,Description,Location"] [--file owner.xlsx]`,
    summary: "Make a table on a new Sheet in the Section (G by default). It starts with Item, Description, Location and Notes, or with --columns, or with a file's header row and rows (--file, .xlsx, .csv or .tsv). It prints in the schedule style and runs on to more Sheets when long.",
    run: (ctx, args) => tableAdd(ctx, args),
  },
  {
    name: "table columns",
    usage: `plot table columns ${JOB} <table> [--add "Qty,Room"] [--rename "Item=Tag"] [--remove Notes] [--move Qty --before Notes] [--title "New name"]`,
    summary: "List a table's columns, or change them in one step: add, rename (Old=New), remove (its cells go too), move one before another (or to the end), and rename the table. Names must differ. What prints, in which order and sort: plot schedule columns <job> custom:t1 --print \"Tag,Room\" --sort Room.",
    run: (ctx, args) => tableColumns(ctx, args),
  },
  {
    name: "table rows",
    usage: `plot table rows ${JOB} <table> [--add '[["OE-1","Smart board"]]'] [--row 3 --col Location --value "Room 104" | --reset] [--delete 3,4] [--insert 2] [--clear]`,
    summary: "List a table's rows (numbered from 1), or change them in one step: add rows at the foot (JSON lists of cells, or objects keyed by column name), set one cell, delete rows, put a blank row in before a row, or clear every row.",
    run: (ctx, args) => tableRows(ctx, args),
  },
  {
    name: "table import",
    usage: `plot table import ${JOB} <table> --file owner.xlsx [--keep plot|excel] [--dry-run]`,
    summary: "Bring a file in, as the desk's Import does. An empty table takes the file's columns and rows. Otherwise rows match by number, new rows and columns come in, and each cell follows Survey's rule against the last export or import; a cell changed on both sides stops it until --keep plot or --keep excel. One undo step.",
    run: (ctx, args) => tableImport(ctx, args),
  },
  {
    name: "table export",
    usage: `plot table export ${JOB} <table> [--out owner.xlsx]`,
    summary: "Write the table as an Excel file (.xlsx, or .tsv by the name), and keep it as the base the next import compares against.",
    run: (ctx, args) => tableExport(ctx, args),
  },
];
