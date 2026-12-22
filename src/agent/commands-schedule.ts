import { sameHeading } from "../document/tables/old-headings.ts";
import { closetSpotOn } from "../document/links/types.ts";
import { deviceSite } from "../document/closet-homes.ts";
import type { PlotDocument } from "../document/model.ts";
import { defaultLicenseYears, LICENSE_SYSTEMS, LICENSE_YEARS, licenseYearsOf, type LicenseYears } from "../document/set-schedules/license-years.ts";
import { scheduleRowsOf, SCHEDULE_COLUMNS, type ScheduleKind } from "../document/schedule.ts";
import { rowCount, SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, setScheduleOf, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { setScheduleKindsOnSheet, setScheduleSheetsOf } from "../document/set-schedules/sheets.ts";
import { syncIssues, syncLine } from "../document/set-schedules/sync.ts";
import { tableTakesImport } from "../document/tables/excel.ts";
import { isModelSetKind, TABLE_SPECS, tableData, tableSpec, type TableId } from "../document/tables/index.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, flags, need, type Args } from "./args.ts";
import { licenseLines } from "../document/set-schedules/bom-licenses.ts";
import { bomDevices } from "../document/set-schedules/bom.ts";
import { printedTitle, scheduleInSet } from "../document/schedule-actions.ts";
import { printColumnsOf, sortedByView, type TableView } from "../document/schedule-placement.ts";
import { isCustomKind } from "../document/tables/custom.ts";
import { findSheetRef } from "./refs.ts";
import { isCustomTableKind } from "../document/schedule.ts";
import { customIdOf, customKind, customTableOf, customTablesOf } from "../document/tables/custom.ts";
import { AgentRefError } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { SCHEDULE_EXCEL_COMMANDS } from "./commands-schedule-excel.ts";
import { BOM_COMMANDS } from "./commands-bom.ts";
import { DEMO_COMMANDS } from "./commands-demo.ts";
import { PAGING_COMMANDS } from "./commands-paging.ts";
import { PATCHING_PRINT_COLUMNS } from "../document/patching-print.ts";
import { CABLE_ROUNDING_WORDS, roundingOf, type CableRounding } from "../document/pathways.ts";
import { ALLOWANCE_LIMITS, allowanceWords, ceilingOf, closetSlackOf, deviceSlackOf, floorToFloorOf, wasteOf, type CableAllowanceKey } from "../document/cable-allowances.ts";

/** The command line's names for the Cable Schedule's rounding: up, up-tenth, nearest. */
const ROUNDING_NAMES: Readonly<Record<string, CableRounding>> = { up: "up", "up-tenth": "upTenth", nearest: "nearest" };

/**
 * Every table in the job, as the Schedules pane lists them (tables.md): the
 * Camera grid, the Door and Patching Schedules, the nine set schedules, and
 * the Enclosure and Board schedules. `camera` is the printed Camera Schedule
 * (the N Sheets); `camera-grid` is the Camera Schedule's grid. Rows come back
 * as JSON keyed by the printed column headers.
 */

export type ScheduleName = Exclude<TableId, "camera"> | "camera-grid" | "camera";
const GRIDS: Record<"door" | "camera-grid", ScheduleKind> = { door: "door", "camera-grid": "camera" };

/** The tables, in the pane's order, by the name the command line gives each. */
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
  const hit = NAMES.find((name) => name.toLowerCase() === want || titleOf(name).toLowerCase() === want || titleOf(name).toLowerCase().replace(/ (schedule|list)$/, "") === want);
  if (!hit) throw new AgentRefError(`There is no schedule "${ref}". Plot has: ${NAMES.join(", ")}.`);
  return hit;
}

function setKindOf(name: ScheduleName): SetScheduleKind | null {
  return name === "camera" || isModelSetKind(name) ? (name as SetScheduleKind) : null;
}

function sheetsOf(document: PlotDocument, kind: SetScheduleKind): string[] {
  return setScheduleSheetsOf(allSheets(document), kind).map((sheet) => drawingNumber(sheet.id));
}

export function scheduleList(document: PlotDocument) {
  // His own tables come last, as in the Schedules pane (plot table list has more on each).
  const custom = customTablesOf(document).map(({ table }) => ({ schedule: customKind(table.id), title: table.title, section: "", rows: table.rows.length, key: "Row", white: table.columns.map((column) => column.header), import: true, custom: true }));
  return [...TABLE_NAMES.map((name) => {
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
  }), ...custom];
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
      // The rows in the sort the printed page and the Excel file use (blind test 2, job 04 bug 6: schedule show listed a
      // re-added C-1-09 last after schedule columns --sort). A custom table keeps its rows by number, as its Excel does.
      rows: (isCustomKind(tableIdOf(name)!) ? data.rows : sortedByView(data.rows, data.columns.map((column) => column.key), document.tableViews?.[tableIdOf(name)!])).map((row) => ({ ...(row.group ? { group: row.group } : {}), devices: row.refs.map((id) => tags.get(id) ?? id), cells: Object.fromEntries(headers.map((header, index) => [header, row.cells[index] ?? ""])) })),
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
      rows: sortedByView(group.rows, table.columns.map((column) => column.key), document.tableViews?.[kind]).map((row) => ({ devices: row.deviceIds.map((id) => tags.get(id) ?? id), cells: Object.fromEntries(headers.map((header, index) => [header, row.cells[index] ?? ""])) })),
    })),
    ...(table.total ? { total: table.total } : {}),
    rows: rowCount(table),
    sync: { line: syncLine(issues), issues: issues.map((issue) => ({ device: issue.tag, text: issue.text })) },
  };
}

/**
 * The printed schedule a name prints as (slice 12): a set schedule by its
 * own name, the Door Schedule as the Access Control Point Schedule, the
 * Camera grid as the Camera Schedule, and the Patching Schedule.
 */
export function printedKindOfName(ref: string): string {
  // A table he made (slice 17) prints as itself: "custom:t1" (plot table list gives it).
  if (isCustomTableKind(ref.trim())) return ref.trim();
  if (/^patching( schedule)?$/i.test(ref.trim())) return "patching";
  const name = findScheduleRef(ref);
  if (name === "door") return "access";
  if (name === "camera-grid") return "camera";
  const kind = setKindOf(name);
  if (name === "cableTypes") throw new ArgsError("Plot always prints the Cable Types the set uses on the Legend.");
  if (!kind) throw new ArgsError(`Plot always prints the ${titleOf(name)} on ${name === "board" ? "H01" : "G01"}, from your ${name === "board" ? "panels" : "closets"}.`);
  return kind;
}

function setColumns(document: PlotDocument, kind: string) {
  if (kind === "patching") return PATCHING_PRINT_COLUMNS;
  if (isCustomTableKind(kind)) {
    const found = customTableOf(document, customIdOf(kind));
    if (!found) throw new ArgsError(`There is no table "${kind}". plot table list gives each one's id.`);
    return found.table.columns;
  }
  return setScheduleOf(document, kind as SetScheduleKind).columns;
}

/** The key column (the one rows are known by) always prints. */
function keyColumn(kind: string, columns: readonly { key: string; header: string }[]): string {
  // A custom table has no key: any column may stay off paper.
  if (isCustomTableKind(kind)) return "";
  const id = kind === "camera" ? "camera" : (kind as TableId);
  const want = (TABLE_SPECS.find((spec) => spec.id === id)?.matchBy ?? "").toLowerCase();
  return (columns.find((column) => sameHeading(column.header, want)) ?? columns[0])!.key;
}

function columnKeys(columns: readonly { key: string; header: string }[], list: string, title: string): string[] {
  return list.split(",").map((word) => word.trim()).filter(Boolean).map((word) => {
    const hit = columns.find((column) => sameHeading(column.header, word) || column.key.toLowerCase() === word.toLowerCase());
    if (!hit) throw new ArgsError(`The ${title} has no column "${word}". It has: ${columns.map((column) => column.header).join(", ")}.`);
    return hit.key;
  });
}

export function printColumnsReport(document: PlotDocument, kind: string) {
  const title = printedTitle(kind);
  const columns = setColumns(document, kind);
  const view = document.tableViews?.[kind];
  const keyCol = keyColumn(kind, columns);
  const header = (key: string) => columns.find((column) => column.key === key)?.header ?? key;
  return {
    schedule: kind,
    title,
    inSet: scheduleInSet(document, kind),
    columns: printColumnsOf(columns.map((column) => column.key), view).map((item) => ({ column: header(item.key), prints: item.printed || item.key === keyCol, ...(item.key === keyCol ? { key: true } : {}) })),
    ...(view?.sort ? { sort: { column: header(view.sort.col), dir: view.sort.dir } } : {}),
  };
}

function viewFromArgs(document: PlotDocument, kind: string, args: Args): TableView {
  const columns = setColumns(document, kind);
  const title = printedTitle(kind);
  const now = document.tableViews?.[kind] ?? {};
  const print = flag(args, "print");
  const order = flag(args, "order");
  const sort = flag(args, "sort");
  const keyCol = keyColumn(kind, columns);
  const printColumns = print !== undefined ? [...new Set([keyCol, ...columnKeys(columns, print, title)].filter(Boolean))] : now.printColumns;
  const orderKeys = order !== undefined ? columnKeys(columns, order, title) : now.order;
  const sortCol = sort !== undefined ? columnKeys(columns, sort, title)[0] : now.sort?.col;
  if (bool(args, "desc") && !sortCol) throw new ArgsError("Give --sort with --desc, like --sort From --desc.");
  const dir = bool(args, "desc") ? ("desc" as const) : sort !== undefined ? ("asc" as const) : (now.sort?.dir ?? ("asc" as const));
  return { ...(printColumns ? { printColumns } : {}), ...(orderKeys ? { order: orderKeys } : {}), ...(sortCol ? { sort: { col: sortCol, dir } } : {}) };
}

/** The license parts Plot's own rule lists for the job, before any hand edit. */
function bomLicenseParts(doc: PlotDocument): string[] {
  const { licenseEdits: _edits, ...plain } = doc;
  return licenseLines(plain as never, bomDevices(plain as never)).map((line) => line.part);
}

/** A copy's terms as the call will set them: the job's term, then each system's own (null: back on the job's). */
function applyTerms(copy: PlotDocument, doc: PlotDocument, years: LicenseYears, systems: { door?: LicenseYears | null; intercom?: LicenseYears | null }): void {
  const out = copy as { licenseYears?: LicenseYears; doorLicenseYears?: LicenseYears; intercomLicenseYears?: LicenseYears };
  if (years === defaultLicenseYears(doc)) delete out.licenseYears;
  else out.licenseYears = years;
  if (systems.door !== undefined) systems.door === null ? delete out.doorLicenseYears : (out.doorLicenseYears = systems.door);
  if (systems.intercom !== undefined) systems.intercom === null ? delete out.intercomLicenseYears : (out.intercomLicenseYears = systems.intercom);
}

/** The systems on their own term, for the reply: { doorYears: 3 } or { intercomYears: 5 }; none when they follow the job. */
function ownTerms(doc: PlotDocument): { doorYears?: LicenseYears; intercomYears?: LicenseYears } {
  return { ...(doc.doorLicenseYears ? { doorYears: doc.doorLicenseYears } : {}), ...(doc.intercomLicenseYears ? { intercomYears: doc.intercomLicenseYears } : {}) };
}

/**
 * What the license lines buy once the term is set, said in the reply: a term set on a job that then bought
 * Verkada camera licenses for rows still naming Verkada parts went by without a word (Lake Parsippany FD, job 80
 * gap 3). Each line names the Typicals it comes from, so a stray one is seen at once.
 */
function withBuys<T extends object>(ctx: Parameters<typeof read>[0], args: Parameters<typeof read>[1], result: T): T & { buys: string[] } {
  if (bool(args, "dry-run")) return { ...result, buys: [] };
  const buys = read(ctx, args, (doc) => {
    const { licenseEdits: _edits, ...plain } = doc;
    return licenseLines(doc as never, bomDevices(plain as never)).map((line) => `${line.qty} x ${line.part}${line.codes.size ? ` (${[...line.codes].sort().join(", ")})` : ""}`);
  });
  return { ...result, buys: buys.length ? buys : ["no license: no Device the job buys takes one"] };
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
    usage: 'plot schedule show <job> <schedule> [--site "De Vries Park"]',
    summary: "One table's rows as Plot builds them, keyed by column header, with the Devices each row reads and what is out of step. camera is the printed Camera Schedule (N Sheets). --site counts one building or own-site plan alone (its Devices and its closets' gear), to price each site on its own.",
    run: (ctx, args) => read(ctx, args, (doc) => {
      const site = flag(args, "site");
      return scheduleShow(site === undefined ? doc : siteOnly(doc, site), findScheduleRef(arg(args, 1, `the schedule: ${NAMES.join(", ")}`)));
    }),
  },
  {
    name: "schedule sheets",
    usage: `plot schedule sheets <job> <${SET_SCHEDULE_KINDS.join("|")}|patching|door|camera-grid> [--off] [--own-sheet|--share]  |  plot schedule sheets <job> door --remove --sheet I02 (takes an old table off a Sheet)`,
    summary: "Put a printed schedule in the set, or take it off with --off. Every schedule the job needs is in the set by itself once it has a row (camera on N01, Patching on D01; a short one rides a G Sheet with room, as a short Camera Schedule under the Enclosure Schedule on G01, and the reply names the Sheet it prints on); --off keeps it out until you put it back. Short schedules of one Section share a Sheet, each under the one above (the Cable Schedule, Bill of Materials and Demolition List on one G Sheet): --own-sheet gives this one its own Sheet, --share lets it share again. The Board Schedule shares the Enclosure Schedule's Sheet the same way when both fit: plot schedule sheets <job> board --own-sheet puts it back on H01. The Door Schedule prints as the Access Control Point Schedule (I) and the Camera grid as the Camera Schedule (N). --remove --sheet I02 takes an old table off a Sheet.",
    run: (ctx, args) => {
      const result = write(ctx, args, (doc) => {
        const ref = arg(args, 1, "the schedule");
        const off = bool(args, "off");
        if (bool(args, "remove")) {
          const sheet = findSheetRef(doc, need(args, "sheet", "the Sheet the old table is on, like I02"));
          return [{ type: "removeSheetTable", sheetId: sheet.id }];
        }
        if (flag(args, "sheet") !== undefined) throw new ArgsError("Each schedule makes its own Sheets in its Section. Leave out --sheet.");
        const own = bool(args, "own-sheet");
        // The Board Schedule is no set schedule, but it shares the Enclosure Schedule's Sheet when both fit (panel-sheets.ts).
        // So are the unsurveyed walls, which print on that Sheet when it has room (wall-fields/sheets.ts, `wallRide`).
        const sharing = own || bool(args, "share");
        const kind = sharing && /^board( schedule)?$/i.test(ref.trim()) ? "board" : sharing && /^(existing )?walls?$/i.test(ref.trim()) ? "walls" : printedKindOfName(ref);
        if (own || bool(args, "share")) {
          if (own && bool(args, "share")) throw new ArgsError("Give --own-sheet or --share, not both.");
          if (off) throw new ArgsError("Give --off by itself: a schedule off the set prints on no Sheet.");
          return [{ type: "setScheduleAlone", kind, alone: own }];
        }
        return [{ type: "setScheduleInSet", kind, on: !off }];
      });
      // --own-sheet or --share that changed nothing replied ok and no more (hub, job 35: `stations --own-sheet`).
      // Say where the schedule prints and what shares its Sheet, so "nothing changed" has its reason.
      // A plain put-in that changed nothing replied `changed: false` and no more, so a short Camera Schedule riding G01 read as
      // one that never prints (KAL-612 set 10 job 01: "no N page"). Say where it prints then too.
      const plainOn = !(bool(args, "own-sheet") || bool(args, "share") || bool(args, "off") || bool(args, "remove"));
      if (bool(args, "dry-run") || (plainOn ? result.changed !== false : !(bool(args, "own-sheet") || bool(args, "share")))) return result;
      const where = read(ctx, args, (doc) => {
        const ref = arg(args, 1, "the schedule").trim();
        if (/^board( schedule)?$/i.test(ref) || /^(existing )?walls?$/i.test(ref)) return null;
        const kind = printedKindOfName(ref);
        if (!(SET_SCHEDULE_KINDS as readonly string[]).includes(kind)) return null;
        const set = kind as SetScheduleKind;
        const sheets = setScheduleSheetsOf(allSheets(doc), set);
        const others = [...new Set(sheets.flatMap((sheet) => setScheduleKindsOnSheet(sheet)).filter((one) => one !== set))];
        // A guest under Section G's Enclosure Schedule shares that Sheet with a table that is no set schedule.
        const underEnclosure = sheets.some((sheet) => sheet.generated?.recipe === "enclosureSchedule");
        // What the set does print, by the name each Sheet carries: "stations" was typed for the Intercom Schedule, which is av.
        const inSet = SET_SCHEDULE_KINDS.flatMap((one) => {
          const on = setScheduleSheetsOf(allSheets(doc), one);
          return on.length > 0 ? [`${one} (${on[0]!.name}, ${drawingNumber(on[0]!.id)})`] : [];
        });
        return { title: SET_SCHEDULE_INFO[set].title, sheets: sheets.map((sheet) => drawingNumber(sheet.id)), sharesWith: [...(underEnclosure ? ["Enclosure Schedule"] : []), ...others.map((one) => SET_SCHEDULE_INFO[one].title)], inSet };
      });
      if (!where) return result;
      const own = bool(args, "own-sheet");
      if (plainOn) {
        const on = where.sheets.length === 0
          ? `The ${where.title} has no rows yet, or another step keeps it off, so it prints on no Sheet. Nothing changed.`
          : `The ${where.title} is in the set already: it prints on ${where.sheets.join(", ")}${where.sharesWith.length > 0 ? `, with the ${where.sharesWith.join(", ")}` : ""}. Nothing changed.${where.sharesWith.length > 0 ? ` To give it a Sheet of its own, add --own-sheet.` : ""}`;
        return { ...result, sheets: where.sheets, sharesWith: where.sharesWith, note: on };
      }
      const note = where.sheets.length === 0
        ? `The ${where.title} is not in the set (it has no rows, or it is off), so there is no Sheet to ${own ? "give it" : "share"}. In the set now: ${where.inSet.join("; ") || "no schedule"}.`
        : result.changed === false
          ? own
            ? `The ${where.title} already has ${where.sheets.join(", ")} to itself. Nothing changed.`
            : where.sharesWith.length > 0
              ? `The ${where.title} already shares ${where.sheets.join(", ")} with the ${where.sharesWith.join(", ")}. Nothing changed.`
              : `The ${where.title} may share a Sheet already, and no other short schedule of its Section fits beside it on ${where.sheets.join(", ")}. Nothing changed.`
          : !own && where.sharesWith.length === 0
            ? `No other short schedule of its Section fits beside the ${where.title}, so it keeps ${where.sheets.join(", ")} to itself for now.`
            : undefined;
      return { ...result, sheets: where.sheets, sharesWith: where.sharesWith, ...(note ? { note } : {}) };
    },
  },
  {
    name: "schedule columns",
    usage: "plot schedule columns <job> <schedule> [--print \"Cable Tag,From,To,Length\"] [--order \"To,From\"] [--sort From [--desc]] [--reset]",
    summary: "What a printed schedule prints, saved in the job: the columns (--print, the key column always prints), their order (--order; the rest follow in Plot's order) and the row sort (--sort, --desc). With no flag it lists the columns and whether each prints. --reset puts Plot's columns, order and sort back.",
    run: (ctx, args) => {
      const ref = arg(args, 1, "the schedule");
      const wants = ["print", "order", "sort", "desc"].some((name) => flag(args, name) !== undefined) || bool(args, "reset");
      if (!wants) return read(ctx, args, (doc) => printColumnsReport(doc, printedKindOfName(ref)));
      return write(ctx, args, (doc) => {
        const kind = printedKindOfName(ref);
        if (bool(args, "reset")) return [{ type: "setTableView", kind, view: null }];
        return [{ type: "setTableView", kind, view: viewFromArgs(doc, kind, args) }];
      });
    },
  },
  {
    name: "schedule rounding",
    usage: "plot schedule rounding <job> [up|up-tenth|nearest]",
    summary: "How the Cable Schedule rounds each run to whole feet, for the whole job: up (the next foot, Plot's way), up-tenth (up, but a run a tenth of a foot or less over a whole foot stays that foot, as a set rebuilt from a PDF reads), or nearest. --count sets one line's count by the part Plot lists (0 drops that line), --part names the part bought in its place (another tier of the same license), and --plot puts Plot's line back; give each as often as needed. With no pick it says the job's. One undo step.",
    run: (ctx, args) => {
      const named = args.positional[1];
      if (named === undefined) return read(ctx, args, (doc) => ({ rounding: Object.entries(ROUNDING_NAMES).find(([, value]) => value === roundingOf(doc))![0], words: CABLE_ROUNDING_WORDS[roundingOf(doc)] }));
      const rounding = ROUNDING_NAMES[named.toLowerCase()];
      if (!rounding) throw new ArgsError(`Cable lengths round up, up-tenth or nearest, not "${named}".`);
      return write(ctx, args, () => [{ type: "setCableRounding", rounding }]);
    },
  },
  {
    name: "schedule allowances",
    usage: "plot schedule allowances <job> [--closet-slack <ft>] [--device-slack <ft>] [--ceiling <ft>|off] [--floor-height <ft>] [--waste <percent>]",
    summary: "The job's cable allowances (KAL-856): slack at the closet end of each run (10 ft unless set), slack at the Device end (none unless set), a ceiling height so each run adds the drop to the Device's Mount Height (off unless set), the floor-to-floor height a run or backbone climbs per floor (14 ft unless set), and the extra cable the Bill of Materials orders for waste, in percent (none unless set). Give \"default\" to put one back. With no flag it says the job's. One undo step per flag.",
    run: (ctx, args) => {
      const keys: readonly [string, CableAllowanceKey][] = [["closet-slack", "closetSlackFt"], ["device-slack", "deviceSlackFt"], ["ceiling", "ceilingFt"], ["floor-height", "floorToFloorFt"], ["waste", "wastePct"]];
      const given = keys.filter(([name]) => flag(args, name) !== undefined);
      if (given.length === 0) return read(ctx, args, (doc) => ({ closetSlackFt: closetSlackOf(doc), deviceSlackFt: deviceSlackOf(doc), ceilingFt: ceilingOf(doc), floorToFloorFt: floorToFloorOf(doc), wastePct: wasteOf(doc), words: allowanceWords(doc) }));
      return write(ctx, args, () => given.map(([name, key]) => {
        const text = String(flag(args, name)).trim().toLowerCase();
        if (text === "default" || text === "off" || text === "none") return { type: "setCableAllowance" as const, key, value: null };
        const value = Number(text.replace(/\s*(ft|feet|%)$/, ""));
        const { min, max } = ALLOWANCE_LIMITS[key];
        if (!Number.isFinite(value) || value < min || value > max) throw new ArgsError(`--${name} takes a number from ${min} to ${max}, or default, not "${text}".`);
        return { type: "setCableAllowance" as const, key, value };
      }));
    },
  },
  {
    name: "schedule existing",
    usage: "plot schedule existing <job> [each|device|off]",
    summary: "How the Cable Schedule lists cable the job reuses (Cable Types marked existing): each (a row a cable, Plot's way), device (one row per Device for all its reused cables), or off (none, and one row says how many are reused). The Bill of Materials buys none either way. With no pick it says the job's. One undo step.",
    run: (ctx, args) => {
      const named = args.positional[1];
      if (named === undefined) return read(ctx, args, (doc) => ({ existing: doc.existingCables ?? "each" }));
      const rows = named.toLowerCase();
      if (rows !== "each" && rows !== "device" && rows !== "off") throw new ArgsError(`Existing cable rows are each, device or off, not "${named}".`);
      return write(ctx, args, () => [{ type: "setExistingCables", rows }]);
    },
  },
  {
    name: "schedule desk-stations",
    usage: "plot schedule desk-stations <job> [auto|on|off]",
    summary: "Whether the Bill of Materials buys an intercom desk station (an iPad, its stand and one desk station license) for each site that has new Verkada intercoms and no desk station (DS) Block placed. auto (Plot's way) buys one on a school job; on buys one on any job; off buys none. Buildings on one campus share one; separate sites each take one. Place a DS Block to choose the spot or the model yourself. With no pick it says the job's. One undo step.",
    run: (ctx, args) => {
      const named = args.positional[1];
      if (named === undefined) return read(ctx, args, (doc) => ({ deskStations: doc.deskStations ?? "auto" }));
      const mode = named.toLowerCase();
      if (mode !== "auto" && mode !== "on" && mode !== "off") throw new ArgsError(`Desk stations are auto, on or off, not "${named}".`);
      return write(ctx, args, () => [{ type: "setDeskStations", mode }]);
    },
  },
  {
    name: "schedule licenses",
    usage: "plot schedule licenses <job> [1|3|5|10|none|on] [--intercom 1|3|5|10|same] [--door 1|3|5|10|same] [--count LIC-CAM-3Y-CAP=38] [--part LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP] [--plot LIC-CAM-3Y-CAP]",
    summary: "The licenses the Bill of Materials buys for the whole job. A number is the Verkada term in years: 5 (the default) buys LIC-CAM-5Y-CAP, 3 buys LIC-CAM-3Y-CAP. --intercom puts the intercom and desk station licenses (LIC-TD, LIC-TX) on their own term, as --intercom 5 for 5-year intercoms on a 3-year job; --door does the same for the door licenses (LIC-AC); same puts that system back on the job's term. Cameras on a VMS the job names take one license each on any term: Pelco VideoXpert buys VXP-1C on a 1-year term and VXP-1C-3Y on a longer one; Milestone XProtect and Avigilon Control Center list a device or channel license a camera, part per quote (type it with --part). none leaves every license line (Verkada's, i-PRO's and the VMS's) off the list, for a job whose estimate carries none; on, or a term, lists them again. --part swaps one line for another part (its words follow), as --part LIC-BX-MA-5Y-CAP=LIC-BX-MB-5Y-CAP for the Basic alarm tier. With no pick it says the job's terms. One undo step.",
    run: (ctx, args) => {
      const named = args.positional[1];
      const termOf = (word: string, what: string): LicenseYears => {
        const years = Number(word.replace(/\s*(y|yr|yrs|years?)$/i, ""));
        if (!LICENSE_YEARS.includes(years as LicenseYears)) throw new ArgsError(`Verkada licenses run 1, 3, 5 or 10 years, not "${word}"${what}.`);
        return years as LicenseYears;
      };
      // A system on its own term (Paterson, hub job 164 gap 3): a number, or same for the job's term.
      const systems: { door?: LicenseYears | null; intercom?: LicenseYears | null } = {};
      for (const system of LICENSE_SYSTEMS) {
        const word = flag(args, system);
        if (word === undefined) continue;
        systems[system] = /^(same|job|default)$/i.test(word.trim()) ? null : termOf(word.trim(), ` for --${system}. same puts it back on the job's term`);
      }
      const edits: Record<string, { qty?: number; part?: string } | null> = {};
      const pair = (name: string, word: string): [string, string] => {
        const [part, value] = word.split("=").map((piece) => piece.trim());
        if (!part || !value) throw new ArgsError(`--${name} takes PART=value, like ${name === "count" ? "LIC-CAM-3Y-CAP=38" : "LIC-BX-MA-3Y-CAP=LIC-BX-MB-3Y-CAP"}, not "${word}".`);
        return [part, value];
      };
      for (const word of flags(args, "count")) {
        const [part, value] = pair("count", word);
        if (!/^\d+$/.test(value)) throw new ArgsError(`A license count is a whole number, not "${value}".`);
        edits[part] = { ...(edits[part] ?? {}), qty: Number(value) };
      }
      for (const word of flags(args, "part")) {
        const [part, value] = pair("part", word);
        edits[part] = { ...(edits[part] ?? {}), part: value };
      }
      for (const part of flags(args, "plot")) edits[part] = null;
      const off = named !== undefined && /^(none|off)$/i.test(named);
      if (off && (Object.keys(edits).length > 0 || Object.keys(systems).length > 0)) throw new ArgsError("none takes every license line off the list, so --count, --part, --plot, --intercom and --door have nothing to change. Give one or the other.");
      if (Object.keys(edits).length > 0) {
        // A term in the same call (`schedule licenses <job> 5 --part LIC-AC-5Y-CAP=LIC-AC-3Y-CAP`) applies first, so the
        // parts named are the ones that term lists. It used to check them against the old term's list and refuse.
        const term = named === undefined || /^on$/i.test(named) ? undefined : termOf(named, ". none leaves licenses off the list");
        const result = write(ctx, args, (doc) => {
          const years = term ?? licenseYearsOf(doc);
          const atTerm = { ...doc, licensesOff: undefined } as PlotDocument;
          applyTerms(atTerm, doc, years, systems);
          // The part must be one the list has at that term (or one already edited), so a slip in the name is caught.
          const known = new Set([...bomLicenseParts(atTerm), ...Object.keys(doc.licenseEdits ?? {})]);
          const stray = Object.keys(edits).filter((part) => !known.has(part));
          if (stray.length) throw new ArgsError(`The Bill of Materials lists no license ${stray.join(", ")}. It lists: ${[...known].join(", ") || "none"}.`);
          return [{ type: "setLicenseYears", years, ...(named !== undefined ? { off: false } : {}), edits, ...systems }];
        }, "Set license lines");
        return named === undefined && Object.keys(systems).length === 0 ? result : withBuys(ctx, args, result);
      }
      if (named === undefined && Object.keys(systems).length > 0) return withBuys(ctx, args, write(ctx, args, (doc) => [{ type: "setLicenseYears", years: licenseYearsOf(doc), ...systems }], "Set license terms"));
      if (named === undefined) return read(ctx, args, (doc) => ({ years: licenseYearsOf(doc), ...ownTerms(doc), listed: !doc.licensesOff, ...(doc.licenseEdits ? { edits: doc.licenseEdits } : {}) }));
      if (off) return write(ctx, args, (doc) => [{ type: "setLicenseYears", years: licenseYearsOf(doc), off: true }], "Licenses off the Bill of Materials");
      if (/^on$/i.test(named)) return withBuys(ctx, args, write(ctx, args, (doc) => [{ type: "setLicenseYears", years: licenseYearsOf(doc), off: false, ...systems }], "Licenses on the Bill of Materials"));
      const years = termOf(named, ". none leaves licenses off the list");
      return withBuys(ctx, args, write(ctx, args, () => [{ type: "setLicenseYears", years, off: false, ...systems }]));
    },
  },
  ...SCHEDULE_EXCEL_COMMANDS,
  ...BOM_COMMANDS,
  ...DEMO_COMMANDS,
  ...PAGING_COMMANDS,
];

/**
 * The job cut to one building: its Devices and its closets (Lodi Housing, hub job 125 gap 2: EDC prices each of
 * three sites on its own calculator, while the issued BOM totals them). A Device on no plan has no building and
 * is left out. Other Items stay out too: they name no site.
 */
function siteOnly(document: PlotDocument, site: string): PlotDocument {
  const want = site.trim().toLowerCase();
  const sheets = allSheets(document);
  // A Device's site: its plan's building, else that own-site plan's site words (a job built before own-site Sheets named a building).
  const siteOf = (device: PlotDocument["devices"][number]): string => deviceSite(document as never, device);
  // A closet's: its building, else the site of the own-site plan it is spotted on.
  const closetSite = (closet: NonNullable<PlotDocument["closets"]>[number]): string => {
    if ((closet.building ?? "").trim()) return closet.building!.trim();
    const sheet = sheets.find((one) => one.ownSite && closetSpotOn(closet, one.id));
    return sheet ? sheet.titleBlock.site.trim() : "";
  };
  const buildings = [...new Set([...document.devices.map(siteOf), ...(document.closets ?? []).map(closetSite)].filter(Boolean))];
  if (!buildings.some((name) => name.toLowerCase() === want)) throw new ArgsError(`There is no site "${site}". This job has: ${buildings.join("; ") || "none (name each plan's building with sheet building, or its own site)"}.`);
  const devices = document.devices.filter((device) => siteOf(device).toLowerCase() === want);
  const closets = (document.closets ?? []).filter((closet) => closetSite(closet).toLowerCase() === want);
  const kept = new Set(closets.map((closet) => closet.id));
  const equipment = (document.equipment ?? []).filter((item) => !item.closetId || kept.has(item.closetId));
  return { ...document, devices, closets, equipment, bomItems: [] } as PlotDocument;
}
