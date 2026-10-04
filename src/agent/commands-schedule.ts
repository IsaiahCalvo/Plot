import type { PlotDocument } from "../document/model.ts";
import { scheduleRowsOf, SCHEDULE_COLUMNS, type ScheduleKind } from "../document/schedule.ts";
import { rowCount, SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, setScheduleOf, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { setScheduleKindOfSheet } from "../document/set-schedules/sheets.ts";
import { syncIssues, syncLine } from "../document/set-schedules/sync.ts";
import { tableTakesImport } from "../document/tables/excel.ts";
import { isModelSetKind, TABLE_SPECS, tableData, tableSpec, type TableId } from "../document/tables/index.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, need } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { AgentRefError } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { SCHEDULE_EXCEL_COMMANDS } from "./commands-schedule-excel.ts";

/**
 * Every table in the job, as the Schedules pane lists them (tables.md): the
 * Camera grid, the Door and Patching Schedules, the nine set schedules, and
 * the Enclosure and Board schedules. `camera` is the printed Camera Schedule
 * (the N Sheets); `camera-grid` is the Camera Schedule's grid. Rows come back
 * as JSON keyed by the printed column headers.
 */

export type ScheduleName = Exclude<TableId, "camera"> | "camera-grid" | "camera";
const GRIDS: Record<"door" | "camera-grid", ScheduleKind> = { door: "door", "camera-grid": "camera" };

/** The 14 tables, in the pane's order, by the name the command line gives each. */
export const TABLE_NAMES: readonly ScheduleName[] = TABLE_SPECS.map((spec) => (spec.id === "camera" ? "camera-grid" : spec.id));
const NAMES: readonly ScheduleName[] = [...TABLE_NAMES, "camera"];

/** The table a name reads, or null for the printed Camera Schedule (its rows are the grid's, as printed). */
export function tableIdOf(name: ScheduleName): TableId | null {
  return name === "camera" ? null : name === "camera-grid" ? "camera" : name;
}

export function titleOf(name: ScheduleName): string {
  if (name === "camera") return SET_SCHEDULE_INFO.camera.title;
  if (name === "camera-grid") return "Camera Schedule (grid)";
  return tableSpec(name).title;
}

/** "cable", "Cable Schedule", "Cable", "camera-grid", "enclosure". */
export function findScheduleRef(ref: string): ScheduleName {
  const want = ref.trim().toLowerCase();
  const hit = NAMES.find((name) => name === want || titleOf(name).toLowerCase() === want || titleOf(name).toLowerCase().replace(/ schedule$/, "") === want);
  if (!hit) throw new AgentRefError(`There is no schedule "${ref}". Plot has: ${NAMES.join(", ")}.`);
  return hit;
}

function setKindOf(name: ScheduleName): SetScheduleKind | null {
  return name === "camera" || isModelSetKind(name) ? (name as SetScheduleKind) : null;
}

function sheetsOf(document: PlotDocument, kind: SetScheduleKind): string[] {
  return allSheets(document).filter((sheet) => setScheduleKindOfSheet(sheet) === kind).map((sheet) => drawingNumber(sheet.id));
}

export function scheduleList(document: PlotDocument) {
  return TABLE_NAMES.map((name) => {
    const id = tableIdOf(name)!;
    const spec = tableSpec(id);
    const data = tableData(document, id);
    const white = data.columns.filter((column) => column.edit).map((column) => column.header);
    // The Camera grid prints as the Camera Schedule (N Sheets): its Sheets and sync line are that schedule's.
    const kind = name === "camera-grid" ? "camera" : setKindOf(name);
    return {
      schedule: name,
      title: titleOf(name),
      section: spec.section,
      rows: data.rows.length,
      key: spec.matchBy,
      white,
      import: tableTakesImport(document, id),
      ...(kind ? { sheets: sheetsOf(document, kind), sync: syncLine(syncIssues(document, kind)) } : {}),
    };
  });
}

export function scheduleShow(document: PlotDocument, name: ScheduleName) {
  const tags = new Map(document.devices.map((device) => [device.id, device.name]));
  if (name === "door" || name === "camera-grid") {
    const columns = SCHEDULE_COLUMNS[GRIDS[name]];
    const rows = scheduleRowsOf(document, GRIDS[name]).map((row) => Object.fromEntries(columns.map((column) => [column.header, String((row as Record<string, unknown>)[column.key] ?? "")])));
    return { schedule: name, title: titleOf(name), columns: columns.map((column) => column.header), rows };
  }
  const kind = setKindOf(name);
  if (!kind) {
    // Patching, Enclosure and Board: the spec's rows, each with the Devices it reads.
    const data = tableData(document, tableIdOf(name)!);
    const headers = data.columns.map((column) => column.header);
    return {
      schedule: name,
      title: titleOf(name),
      columns: headers,
      rows: data.rows.map((row) => ({ ...(row.group ? { group: row.group } : {}), devices: row.refs.map((id) => tags.get(id) ?? id), cells: Object.fromEntries(headers.map((header, index) => [header, row.cells[index] ?? ""])) })),
    };
  }
  const table = setScheduleOf(document, kind);
  const headers = table.columns.map((column) => column.header);
  const issues = syncIssues(document, kind);
  return {
    schedule: name,
    title: table.title,
    section: SET_SCHEDULE_INFO[kind].section,
    sheets: sheetsOf(document, kind),
    columns: headers,
    groups: table.groups.map((group) => ({
      heading: group.heading,
      rows: group.rows.map((row) => ({ devices: row.deviceIds.map((id) => tags.get(id) ?? id), cells: Object.fromEntries(headers.map((header, index) => [header, row.cells[index] ?? ""])) })),
    })),
    ...(table.total ? { total: table.total } : {}),
    rows: rowCount(table),
    sync: { line: syncLine(issues), issues: issues.map((issue) => ({ device: issue.tag, text: issue.text })) },
  };
}

export const SCHEDULE_COMMANDS: Command[] = [
  {
    name: "schedule list",
    usage: "plot schedule list <job>",
    summary: `Every table in the job (${TABLE_NAMES.join(", ")}): its title, row count, the column a row is known by (key), the columns you can type in (white), whether Excel comes back in (import), and for a set schedule the Sheets it prints on and its sync line.`,
    run: (ctx, args) => read(ctx, args, scheduleList),
  },
  {
    name: "schedule show",
    usage: "plot schedule show <job> <schedule>",
    summary: "One table's rows as Plot builds them, keyed by column header, with the Devices each row reads and what is out of step. camera is the printed Camera Schedule (N Sheets).",
    run: (ctx, args) => read(ctx, args, (doc) => scheduleShow(doc, findScheduleRef(arg(args, 1, `the schedule: ${NAMES.join(", ")}`)))),
  },
  {
    name: "schedule sheets",
    usage: `plot schedule sheets <job> <${SET_SCHEDULE_KINDS.join("|")}|patching> | <door|camera-grid> --sheet I02 [--remove]`,
    summary: "Put a set schedule on its own Sheets (I, N, K or G). They keep in step with every edit after that. patching builds the Patching Schedule Sheets from each Device's switch, port and network facts, as the Schedule's Build does. The Door Schedule and the Camera grid go on one Sheet you name as a table, as Place schedule does; --remove takes that table off.",
    run: (ctx, args) =>
      write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the schedule");
        if (/^patching( schedule)?$/i.test(ref.trim())) {
          if (flag(args, "sheet") !== undefined || bool(args, "remove")) throw new ArgsError("The Patching Schedule makes its own Sheets. Leave out --sheet and --remove.");
          return [{ type: "buildPatchingSchedule" }];
        }
        const name = findScheduleRef(ref);
        if (name === "door" || name === "camera-grid") {
          const sheet = findSheetRef(doc, need(args, "sheet", `the Sheet the ${titleOf(name)} goes on, like I02 (plot sheet add <job> --section I makes one)`));
          if (bool(args, "remove")) return [{ type: "removeSheetTable", sheetId: sheet.id }];
          return [{ type: "placeSheetTable", sheetId: sheet.id, kind: GRIDS[name] }];
        }
        const kind = setKindOf(name);
        if (!kind) throw new ArgsError(`Plot puts the ${titleOf(name)} on its Sheets itself (${name === "board" ? "H01" : "G01"}).`);
        if (flag(args, "sheet") !== undefined) throw new ArgsError(`The ${titleOf(name)} makes its own Sheets. Leave out --sheet.`);
        return [{ type: "putScheduleOnSheets", kind }];
      }),
  },
  ...SCHEDULE_EXCEL_COMMANDS,
];
