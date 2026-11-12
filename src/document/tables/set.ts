import type { PlotDocument } from "../model.ts";
import { SET_SCHEDULE_INFO, rowCount, setScheduleOf } from "../set-schedules/index.ts";
import type { SetColumn } from "../set-schedules/table.ts";
import { withRouteColumns } from "../set-schedules/cable.ts";
import { plural, rowKeys, type ColumnSpec, type TableData, type TableSpec } from "./spec.ts";

/**
 * The set schedules Plot reads off the model (set-schedules/*.ts) as table
 * specs: Access, Cable, AV and Paging, the bill of materials, LENS, zones,
 * amplifiers, stations and clocks. Their rows are the very rows the printed
 * Sheets read; a white cell writes one Device fact back, the rest follow the
 * plan and say why on hover.
 */

export const MODEL_SET_KINDS = ["access", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "storage", "demo"] as const;
export type ModelSetKind = (typeof MODEL_SET_KINDS)[number];

/** Why a column follows the plan, by its key, the same words on every table. */
const WHY_BY_KEY: Readonly<Record<string, string>> = {
  floor: "Plot reads this from the Device's floor.",
  sheet: "Plot reads this from the Sheet the Device sits on.",
  where: "Plot reads this from the closet the door's panel is in.",
  closet: "Plot reads this from the closet the cable runs to.",
  termination: "Plot reads this from the closet the cable runs to.",
  boardName: "Plot reads this from the panel layout on the H Sheets.",
  board: "Plot reads this from where the cables land on the panel (H Sheets).",
  port: "Plot reads this from where the cable lands.",
  lockPower: "Plot reads this from the lock power supply on the panel layout.",
  devicePower: "Plot reads this from the device power supply on the panel layout.",
  devices: "Plot lists the hardware it finds on this door on the plan.",
  lockType: "Plot reads this from the door's Typical.",
  code: "Plot reads this from the Device's cable. Change the cable on the Device.",
  type: "Plot reads this from the Cable Type or the Device's Typical.",
  from: "Plot reads this from the Device's tag.",
  to: "Plot reads this from where the cable lands.",
  terminations: "Plot reads this from the Typical's wiring.",
  pathway: "Plot reads this from the Pathways on the plan.",
  length: "Plot measures this along the Pathways on the plan.",
  typical: "Plot reads this from the Device's Typical.",
  maker: "Plot reads this from the Device's Block and Typical.",
  model: "Plot reads this from the Device's Block and Typical.",
  part: "Plot reads this from the Device's Block and Typical.",
  tap: "Plot reads this from the speaker's Typical.",
  line: "Plot names this cable from the Device's tag.",
  qty: "Plot counts this from the plan, the Typicals and the cables.",
};

const WHY_BY_TABLE: { readonly [Kind in ModelSetKind]: string } = {
  access: "Plot reads this from the door's hardware and its panel.",
  cable: "Plot reads this from the Device's Typical and cable.",
  av: "Plot reads this from the Device and its Typical.",
  bom: "Plot counts this from the plan, the Typicals and the cables. Change those to change it, or type a loose item in the Other Items rows.",
  lens: "Plot reads this from the Device and its Typical.",
  zones: "Plot reads this from the speakers and their Zone.",
  amps: "Plot reads this from the amplifier and the zones it lists.",
  stations: "Plot reads this from the classroom speakers.",
  clocks: "Plot reads this from the clock and its Typical.",
  intrusion: "Plot reads this from the alarm Device, its Typical and the zones left on its panel or expander.",
  storage: "Plot works this out from each camera's data rate, FPS, motion and days. Type those on the Camera Schedule.",
  demo: "Plot lists each Device you mark Remove. Change its status on the plan.",
};

/** The hover words for a column that takes no typing. */
export function setColumnWhy(kind: ModelSetKind, column: SetColumn): string | undefined {
  // The Bill of Materials' columns take typing only on Other Items rows: every other row says why not.
  if (kind === "bom") return WHY_BY_TABLE.bom;
  if (column.edit) return undefined;
  return WHY_BY_KEY[column.key] ?? WHY_BY_TABLE[kind];
}

function setData(document: PlotDocument, kind: ModelSetKind): TableData {
  const read = setScheduleOf(document, kind);
  const table = kind === "cable" ? withRouteColumns(read) : read;
  const grouped = table.groups.length > 1 && table.groups.some((group) => group.heading);
  const flat = table.groups.flatMap((group) => group.rows.map((row) => ({ group, row })));
  const keys = rowKeys(flat.map(({ row }) => ({ first: row.deviceIds[0] ?? "" })));
  const columns: ColumnSpec[] = table.columns.map((column) => {
    const why = setColumnWhy(kind, column);
    return { ...column, ...(why ? { why } : {}) };
  });
  return {
    columns,
    rows: flat.map(({ group, row }, index) => ({
      key: row.target ?? keys[index]!,
      refs: row.deviceIds,
      ...(row.target ? { target: row.target } : {}),
      ...(grouped ? { group: group.heading } : {}),
      cells: row.cells,
      ...(row.runId ? { runId: row.runId } : {}),
      ...(row.locked ? { locked: row.locked } : {}),
    })),
    ...(grouped ? { groupHeader: kind === "cable" ? "Floor" : "Group" } : {}),
    ...(table.total ? { total: table.total } : {}),
  };
}

const EMPTY: { readonly [Kind in ModelSetKind]: string } = {
  access: "No doors yet. Drop a door, reader or contact on the plan.",
  cable: "No cables yet. Give a Device a Typical or a cable in its bubble.",
  av: "No AV, paging or intercom Devices yet. Give a Device a paging or intercom Typical.",
  bom: "No Devices yet. Drag a Block onto the Sheet.",
  clocks: "No clocks yet. Drag a clock Block onto the Sheet.",
  intrusion: "No alarm Devices yet. Drag a BP, DPC or MS Block onto the Sheet.",
  storage: "No cameras that record to a recorder yet. Verkada cameras keep their video on the camera.",
  stations: "No classroom stations yet. Give a speaker Type V14.",
  amps: "No amplifiers yet. Drag an AMP Block onto the Sheet.",
  zones: "No paging zones yet. Type a Zone on a speaker.",
  lens: "No LENS Devices yet. Drag a LENS Block onto the Sheet.",
  demo: "Nothing to remove yet. Pick a Device on the plan and set its status to Remove.",
};

/** Excel's tab names are 31 characters at most: the long titles get a short one. */
const SHEET_NAME: { readonly [Kind in ModelSetKind]: string } = {
  access: "Access Control Point Schedule",
  cable: "Cable Schedule",
  av: "AV and Paging Schedule",
  bom: "Device Count and BOM",
  clocks: "Clock Schedule",
  intrusion: "Intrusion Zone Schedule",
  storage: "Storage and Bandwidth",
  stations: "Station Schedule",
  amps: "Amplifier Schedule",
  zones: "Paging Zone Schedule",
  lens: "LENS Device Schedule",
  demo: "Demolition List",
};

function countOf(document: PlotDocument, kind: ModelSetKind): string {
  const info = SET_SCHEDULE_INFO[kind];
  // "Card readers" under the title, so beside the Wireless AP Block no one reads it as Wi-Fi.
  if (kind === "access") return `Card readers · ${plural(rowCount(setScheduleOf(document, "access")), "door")}`;
  if (kind === "bom") return plural(document.devices.length, "Device");
  if (kind === "clocks") return plural(setScheduleOf(document, "clocks").groups[0]?.rows.length ?? 0, "clock");
  return plural(rowCount(setScheduleOf(document, kind)), info.unit);
}

/** The column a row is known by in Excel: the table's own header for it. */
const MATCH_BY: { readonly [Kind in ModelSetKind]?: string } = { cable: "Cable Tag", bom: "Item", access: "Point Name", zones: "Zone", amps: "Amp Tag", clocks: "Tag", intrusion: "Point Name" };

export function setTableSpec(kind: ModelSetKind): TableSpec {
  const info = SET_SCHEDULE_INFO[kind];
  return {
    id: kind,
    title: info.title,
    ...(kind === "bom" ? { short: "Device Count and BOM" } : {}),
    unit: info.unit,
    section: info.section,
    source: "model",
    matchBy: MATCH_BY[kind] ?? "Device Name",
    sheetName: SHEET_NAME[kind],
    data: (document) => setData(document, kind),
    count: (document) => countOf(document, kind),
    empty: EMPTY[kind],
  };
}
