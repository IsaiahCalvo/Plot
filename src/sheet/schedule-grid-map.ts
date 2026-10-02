import { withDerivedLocations } from "./derived-rooms.ts";
import type { OpenScheduleKind, PlotDocument, ScheduleField } from "../document/model.ts";
import {
  PATCHING_FIELDS,
  parsePatchingTable,
  patchingRowsOf,
  type PatchingExcelRow,
  type PatchingField,
} from "../document/patching.ts";
import { parseScheduleTable, scheduleRowsOf, type ScheduleExcelRow } from "../document/schedule.ts";
import { isDeviceFieldKey, type DeviceFieldKey } from "../document/device.ts";
import { parseDelimited } from "../document/delimited.ts";
import { cableSpecText, typicalSlotText } from "../document/device-links.ts";
import { compareTypicals, typicalCode } from "../document/typicals.ts";

/**
 * The pure half of the Schedule grid: which columns a Schedule has, what the
 * grid shows for each Device, and how a typed cell or a pasted block turns
 * into Plot actions. No DOM here, so the paste contract is testable in node.
 * The grid engine itself (Jspreadsheet CE) lives in `schedule-grid.ts`.
 */

export type GridColumnKey = "tag" | "type" | "sheet" | "reader" | "contact" | "rex" | "cable" | "typical" | "cableLength" | "pathway" | PatchingField | DeviceFieldKey;

export type GridColumn = {
  readonly key: GridColumnKey;
  readonly title: string;
  readonly readOnly: boolean;
  readonly width: number;
};

export type GridView = {
  readonly kind: OpenScheduleKind;
  readonly columns: readonly GridColumn[];
  /** One Device id per row, in the order the rows are drawn. */
  readonly ids: readonly string[];
  readonly cells: readonly (readonly string[])[];
  /** Devices whose Location is the plan's room, not typed (review 8: they looked typed). */
  readonly autoLocation?: ReadonlySet<string>;
  /** Cable and Typical cells he set by hand, not the default: "deviceId:cable". */
  readonly overridden?: ReadonlySet<string>;
  /** The Typical column's picks: every code, then TBD and blank. */
  readonly typicalSource?: readonly string[];
};

/** Schneider's schedules carry the bubble's two lower halves: Cables and Installation Detail. */
const CABLE: GridColumn = { key: "cable", title: "Cable", readOnly: false, width: 64 };
const TYPICAL: GridColumn = { key: "typical", title: "Typical", readOnly: false, width: 68 };
/** Read off the Pathways on the plan (pathways.ts), never typed. */
const CABLE_LENGTH: GridColumn = { key: "cableLength", title: "Cable length", readOnly: true, width: 108 };
const PATHWAY: GridColumn = { key: "pathway", title: "Pathway", readOnly: true, width: 128 };

// Sized so a Camera or Door Schedule fits the 792px card without scrolling
// sideways; full width gives Description the rest.
const TAG: GridColumn = { key: "tag", title: "Tag", readOnly: false, width: 88 };
const TYPE: GridColumn = { key: "type", title: "Type", readOnly: false, width: 150 };
const SHEET: GridColumn = { key: "sheet", title: "Sheet", readOnly: true, width: 64 };
const LOCATION: GridColumn = { key: "location", title: "Location", readOnly: false, width: 116 };

/**
 * Isaiah's Excel columns (workflow audit 13). Location is the room, typed or
 * read off the plan; Sheet is where the Device sits and is not typed.
 */
const CAMERA_COLUMNS: readonly GridColumn[] = [
  TAG,
  TYPE,
  SHEET,
  LOCATION,
  { key: "model", title: "Model", readOnly: false, width: 92 },
  { key: "mountHeight", title: "Mount height", readOnly: false, width: 110 },
  { key: "description", title: "Description", readOnly: false, width: 132 },
  CABLE,
  TYPICAL,
  CABLE_LENGTH,
  PATHWAY,
];

/**
 * One row per door. Reader, Contact and REX name the hardware on that door;
 * they are read off the plan, not typed (a reader's own Door field ties it).
 */
const DOOR_COLUMNS: readonly GridColumn[] = [
  { ...TAG, width: 76 },
  { ...TYPE, width: 92 },
  { ...SHEET, width: 52 },
  { key: "door", title: "Door", readOnly: false, width: 60 },
  { key: "reader", title: "Reader", readOnly: true, width: 80 },
  { key: "contact", title: "Contact", readOnly: true, width: 80 },
  { key: "rex", title: "REX", readOnly: true, width: 68 },
  { ...LOCATION, width: 100 },
  { key: "description", title: "Description", readOnly: false, width: 114 },
  CABLE,
  TYPICAL,
  CABLE_LENGTH,
  PATHWAY,
];

/** 1258px in all: the full-width card shows every column at 1440 (workflow audit 13). */
const PATCHING_COLUMNS: readonly GridColumn[] = [
  { ...TAG, width: 80 },
  { key: "description", title: "Description", readOnly: false, width: 128 },
  { ...SHEET, width: 64 },
  { ...LOCATION, width: 108 },
  { key: "switch", title: "Switch", readOnly: false, width: 96 },
  { key: "switchPort", title: "Switch port", readOnly: false, width: 100 },
  { key: "patchPanelPort", title: "Patch-panel port", readOnly: false, width: 128 },
  { key: "vlan", title: "VLAN", readOnly: false, width: 64 },
  { key: "ip", title: "IP", readOnly: false, width: 100 },
  { key: "subnetMask", title: "Subnet mask", readOnly: false, width: 108 },
  { key: "gateway", title: "Gateway", readOnly: false, width: 100 },
  { key: "mac", title: "MAC", readOnly: false, width: 132 },
  CABLE,
  TYPICAL,
];

export function gridColumns(kind: OpenScheduleKind): readonly GridColumn[] {
  return kind === "patching" ? PATCHING_COLUMNS : kind === "camera" ? CAMERA_COLUMNS : DOOR_COLUMNS;
}

/** The grid's rows, straight from the Devices: a row is a Device. */
export function gridViewOf(shown: PlotDocument, kind: OpenScheduleKind): GridView {
  // Blank Locations show the plan's room, read on the fly (derived-rooms.ts).
  const document = withDerivedLocations(shown);
  const columns = gridColumns(kind);
  const typed = new Map(shown.devices.map((device) => [device.id, Boolean(device.fields?.location)]));
  const autoLocation = new Set(document.devices.filter((device) => device.fields?.location && !typed.get(device.id)).map((device) => device.id));
  const byId = new Map(shown.devices.map((device) => [device.id, device]));
  const overridden = new Set<string>();
  const link = (deviceId: string, key: GridColumnKey): string | null => {
    const device = byId.get(deviceId);
    if (!device || (key !== "cable" && key !== "typical")) return null;
    if (device[key]?.override) overridden.add(`${deviceId}:${key}`);
    return key === "cable" ? cableSpecText(device.cable, shown.cableTypes) : typicalSlotText(device.typical, shown.typicals);
  };
  const typicalSource = ["", ...[...shown.typicals].sort(compareTypicals).map(typicalCode), "TBD"];
  if (kind === "patching") {
    const rows = patchingRowsOf(document);
    const cell = (row: (typeof rows)[number], key: GridColumnKey): string =>
      link(row.deviceId, key) ?? (key === "location" ? row.room : key === "sheet" ? row.sheet : String(row[key as keyof typeof row] ?? ""));
    return { kind, columns, ids: rows.map((row) => row.deviceId), cells: rows.map((row) => columns.map((column) => cell(row, column.key))), autoLocation, overridden, typicalSource };
  }
  const rows = scheduleRowsOf(document, kind);
  return {
    kind,
    columns,
    ids: rows.map((row) => row.deviceId),
    cells: rows.map((row) => columns.map((column) => link(row.deviceId, column.key) ?? String(row[column.key as keyof typeof row] ?? ""))),
    autoLocation,
    overridden,
    typicalSource,
  };
}

/** One typed cell, fill or clear, named by Device and column. */
export type GridEdit = {
  readonly deviceId: string;
  readonly key: GridColumnKey;
  readonly value: string;
};

/** The Plot action one grid edit becomes, or null for a read-only column. */
export type GridEditAction =
  | { readonly type: "editScheduleField"; readonly deviceId: string; readonly field: ScheduleField | "tag"; readonly value: string }
  | { readonly type: "editPatchingField"; readonly deviceId: string; readonly field: PatchingField; readonly value: string }
  | { readonly type: "setDeviceLinkText"; readonly deviceId: string; readonly field: "cable" | "typical"; readonly text: string };

export function actionForEdit(kind: OpenScheduleKind, edit: GridEdit): GridEditAction | null {
  const column = gridColumns(kind).find((item) => item.key === edit.key);
  if (!column || column.readOnly) {
    return null;
  }
  if (edit.key === "tag") {
    return { type: "editScheduleField", deviceId: edit.deviceId, field: "tag", value: edit.value.trim() };
  }
  if (edit.key === "cable" || edit.key === "typical") {
    return { type: "setDeviceLinkText", deviceId: edit.deviceId, field: edit.key, text: edit.value.trim() };
  }
  if (isDeviceFieldKey(edit.key)) {
    return { type: "editScheduleField", deviceId: edit.deviceId, field: edit.key, value: edit.value.trim() };
  }
  if (kind === "patching") {
    const field = PATCHING_FIELDS.find((item) => item === edit.key);
    return field ? { type: "editPatchingField", deviceId: edit.deviceId, field, value: edit.value } : null;
  }
  if (edit.key === "type" || edit.key === "description") {
    return { type: "editScheduleField", deviceId: edit.deviceId, field: edit.key, value: edit.value };
  }
  return null;
}

/**
 * Edits that change nothing are dropped, so a clear over blank cells or a
 * fill that repeats the same value writes no undo step.
 */
export function actionsForEdits(view: GridView, edits: readonly GridEdit[]): GridEditAction[] {
  const actions: GridEditAction[] = [];
  for (const edit of edits) {
    const row = view.ids.indexOf(edit.deviceId);
    const col = view.columns.findIndex((item) => item.key === edit.key);
    const current = row >= 0 && col >= 0 ? (view.cells[row]?.[col] ?? "") : null;
    const action = actionForEdit(view.kind, edit);
    if (action && current !== (action.type === "setDeviceLinkText" ? action.text : action.value)) {
      actions.push(action);
    }
  }
  return actions;
}

/**
 * What a paste into the grid does. `renames` are Tag cells pasted over an
 * existing row. `rows` are the Excel rows for the existing Excel apply, so a
 * paste gets the same by-Tag match, the same keep-mine / take-Excel clash
 * rules, and the same "Excel never places on the plan" guard as Import.
 */
export type GridPastePlan = {
  /** True when the block carried its own header row with a Tag column. */
  readonly header: boolean;
  readonly renames: readonly { readonly deviceId: string; readonly from: string; readonly to: string }[];
  /**
   * A bare block over existing rows is his own typing, not Excel's: it
   * overwrites those cells as grid edits, one undo step, never a clash.
   */
  readonly edits: readonly GridEdit[];
  /** Header blocks, and bare rows past the last Device, go through the Excel apply. */
  readonly scheduleRows: readonly ScheduleExcelRow[];
  readonly patchingRows: readonly PatchingExcelRow[];
  /** Pasted rows past the last row with no Tag to match them by. */
  readonly skipped: number;
};

/**
 * Excel's clipboard: rows on newlines, cells on tabs, a trailing newline, and
 * a cell with a line break or tab in quotes. Always tabs, so a comma in a
 * Description ("Lobby, north wall") never splits a cell.
 */
export function splitClipboardBlock(text: string): string[][] {
  const rows = parseDelimited(text, "\t");
  return rows.length === 0 ? [[""]] : rows;
}

function hasHeaderRow(block: readonly (readonly string[])[]): boolean {
  return (block[0] ?? []).some((cell) => cell.trim().toLowerCase() === "tag");
}

function excelRowOf(kind: OpenScheduleKind, columns: readonly GridColumn[], cells: readonly string[]): ScheduleExcelRow | PatchingExcelRow {
  const value = (key: GridColumnKey): string => cells[columns.findIndex((column) => column.key === key)] ?? "";
  if (kind === "patching") {
    return {
      tag: value("tag"),
      description: value("description"),
      location: value("location"),
      switch: value("switch"),
      switchPort: value("switchPort"),
      patchPanelPort: value("patchPanelPort"),
      vlan: value("vlan"),
      ip: value("ip"),
      subnetMask: value("subnetMask"),
      gateway: value("gateway"),
      mac: value("mac"),
    };
  }
  const extra: Record<string, string> = {};
  for (const column of columns) {
    if (isDeviceFieldKey(column.key)) {
      extra[column.key] = value(column.key);
    }
  }
  return { ...extra, tag: value("tag"), type: value("type"), sheet: value("sheet"), description: value("description") };
}

/**
 * Map a block pasted at `anchor` (the top-left selected cell) onto the grid.
 * A block with a Tag header is an Excel table: it updates rows by Tag, like
 * Import. A bare block lands cell for cell from the anchor, the way Excel
 * pastes; read-only columns and cells past the last column are left alone.
 * Rows past the last Device need a Tag in the block to become a new row.
 */
export function planGridPaste(input: {
  view: GridView;
  text: string;
  anchor: { readonly row: number; readonly col: number };
}): GridPastePlan {
  const { view } = input;
  const block = splitClipboardBlock(input.text);
  const patching = view.kind === "patching";
  if (hasHeaderRow(block)) {
    return {
      header: true,
      renames: [],
      edits: [],
      scheduleRows: patching ? [] : parseScheduleTable(block),
      patchingRows: patching ? parsePatchingTable(block) : [],
      skipped: 0,
    };
  }
  const tagCol = view.columns.findIndex((column) => column.key === "tag");
  const renames: { deviceId: string; from: string; to: string }[] = [];
  const edits: GridEdit[] = [];
  const rows: (ScheduleExcelRow | PatchingExcelRow)[] = [];
  let skipped = 0;
  block.forEach((pasted, offset) => {
    const at = input.anchor.row + offset;
    const deviceId = view.ids[at];
    const cells = [...(view.cells[at] ?? view.columns.map(() => ""))];
    const from = cells[tagCol] ?? "";
    pasted.forEach((value, index) => {
      const col = input.anchor.col + index;
      const column = view.columns[col];
      if (column && !column.readOnly) {
        cells[col] = value;
      }
    });
    const tag = (cells[tagCol] ?? "").trim();
    if (!tag) {
      skipped += deviceId ? 0 : 1;
      return;
    }
    if (deviceId && tag !== from) {
      renames.push({ deviceId, from, to: tag });
    }
    if (deviceId) {
      pasted.forEach((value, index) => {
        const column = view.columns[input.anchor.col + index];
        if (column && !column.readOnly && column.key !== "tag") {
          edits.push({ deviceId, key: column.key, value });
        }
      });
      return;
    }
    cells[tagCol] = tag;
    rows.push(excelRowOf(view.kind, view.columns, cells));
  });
  return {
    header: false,
    renames,
    edits,
    scheduleRows: patching ? [] : (rows as ScheduleExcelRow[]),
    patchingRows: patching ? (rows as PatchingExcelRow[]) : [],
    skipped,
  };
}
