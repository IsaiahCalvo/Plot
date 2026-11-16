import { doorRoleOf } from "../door-schedule.ts";
import type { PlotDocument } from "../model.ts";
import { scheduleRowsOf } from "../schedule.ts";
import { CABLE, CABLE_LENGTH, LOCATION, PATHWAY, SHEET, TAG, TYPE, TYPICAL, linkCells, shown, typed } from "./device-columns.ts";
import { plural, type ColumnSpec, type TableSpec } from "./spec.ts";

/**
 * The Door Schedule: one row per door. Reader, Contact and REX name the
 * hardware on that door; they are read off the plan, not typed (a reader's
 * own Door field ties it).
 */

const HARDWARE_WHY = "Plot finds this door's hardware on the plan. Move the hardware, or type its Door, to change it.";

export const DOOR_COLUMNS: readonly ColumnSpec[] = [
  { ...TAG, width: 76 },
  { ...TYPE, width: 92 },
  { ...SHEET, width: 52 },
  typed("door", "Door", 60),
  shown("reader", "Reader", 80, HARDWARE_WHY),
  shown("contact", "Contact", 80, HARDWARE_WHY),
  shown("rex", "REX", 68, HARDWARE_WHY),
  { ...LOCATION, width: 100 },
  // The lock this door takes when it differs from its Typical's (Haledon, hub job 98 gap 2): blank follows the Typical.
  typed("lockModel", "Lock Model", 100),
  typed("description", "Description", 114),
  CABLE,
  TYPICAL,
  CABLE_LENGTH,
  PATHWAY,
];

/** "2 doors", and the reader or contact on no door after it, so the card never counts hardware as doors. */
function doorCount(document: PlotDocument): string {
  const rows = scheduleRowsOf(document, "door");
  // A row that names hardware is a door too: a Door Block's, or one Plot made
  // from hardware that sits together or by an Opening (critique 4, finding 7).
  const byId = new Map(document.devices.map((device) => [device.id, device]));
  const doors = rows.filter((row) => row.reader || row.contact || row.rex || doorRoleOf(document.stencil, byId.get(row.deviceId)!) === "door").length;
  const loose = rows.length - doors;
  if (loose === 0) return plural(doors, "door");
  return doors === 0 ? `${loose} not on a door` : `${plural(doors, "door")} · ${loose} not on a door`;
}

export const doorSpec: TableSpec = {
  id: "door",
  title: "Door Schedule",
  unit: "door",
  section: "I",
  source: "devices",
  matchBy: "Tag",
  sheetName: "Door Schedule",
  count: doorCount,
  empty: "No door Blocks yet. Drag a Block onto the Page, or paste rows from Excel.",
  data: (document) => {
    const rows = scheduleRowsOf(document, "door");
    const link = linkCells(document);
    return {
      columns: DOOR_COLUMNS,
      rows: rows.map((row) => ({
        key: row.deviceId,
        refs: [row.deviceId],
        cells: DOOR_COLUMNS.map((column) => link(row.deviceId, column.key) ?? String(row[column.key as keyof typeof row] ?? "")),
      })),
    };
  },
};
