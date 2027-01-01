import { patchingLinesOf, patchingRowsOf } from "../patching.ts";
import { CABLE, LOCATION, SHEET, TAG, TYPICAL, linkCells, typed } from "./device-columns.ts";
import { plural, type ColumnSpec, type TableSpec } from "./spec.ts";

/**
 * The Patching Schedule: one row per IP Device, grouped by home closet on a
 * job with two or more. Switch and port cells move the cable run (model
 * linking). 1258px in all: full width shows every column at 1440.
 */

export const PATCHING_COLUMNS: readonly ColumnSpec[] = [
  { ...TAG, width: 80 },
  typed("description", "Description", 128),
  { ...SHEET, width: 64 },
  { ...LOCATION, width: 108 },
  typed("switch", "Switch", 96),
  typed("switchPort", "Switch port", 100),
  typed("patchPanelPort", "Patch-panel port", 128),
  typed("vlan", "VLAN", 64),
  typed("ip", "IP", 100),
  typed("subnetMask", "Subnet mask", 108),
  typed("gateway", "Gateway", 100),
  typed("mac", "MAC", 132),
  CABLE,
  TYPICAL,
];

/** Two or more closets: a Closet column leads, as Floor leads the Cable Schedule. */
/** Picking another closet sends the Device there, as the plan's "Send to closet" does (schedule-grid-map.ts closetActionFor). */
export const PATCHING_CLOSET_COLUMN: ColumnSpec = typed("closet", "Closet", 100);

export const patchingSpec: TableSpec = {
  id: "patching",
  title: "Patching Schedule",
  unit: "IP Block",
  section: "D",
  source: "devices",
  matchBy: "Tag",
  sheetName: "Patching Schedule",
  count: (document) => plural(patchingRowsOf(document).length, "IP Block"),
  empty: "No IP Blocks yet. Cameras, intercoms, switches, WAPs and the ACP get a row here.",
  data: (document) => {
    const rows = patchingRowsOf(document);
    const columns = rows.some((row) => row.closet) ? [PATCHING_CLOSET_COLUMN, ...PATCHING_COLUMNS] : PATCHING_COLUMNS;
    const link = linkCells(document);
    const cell = (row: (typeof rows)[number], key: string): string =>
      link(row.deviceId, key) ?? (key === "location" ? row.room : key === "sheet" ? row.sheet : String(row[key as keyof typeof row] ?? ""));
    // Closet gear that is no Device (the pre-amp beside the amplifiers) reads here as it prints, and takes no typing.
    const gear = patchingLinesOf(document).flatMap((line) => (line.kind === "row" && line.row.gear ? [line.row] : []));
    // Its CAT 6 is A1, as paging-preamp-runs.ts gives every pre-amp (CAT 6 is always A1).
    const gearCell = (row: (typeof rows)[number], key: string): string => (key === "cable" ? "A1" : key === "description" ? row.blockName ?? "" : cell(row, key));
    return {
      columns,
      rows: [
        ...rows.map((row) => ({ key: row.deviceId, refs: [row.deviceId], ...(row.closet ? { group: row.closet } : {}), cells: columns.map((column) => cell(row, column.key)) })),
        ...gear.map((row) => ({ key: `gear:${row.tag}`, refs: [], ...(row.closet ? { group: row.closet } : {}), cells: columns.map((column) => gearCell(row, column.key)), locked: columns.map((column) => column.key) })),
      ],
    };
  },
};
