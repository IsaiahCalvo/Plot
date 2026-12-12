import type { PlotDocument } from "../model.ts";
import { scheduleRowsOf } from "../schedule.ts";
import { cameraMounting, cameraView } from "../set-schedules/index.ts";
import { CABLE, CABLE_LENGTH, LOCATION, PATHWAY, SHEET, TAG, TYPE, TYPICAL, linkCells, shown, typed } from "./device-columns.ts";
import { plural, type ColumnSpec, type TableSpec } from "./spec.ts";

/**
 * The Camera Schedule: one row per camera Device, Isaiah's Excel columns
 * (workflow audit 13). Location is the room, typed or read off the plan;
 * Sheet is where the Device sits and is not typed.
 */

const VIEW_WHY = "Plot reads this from the camera's Typical and its view cone. Change those to change it.";
const PATCH_WHY = "Plot reads this from the Patching Schedule. Change it there.";

export const CAMERA_COLUMNS: readonly ColumnSpec[] = [
  TAG,
  TYPE,
  SHEET,
  LOCATION,
  typed("model", "Model", 92),
  typed("mountHeight", "Mount height", 110),
  typed("description", "Description", 132),
  CABLE,
  TYPICAL,
  // SE-011 N01's mounting columns, typed (Isaiah, 2026-10-02).
  typed("surface", "Surface", 80),
  typed("ceilingType", "Ceiling type", 100),
  typed("wallType", "Wall type", 88),
  // What the Storage and Bandwidth table works from (set-schedules/storage.ts); blank takes its defaults.
  typed("recordKbps", "Data rate (Kbps)", 104),
  typed("fps", "FPS", 56),
  typed("motion", "Motion %", 76),
  typed("recordDays", "Days", 56),
  // Read off the camera's Typical and view cone, and its patch fields: the
  // printed Camera Schedule's lens columns, so the two never disagree.
  shown("lens", "Lens (H)", 96, VIEW_WHY),
  shown("angle", "View angle", 84, VIEW_WHY),
  shown("heading", "Heading", 72, VIEW_WHY),
  shown("purpose", "Purpose", 84, VIEW_WHY),
  shown("reach", "Reach", 64, VIEW_WHY),
  shown("switch", "Switch", 88, PATCH_WHY),
  shown("switchPort", "Switch port", 92, PATCH_WHY),
  // No IP: EDC never assigns camera IPs (Isaiah, 2026-10-02). The Patching
  // Schedule keeps the IP field.
  CABLE_LENGTH,
  PATHWAY,
];

const FROM_TYPICAL = "Plot reads this from the camera's Typical.";

/**
 * Why a printed Camera Schedule column takes no typing (N01's own columns the
 * grid has no field for): the hover words, and the hint a double-click on the
 * Page shows. A column read off the Typical names it, so the hint opens it.
 */
export const CAMERA_PRINT_WHY: Readonly<Record<string, string>> = {
  floor: "Plot reads this from the Block's floor.",
  type: FROM_TYPICAL,
  inOut: "Plot reads this from the Location (outside words, then room words), else the camera's Typical.",
  installation: FROM_TYPICAL,
  maker: FROM_TYPICAL,
  part1: FROM_TYPICAL,
  part2: FROM_TYPICAL,
  part3: FROM_TYPICAL,
  termination: "Plot reads this from the closet the cable runs to.",
  lens: FROM_TYPICAL,
  angle: "Plot reads this from the view cone on the plan.",
  heading: "Plot reads this from the view cone on the plan.",
  purpose: "Plot reads this from the view cone on the plan.",
  reach: "Plot works this out from the lens, the mount height and the view cone's purpose.",
  sheet: "Plot reads this from the Page the Block sits on.",
};

const VIEW_KEYS = ["lens", "angle", "heading", "purpose", "reach"] as const;
const MOUNT_KEYS = ["surface", "ceilingType", "wallType"] as const;

export const cameraSpec: TableSpec = {
  id: "camera",
  title: "Camera Schedule",
  unit: "camera",
  section: "N",
  source: "devices",
  matchBy: "Tag",
  sheetName: "Camera Schedule",
  count: (document) => plural(scheduleRowsOf(document, "camera").length, "camera"),
  empty: "No camera Blocks yet. Drag a Block onto the Page, or paste rows from Excel.",
  data: (document: PlotDocument) => {
    const rows = scheduleRowsOf(document, "camera");
    const link = linkCells(document);
    const byId = new Map(document.devices.map((device) => [device.id, device]));
    const derived = (deviceId: string, key: string): string | null => {
      const device = byId.get(deviceId);
      if (!device) return null;
      if (key === "switch" || key === "switchPort" || key === "ip") return device.patch[key];
      const view = VIEW_KEYS.find((item) => item === key);
      if (view) return cameraView(document, device)[view];
      // Typed, else read off the mount: the same words the printed Camera Schedule shows.
      const mount = MOUNT_KEYS.indexOf(key as (typeof MOUNT_KEYS)[number]);
      return mount >= 0 ? cameraMounting(document, device)[mount]! : null;
    };
    return {
      columns: CAMERA_COLUMNS,
      rows: rows.map((row) => ({
        key: row.deviceId,
        refs: [row.deviceId],
        cells: CAMERA_COLUMNS.map((column) => link(row.deviceId, column.key) ?? derived(row.deviceId, column.key) ?? String(row[column.key as keyof typeof row] ?? "")),
      })),
    };
  },
};
