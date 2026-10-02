import { withDerivedLocations } from "./derived-rooms.ts";
import type { OpenScheduleKind, PlotDocument, ScheduleField } from "../document/model.ts";
import {
  PATCHING_FIELDS,
  parsePatchingTable,
  patchingRowsOf,
  type PatchingExcelRow,
  type PatchingField,
} from "../document/patching.ts";
import { isReadOnlyScheduleKind, parseScheduleTable, scheduleRowsOf, type ReadOnlyScheduleKind, type ScheduleExcelRow } from "../document/schedule.ts";
import { cameraMounting, cameraView, setScheduleOf, type SetCellEdit } from "../document/set-schedules/index.ts";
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

export type GridColumnKey =
  | "tag"
  | "type"
  | "sheet"
  | "reader"
  | "contact"
  | "rex"
  | "cable"
  | "typical"
  | "cableLength"
  | "pathway"
  | PatchingField
  | DeviceFieldKey
  /** Camera lens columns, read off the Typical and the view cone (set-schedules/camera.ts). */
  | "lens"
  | "angle"
  | "heading"
  | "purpose"
  | "reach"
  /** Patching: the home closet a row sits under, on a job with two or more closets. */
  | "closet"
  /** A column of a schedule read off the model, by its place. */
  | `set-${number}`;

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
  /** A schedule read off the model: what typing in each column changes, by column. */
  readonly setEdits?: readonly (SetCellEdit | undefined)[];
  /** And which Device and cable run each row writes to, by row id. */
  readonly targets?: ReadonlyMap<string, { readonly deviceId: string; readonly deviceIds: readonly string[]; readonly runId?: string }>;
  /** Cells that take no typing though their column does: "rowId:column". */
  readonly locked?: ReadonlySet<string>;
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
  // SE-011 N01's mounting columns, typed (Isaiah, 2026-10-02).
  { key: "surface", title: "Surface", readOnly: false, width: 80 },
  { key: "ceilingType", title: "Ceiling type", readOnly: false, width: 100 },
  { key: "wallType", title: "Wall type", readOnly: false, width: 88 },
  // Read off the camera's Typical and view cone, and its patch fields: the
  // printed Camera Schedule's lens columns, so the two never disagree.
  { key: "lens", title: "Lens (H)", readOnly: true, width: 96 },
  { key: "angle", title: "Set to", readOnly: true, width: 64 },
  { key: "heading", title: "Heading", readOnly: true, width: 72 },
  { key: "purpose", title: "Purpose", readOnly: true, width: 84 },
  { key: "reach", title: "Reach", readOnly: true, width: 64 },
  { key: "switch", title: "Switch", readOnly: true, width: 88 },
  { key: "switchPort", title: "Switch port", readOnly: true, width: 92 },
  // No IP: EDC never assigns camera IPs (Isaiah, 2026-10-02). The Patching
  // Schedule keeps the IP field.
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

const PATCHING_CLOSET_COLUMN: GridColumn = { key: "closet", title: "Closet", readOnly: true, width: 100 };

export function gridColumns(kind: OpenScheduleKind, document?: PlotDocument): readonly GridColumn[] {
  if (isReadOnlyScheduleKind(kind)) return document ? setGridOf(document, kind).columns : [];
  return kind === "patching" ? PATCHING_COLUMNS : kind === "camera" ? CAMERA_COLUMNS : DOOR_COLUMNS;
}

/**
 * A schedule read off the model, as a grid: every column read-only, a group
 * column first when the table has groups (Floor on the Cable Schedule), one
 * row per printed row. A Device with several rows (a cable per run) gets ids
 * "id", "id#2", so each row keeps its own number; the part before # finds
 * the Device on the plan.
 */
type SetGrid = Required<Pick<GridView, "setEdits" | "targets" | "locked">> & { columns: GridColumn[]; ids: string[]; cells: string[][] };

function setGridOf(document: PlotDocument, kind: ReadOnlyScheduleKind): SetGrid {
  const table = setScheduleOf(document, kind);
  const grouped = table.groups.length > 1 && table.groups.some((group) => group.heading);
  const columns: GridColumn[] = [
    ...(grouped ? [{ key: "set-0" as const, title: kind === "cable" ? "Floor" : "Group", readOnly: true, width: 80 }] : []),
    ...table.columns.map((column, index) => ({ key: `set-${index + 1}` as const, title: column.header, readOnly: !column.edit, width: Math.round(48 + column.weight * 56) })),
  ];
  const setEdits = [...(grouped ? [undefined] : []), ...table.columns.map((column) => column.edit)];
  const targets = new Map<string, { deviceId: string; deviceIds: readonly string[]; runId?: string }>();
  const locked = new Set<string>();
  const seen = new Map<string, number>();
  const ids: string[] = [];
  const cells: string[][] = [];
  table.groups.forEach((group) => {
    for (const row of group.rows) {
      const first = row.deviceIds[0] ?? "";
      const count = (seen.get(first) ?? 0) + 1;
      seen.set(first, count);
      const id = first ? (count > 1 ? `${first}#${count}` : first) : `#row-${ids.length + 1}`;
      ids.push(id);
      cells.push([...(grouped ? [group.heading] : []), ...row.cells]);
      if (first) targets.set(id, { deviceId: first, deviceIds: row.deviceIds, ...(row.runId ? { runId: row.runId } : {}) });
      for (const key of row.locked ?? []) {
        const at = table.columns.findIndex((column) => column.key === key);
        if (at >= 0) locked.add(`${id}:${columns[at + (grouped ? 1 : 0)]!.key}`);
      }
    }
  });
  if (table.total) {
    ids.push("#total");
    cells.push([...(grouped ? [""] : []), ...table.total]);
  }
  // A row with no Device (a total) takes no typing anywhere.
  for (const id of ids) if (!targets.has(id)) columns.forEach((column) => !column.readOnly && locked.add(`${id}:${column.key}`));
  return { columns, ids, cells, setEdits, targets, locked };
}

/** The Device a grid row stands for: the id before any "#". */
export function deviceOfGridRow(id: string | null | undefined): string | null {
  const device = (id ?? "").split("#")[0] ?? "";
  return device || null;
}

/** The grid's rows, straight from the Devices: a row is a Device. */
export function gridViewOf(shown: PlotDocument, kind: OpenScheduleKind): GridView {
  // Blank Locations show the plan's room, read on the fly (derived-rooms.ts).
  const document = withDerivedLocations(shown);
  if (isReadOnlyScheduleKind(kind)) {
    return { kind, ...setGridOf(document, kind) };
  }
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
    // Two or more closets: rows come grouped by home closet, and a Closet column leads, as Floor leads the Cable Schedule.
    const shownColumns = rows.some((row) => row.closet) ? [PATCHING_CLOSET_COLUMN, ...columns] : columns;
    const cell = (row: (typeof rows)[number], key: GridColumnKey): string =>
      link(row.deviceId, key) ?? (key === "location" ? row.room : key === "sheet" ? row.sheet : String(row[key as keyof typeof row] ?? ""));
    return { kind, columns: shownColumns, ids: rows.map((row) => row.deviceId), cells: rows.map((row) => shownColumns.map((column) => cell(row, column.key))), autoLocation, overridden, typicalSource };
  }
  const rows = scheduleRowsOf(document, kind);
  const byDevice = new Map(document.devices.map((device) => [device.id, device]));
  const derived = (deviceId: string, key: GridColumnKey): string | null => {
    if (kind !== "camera") return null;
    const device = byDevice.get(deviceId);
    if (!device) return null;
    if (key === "switch" || key === "switchPort" || key === "ip") return device.patch[key];
    if (key === "lens" || key === "angle" || key === "heading" || key === "purpose" || key === "reach") return cameraView(document, device)[key];
    // Typed, else read off the mount: the same words the printed Camera Schedule shows.
    if (key === "surface" || key === "ceilingType" || key === "wallType") return cameraMounting(document, device)[["surface", "ceilingType", "wallType"].indexOf(key)]!;
    return null;
  };
  return {
    kind,
    columns,
    ids: rows.map((row) => row.deviceId),
    cells: rows.map((row) => columns.map((column) => link(row.deviceId, column.key) ?? derived(row.deviceId, column.key) ?? String(row[column.key as keyof typeof row] ?? ""))),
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
  | { readonly type: "setDeviceLinkText"; readonly deviceId: string; readonly field: "cable" | "typical"; readonly text: string }
  | { readonly type: "setRunLabel"; readonly runId: string; readonly label: string };

/**
 * A typed cell in a schedule read off the model, as the Plot action it
 * becomes: the row's Device takes the field, cable or Typical, or its cable
 * run takes the tag. A cell with no way back into the model is refused.
 */
function setActionsForEdit(view: GridView, edit: GridEdit): GridEditAction[] {
  const at = view.columns.findIndex((column) => column.key === edit.key);
  const how = view.setEdits?.[at];
  const target = view.targets?.get(edit.deviceId);
  const action = setActionForEdit(view, edit);
  if (!action || action.type !== "editScheduleField" || !target || how?.kind !== "field") return action ? [action] : [];
  // A door's name and panel belong to every Device on the door, so the door stays one door.
  if (how.field !== "door" && how.field !== "panel" && how.field !== "fireRelease") return [action];
  return target.deviceIds.map((deviceId) => ({ ...action, deviceId }));
}

function setActionForEdit(view: GridView, edit: GridEdit): GridEditAction | null {
  const at = view.columns.findIndex((column) => column.key === edit.key);
  const how = view.setEdits?.[at];
  const target = view.targets?.get(edit.deviceId);
  if (!how || !target || view.locked?.has(`${edit.deviceId}:${edit.key}`)) return null;
  const value = edit.value.trim();
  switch (how.kind) {
    case "field":
      return { type: "editScheduleField", deviceId: target.deviceId, field: how.field, value };
    case "link":
      // The printed detail reads "A1 (L01)": the Typical is the code before the Sheet.
      return { type: "setDeviceLinkText", deviceId: target.deviceId, field: how.field, text: how.field === "typical" ? value.replace(/\s*\([^)]*\)\s*$/, "") : value };
    case "patch":
      return { type: "editPatchingField", deviceId: target.deviceId, field: how.field, value };
    case "runLabel":
      return target.runId ? { type: "setRunLabel", runId: target.runId, label: value } : null;
  }
}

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

function actionValue(action: GridEditAction): string {
  return action.type === "setDeviceLinkText" ? action.text : action.type === "setRunLabel" ? action.label : action.value;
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
    const list = isReadOnlyScheduleKind(view.kind) ? setActionsForEdit(view, edit) : [actionForEdit(view.kind, edit)].filter((item): item is GridEditAction => item !== null);
    const action = list[0] ?? null;
    const shown = action?.type === "setDeviceLinkText" && action.field === "typical" ? current?.replace(/\s*\([^)]*\)\s*$/, "") : current;
    if (action && shown !== actionValue(action) && shown?.trim() !== actionValue(action)) {
      actions.push(...list);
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
  // A schedule read off the model takes a pasted block cell for cell over its
  // own rows, in the columns that take typing; it never makes a row.
  if (isReadOnlyScheduleKind(view.kind)) {
    const edits: GridEdit[] = [];
    let skipped = 0;
    block.forEach((pasted, offset) => {
      const rowId = view.ids[input.anchor.row + offset];
      if (!rowId || !view.targets?.has(rowId)) {
        skipped += 1;
        return;
      }
      pasted.forEach((value, index) => {
        const column = view.columns[input.anchor.col + index];
        if (column && !column.readOnly) edits.push({ deviceId: rowId, key: column.key, value });
      });
    });
    return { header: false, renames: [], edits, scheduleRows: [], patchingRows: [], skipped };
  }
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
