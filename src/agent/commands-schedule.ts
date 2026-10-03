import type { PlotDocument } from "../document/model.ts";
import { scheduleRowsOf, SCHEDULE_COLUMNS, scheduleTitle, type ScheduleKind } from "../document/schedule.ts";
import { rowCount, SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, setScheduleOf, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { setScheduleKindOfSheet } from "../document/set-schedules/sheets.ts";
import { syncIssues, syncLine } from "../document/set-schedules/sync.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, need } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { AgentRefError } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * The schedules, read as the desk builds them: the five set schedules
 * (access, camera, cable, av, bom) rebuilt from the model on every edit, and
 * the editable Door and Camera grids (door, camera-grid). Rows come back as
 * JSON keyed by the printed column headers.
 */

type Name = SetScheduleKind | "door" | "camera-grid";
const GRIDS: Record<"door" | "camera-grid", ScheduleKind> = { door: "door", "camera-grid": "camera" };
const NAMES: readonly Name[] = [...SET_SCHEDULE_KINDS, "door", "camera-grid"];

function titleOf(name: Name): string {
  return name === "door" || name === "camera-grid" ? `${scheduleTitle(GRIDS[name])}${name === "camera-grid" ? " (grid)" : ""}` : SET_SCHEDULE_INFO[name].title;
}

/** "cable", "Cable Schedule", "camera-grid", "door". */
export function findScheduleRef(ref: string): Name {
  const want = ref.trim().toLowerCase();
  const hit = NAMES.find((name) => name === want || titleOf(name).toLowerCase() === want || (name !== "door" && name !== "camera-grid" && SET_SCHEDULE_INFO[name].title.toLowerCase().replace(/ schedule$/, "") === want));
  if (!hit) throw new AgentRefError(`There is no schedule "${ref}". Plot has: ${NAMES.join(", ")}.`);
  return hit;
}

function sheetsOf(document: PlotDocument, kind: SetScheduleKind): string[] {
  return allSheets(document).filter((sheet) => setScheduleKindOfSheet(sheet) === kind).map((sheet) => drawingNumber(sheet.id));
}

export function scheduleList(document: PlotDocument) {
  return NAMES.map((name) => {
    if (name === "door" || name === "camera-grid") return { schedule: name, title: titleOf(name), rows: scheduleRowsOf(document, GRIDS[name]).length, editable: true };
    const issues = syncIssues(document, name);
    return { schedule: name, title: titleOf(name), section: SET_SCHEDULE_INFO[name].section, rows: rowCount(setScheduleOf(document, name)), sheets: sheetsOf(document, name), sync: syncLine(issues) };
  });
}

export function scheduleShow(document: PlotDocument, name: Name) {
  const tags = new Map(document.devices.map((device) => [device.id, device.name]));
  if (name === "door" || name === "camera-grid") {
    const columns = SCHEDULE_COLUMNS[GRIDS[name]];
    const rows = scheduleRowsOf(document, GRIDS[name]).map((row) => Object.fromEntries(columns.map((column) => [column.header, String((row as Record<string, unknown>)[column.key] ?? "")])));
    return { schedule: name, title: titleOf(name), columns: columns.map((column) => column.header), rows };
  }
  const table = setScheduleOf(document, name);
  const headers = table.columns.map((column) => column.header);
  const issues = syncIssues(document, name);
  return {
    schedule: name,
    title: table.title,
    section: SET_SCHEDULE_INFO[name].section,
    sheets: sheetsOf(document, name),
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
  { name: "schedule list", usage: "plot schedule list <job>", summary: `Every schedule (${NAMES.join(", ")}): its title, row count, the Sheets it prints on, and its sync line.`, run: (ctx, args) => read(ctx, args, scheduleList) },
  {
    name: "schedule show",
    usage: "plot schedule show <job> <schedule>",
    summary: "One schedule's rows as Plot builds them, keyed by column header, with the Devices each row reads and what is out of step.",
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
        if (flag(args, "sheet") !== undefined) throw new ArgsError(`The ${titleOf(name)} makes its own Sheets. Leave out --sheet.`);
        return [{ type: "putScheduleOnSheets", kind: name }];
      }),
  },
];
