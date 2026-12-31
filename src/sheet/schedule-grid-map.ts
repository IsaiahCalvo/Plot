import { sameHeading } from "../document/tables/old-headings.ts";
import type { LaborAction } from "../document/labor/job.ts";
import { LABOR_RATES } from "../document/labor/rates.ts";
import { LABOR_ROW } from "../document/labor/table.ts";
import { jobKey, sameJob } from "../document/job-key.ts";
import { closetLabelIn, closetPlanOf } from "../document/closets.ts";
import type { FieldKind } from "../shell/field-kinds.ts";
import type { BomItemAction } from "../document/bom-items.ts";
import { BOM_ITEM_ROW, OTHER_ITEMS } from "../document/set-schedules/bom.ts";
import { ALARM_BUS_ROW } from "../document/set-schedules/cable.ts";
import { derivedRoomsSerial, withDerivedLocations } from "./derived-rooms.ts";
import { areaBomTable } from "../document/area-bom.ts";
import { devicesInAreaFilter } from "./area-filter-state.ts";
import type { OpenScheduleKind, PlotDocument, ScheduleField } from "../document/model.ts";
import {
  PATCHING_FIELDS,
  parsePatchingTable,
  type PatchingExcelRow,
  type PatchingField,
} from "../document/patching.ts";
import { isReadOnlyScheduleKind, parseScheduleTable, type ReadOnlyScheduleKind, type ScheduleExcelRow } from "../document/schedule.ts";
import type { SetCellEdit } from "../document/set-schedules/index.ts";
import { NO_HOME_CLOSET, cableLengthProblem, cableLengthTbd, isDeviceFieldKey, typedCableFeet, type DeviceFieldKey } from "../document/device.ts";
import { parseDelimited } from "../document/delimited.ts";
import { TAG_HEADINGS } from "../document/schedule.ts";
import { compareTypicals, typicalCode } from "../document/typicals.ts";
import { tableData, tableSpec, widthOf, type ColumnSpec, type TableData } from "../document/tables/index.ts";
import { CAMERA_COLUMNS } from "../document/tables/camera.ts";
import { cameraGridTable } from "../document/tables/camera-grid.ts";
import { DOOR_COLUMNS } from "../document/tables/door.ts";
import { PATCHING_COLUMNS } from "../document/tables/patching.ts";
import { customIdOf, customRowIndex, customRowKey, customTableOf, isCustomKind, type CustomTable } from "../document/tables/custom.ts";
import { planCustomPaste } from "../document/tables/custom-excel.ts";
import type { CustomTableAction } from "../document/tables/custom-actions.ts";
import { doorLanding, type PanelHandAction } from "../document/panel-layout/hand-actions.ts";
import { jobPanels, type PanelHost } from "../document/panel-layout/doors.ts";
import { jobGateways } from "../document/panel-layout/wireless.ts";
import type { CellNoteAction } from "../document/cell-notes.ts";
import { noteCellKey } from "./schedule-grid-notes.ts";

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
  | `set-${number}`
  /** A printed Camera Schedule column the Device grid has no field for: Plot's words, read only. */
  | `print-${string}`;

export type GridColumn = {
  readonly key: GridColumnKey;
  readonly title: string;
  readonly readOnly: boolean;
  readonly width: number;
  /** Why the column takes no typing, shown on hover (the table spec's words). */
  readonly why?: string;
  /** The printed schedule's column this one shows (its SetColumn key), so a cell on the Page finds its grid cell. */
  readonly printKey?: string;
};

export type GridView = {
  /** This tab may only look: no column takes typing (schedule-grid.ts). */
  readonly lookOnly?: true;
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
  /** The Cable column's picks: the Project's Cable Types codes, in that table's order. */
  readonly cableSource?: readonly string[];
  /** Patching's Closet column picks: each closet's label, and its id, then Plot's own pick. */
  readonly closetSource?: readonly { readonly id: string; readonly label: string }[];
  /** A schedule read off the model: what typing in each column changes, by column. */
  readonly setEdits?: readonly (SetCellEdit | undefined)[];
  /** And which Device and cable run each row writes to, by row id. */
  readonly targets?: ReadonlyMap<string, { readonly deviceId: string; readonly deviceIds: readonly string[]; readonly runId?: string }>;
  /** Cells that take no typing though their column does: "rowId:column". */
  readonly locked?: ReadonlySet<string>;
  /** The Device a row finds on the plan, when the row's id is not one (an enclosure, a board). */
  readonly picks?: ReadonlyMap<string, string>;
  /** A custom table: each grid column's own key in the table ("c2"), by grid column. */
  readonly customKeys?: readonly string[];
  /** And the table itself, for a paste that adds rows or names the columns. */
  readonly customTable?: CustomTable;
  /** A door's Termination Enclosure takes only these: every panel's tag and wireless gateway's name (UI audit 17). */
  readonly panelTags?: readonly string[];
  /** The Termination Schedule's Position pick: each row's door takes only its own panel's board letters (2026-10-21). */
  readonly boardsByRow?: ReadonlyMap<string, readonly string[]>;
  /** Excel's Notes on this schedule's cells, by noteCellKey(row, column key) (cell-notes.ts). */
  readonly notes?: ReadonlyMap<string, string>;
};

/** A grid column's key for a note: a custom table's own column key, so a moved column keeps its notes. */
export function noteColumnKey(view: Pick<GridView, "columns" | "customKeys">, x: number): string {
  return view.customKeys?.[x] ?? view.columns[x]?.key ?? "";
}

function withNotes(view: GridView, document: PlotDocument): GridView {
  const mine = (document.cellNotes ?? []).filter((note) => note.kind === view.kind);
  return mine.length ? { ...view, notes: new Map(mine.map((note) => [noteCellKey(note.row, note.col), note.text])) } : view;
}

/** A table spec's column as the grid draws it. */
function gridColumnOf(column: ColumnSpec): GridColumn {
  return { key: column.key as GridColumnKey, title: column.header, readOnly: !column.edit, width: widthOf(column), ...(column.why ? { why: column.why } : {}) };
}

const PATCHING_GRID = PATCHING_COLUMNS.map(gridColumnOf);
const CAMERA_GRID = CAMERA_COLUMNS.map(gridColumnOf);
const DOOR_GRID = DOOR_COLUMNS.map(gridColumnOf);

export function gridColumns(kind: OpenScheduleKind, document?: PlotDocument): readonly GridColumn[] {
  if (isReadOnlyScheduleKind(kind)) return document ? setGridOf(document, kind).columns : [];
  return kind === "patching" ? PATCHING_GRID : kind === "camera" ? CAMERA_GRID : DOOR_GRID;
}

/**
 * A table read off the model, as a grid: a group column first when the rows
 * come in groups (Floor on the Cable Schedule), one row per printed row, each
 * keyed by its spec row ("id", "id#2" for a Device's second cable). A column
 * takes typing only when its spec says how; a row with no Device takes none.
 */
type SetGrid = Required<Pick<GridView, "setEdits" | "targets" | "locked" | "picks">> & { columns: GridColumn[]; ids: string[]; cells: string[][]; overridden?: ReadonlySet<string> };

function setGridOf(document: PlotDocument, kind: ReadOnlyScheduleKind): SetGrid {
  return gridOfTable(tableData(document, kind));
}

export function gridOfTable(table: TableData): SetGrid {
  const grouped = Boolean(table.groupHeader);
  const groupWhy = "Plot groups the rows as the printed Pages do.";
  const columns: GridColumn[] = [
    ...(grouped ? [{ key: "set-0" as const, title: table.groupHeader!, readOnly: true, width: 80, why: groupWhy }] : []),
    ...table.columns.map((column, index) => ({ ...gridColumnOf(column), key: `set-${index + 1}` as const, printKey: column.key })),
  ];
  const setEdits = [...(grouped ? [undefined] : []), ...table.columns.map((column) => (column.edit && column.edit.kind !== "device" ? column.edit : undefined))];
  const targets = new Map<string, { deviceId: string; deviceIds: readonly string[]; runId?: string }>();
  const picks = new Map<string, string>();
  const locked = new Set<string>();
  const overridden = new Set<string>();
  const ids: string[] = [];
  const cells: string[][] = [];
  for (const row of table.rows) {
    const first = row.refs[0] ?? "";
    ids.push(row.key);
    cells.push([...(grouped ? [row.group ?? ""] : []), ...row.cells]);
    if (first) picks.set(row.key, first);
    // Only a row keyed by its Device writes back; an enclosure or board row only finds its panel.
    if (first && (row.key === first || row.key.startsWith(`${first}#`))) targets.set(row.key, { deviceId: first, deviceIds: row.refs, ...(row.runId ? { runId: row.runId } : {}) });
    // A row that is not a Device (a Cable Type) writes its own item.
    else if (row.target) targets.set(row.key, { deviceId: row.target, deviceIds: [] });
    for (const key of row.locked ?? []) {
      const at = table.columns.findIndex((column) => column.key === key);
      if (at >= 0) locked.add(`${row.key}:${columns[at + (grouped ? 1 : 0)]!.key}`);
    }
    for (const key of row.overridden ?? []) {
      const at = table.columns.findIndex((column) => column.key === key);
      if (at >= 0) overridden.add(`${row.key}:${columns[at + (grouped ? 1 : 0)]!.key}`);
    }
  }
  if (table.total) {
    ids.push("#total");
    cells.push([...(grouped ? [""] : []), ...table.total]);
  }
  // A row with no Device (a total) takes no typing anywhere.
  for (const id of ids) if (!targets.has(id)) columns.forEach((column) => !column.readOnly && locked.add(`${id}:${column.key}`));
  return { columns, ids, cells, setEdits, targets, locked, picks, ...(overridden.size > 0 ? { overridden } : {}) };
}

/** Every Typical's code in the Typicals pane's order, then TBD; blank first. */
function typicalSourceOf(document: PlotDocument): string[] {
  return ["", ...[...document.typicals].sort(compareTypicals).map(typicalCode), "TBD"];
}

/** Each row's door's panel's board letters that take doors; a row whose door lands on no board has none. */
function boardsOf(document: PlotDocument, targets: SetGrid["targets"]): Map<string, readonly string[]> {
  const host = document as unknown as Parameters<typeof doorLanding>[0];
  const out = new Map<string, readonly string[]>();
  for (const [rowId, target] of targets) {
    try {
      const { build } = doorLanding(host, target.deviceId);
      out.set(rowId, build.boards.filter((board) => board.product.doors > 0).map((board) => board.position));
    } catch {
      // A door on its own controller or by radio takes no board.
    }
  }
  return out;
}

function lockBoardless(grid: SetGrid, boards: ReadonlyMap<string, readonly string[]>): Set<string> {
  const locked = new Set(grid.locked);
  const keys = grid.columns.filter((_, index) => grid.setEdits[index]?.kind === "panelPort").map((column) => column.key);
  for (const id of grid.targets.keys()) if (!boards.get(id)?.length) for (const key of keys) locked.add(`${id}:${key}`);
  return locked;
}

/** Every panel's tag and wireless gateway's name, in tag order: what a door's Panel field can name. */
function panelTagsOf(document: PlotDocument): string[] {
  const host = document as unknown as PanelHost;
  const tags = [...jobPanels(host).map((panel) => panel.tag), ...jobGateways(host).map((gateway) => gateway.lead.name)];
  return [...new Set(tags.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/**
 * A typed Termination Enclosure must name a panel: a name no panel has would print a new, empty panel on
 * H02 and G01 and take the door off its board (control sweep 3). Refused in plain words, nothing stored.
 */
function checkPanelName(view: GridView, value: string): void {
  const tags = view.panelTags;
  if (!tags || !value || tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) return;
  const some = tags.length === 0 ? "" : tags.length <= 3 ? ` Panels here: ${tags.join(", ")}.` : ` Panels here: ${tags.slice(0, 3).join(", ")} and ${tags.length - 3} more.`;
  throw new Error(`No panel has the tag ${value}. Type a panel's tag, or clear the cell to use the nearest panel.${some}`);
}

/** The Device a grid row stands for: the id before any "#". */
export function deviceOfGridRow(id: string | null | undefined): string | null {
  const device = (id ?? "").split("#")[0] ?? "";
  return device || null;
}

let views: { key: readonly unknown[]; rooms: number; byKind: Map<OpenScheduleKind, GridView> } | null = null;

/**
 * The grid's rows, straight from the Devices: a row is a Device. Kept for the
 * same job (job-key.ts): picking a row or opening the Schedule does not read
 * them again (readiness item 4). The view is never changed in place.
 */
export function gridViewOf(shown: PlotDocument, kind: OpenScheduleKind): GridView {
  const area = kind === "bom" ? areaBomView(shown) : null;
  if (area) return area;
  const key = jobKey(shown);
  // The plan's rooms arrive after a first open: a view made before them showed no room in a blank Location
  // (the Camera Schedule never showed one, and a Copy as text pasted back blanked nine).
  const rooms = derivedRoomsSerial();
  if (!views || views.rooms !== rooms || !sameJob(views.key, key)) views = { key, rooms, byKind: new Map() };
  let view = views.byKind.get(kind);
  if (!view) {
    view = withNotes(viewOf(shown, kind), shown);
    views.byKind.set(kind, view);
  }
  return view;
}

let areaView: { devices: PlotDocument["devices"]; inside: ReadonlySet<string>; view: GridView } | null = null;

/** The BOM counted for the area on the plan alone (area-bom.ts), read only; null with no area. */
function areaBomView(shown: PlotDocument): GridView | null {
  const inside = devicesInAreaFilter(shown);
  if (!inside) return null;
  if (areaView?.devices !== shown.devices || areaView.inside !== inside) {
    areaView = { devices: shown.devices, inside, view: { kind: "bom", ...gridOfTable(areaBomTable(withDerivedLocations(shown), inside)) } };
  }
  return areaView.view;
}

function viewOf(shown: PlotDocument, kind: OpenScheduleKind): GridView {
  // Blank Locations show the plan's room, read on the fly (derived-rooms.ts).
  const document = withDerivedLocations(shown);
  if (isCustomKind(kind)) return customGridOf(document, kind);
  if (isReadOnlyScheduleKind(kind)) {
    const grid = kind === "bom" ? withBlankItemRow(setGridOf(document, kind)) : setGridOf(document, kind);
    const panelTags = grid.setEdits.some((how) => how?.kind === "field" && how.field === "panel") ? panelTagsOf(document) : undefined;
    // A column of fixed answers opens a pick list, as Excel's validated cells do (2026-10-21): the Typical
    // codes for a Typical column, the board letters for a Position.
    const typicalSource = grid.setEdits.some((how) => how?.kind === "link" && how.field === "typical") ? typicalSourceOf(shown) : undefined;
    const boardsByRow = grid.setEdits.some((how) => how?.kind === "panelPort" && how.field === "board") ? boardsOf(document, grid.targets) : undefined;
    const cableSource = grid.setEdits.some((how) => how?.kind === "link" && how.field === "cable") ? shown.cableTypes.map((type) => type.code) : undefined;
    // A door no board takes (an intercom that is its own controller) has no Position or Port to pick.
    const locked = boardsByRow ? lockBoardless(grid, boardsByRow) : grid.locked;
    return { kind, ...grid, locked, ...(panelTags ? { panelTags } : {}), ...(typicalSource ? { typicalSource } : {}), ...(cableSource ? { cableSource } : {}), ...(boardsByRow ? { boardsByRow } : {}) };
  }
  const columns = gridColumns(kind);
  const typed = new Map(shown.devices.map((device) => [device.id, Boolean(device.fields?.location)]));
  const autoLocation = new Set(document.devices.filter((device) => device.fields?.location && !typed.get(device.id)).map((device) => device.id));
  const overridden = new Set<string>();
  for (const device of shown.devices) {
    for (const key of ["cable", "typical"] as const) if (device[key]?.override) overridden.add(`${device.id}:${key}`);
  }
  const typicalSource = typicalSourceOf(shown);
  const table = kind === "camera" ? cameraAsPrinted(document, tableData(document, kind)) : tableData(document, kind);
  // Patching on two or more closets leads with its Closet column, from the spec.
  const shownColumns = kind === "patching" ? table.columns.map(gridColumnOf) : kind === "camera" ? (table as CameraGrid).gridColumns : columns;
  return {
    kind,
    columns: shownColumns,
    ids: table.rows.map((row) => row.key),
    cells: table.rows.map((row) => [...row.cells]),
    autoLocation,
    overridden,
    typicalSource,
    cableSource: shown.cableTypes.map((type) => type.code),
    ...(shownColumns.some((column) => column.key === "closet") ? { closetSource: closetSourceOf(document) } : {}),
  };
}

type CameraGrid = TableData & { readonly gridColumns: readonly GridColumn[] };

function cameraAsPrinted(document: PlotDocument, data: TableData): CameraGrid {
  // N01's columns in N01's order, then the grid's own inputs; Excel export writes the same (camera-grid.ts).
  return cameraGridTable(document, data) as CameraGrid;
}

/** What a typed or picked Closet cell can say: Plot's own pick, then each closet's label. */
export const PLOTS_CLOSET_PICK = "Plot's pick";

function closetSourceOf(document: PlotDocument): { id: string; label: string }[] {
  const plan = closetPlanOf(document);
  return plan.closets.map((closet) => ({ id: closet.id, label: closetLabelIn(closet, plan.closets) }));
}

/**
 * A Closet cell typed or picked: the row's Device runs to that closet (setHomeCloset), the same
 * choice as the plan's "Send to closet" and a riser group dropped on a closet. "Plot's pick" (or a
 * cleared cell) gives the choice back to the floor rule. A name no closet has is refused.
 */
function closetActionFor(view: GridView, edit: GridEdit): GridEditAction | null {
  const typed = edit.value.trim();
  if (!typed || typed.toLowerCase() === PLOTS_CLOSET_PICK.toLowerCase()) return { type: "setHomeCloset", deviceIds: [edit.deviceId], closetId: null };
  const squash = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "");
  const want = squash(typed);
  if (want === "nocloset") return { type: "setHomeCloset", deviceIds: [edit.deviceId], closetId: NO_HOME_CLOSET };
  const hit = (view.closetSource ?? []).find((item) => squash(item.label) === want) ?? (view.closetSource ?? []).find((item) => squash(item.label).replace(/\(.*\)$/, "") === want.replace(/\(.*\)$/, ""));
  if (!hit) throw new Error(`No closet is named ${typed}. Pick one from the list.`);
  return { type: "setHomeCloset", deviceIds: [edit.deviceId], closetId: hit.id };
}

/**
 * The Bill of Materials' blank Other Items row, above the total: typing in it
 * adds a loose item, as Excel's next empty row does. It shows in the grid only.
 */
function withBlankItemRow(grid: SetGrid): SetGrid {
  const blank = `${BOM_ITEM_ROW}new`;
  const at = grid.ids[grid.ids.length - 1] === "#total" ? grid.ids.length - 1 : grid.ids.length;
  const grouped = grid.columns[0]?.key === "set-0";
  const row = grid.columns.map((_, index) => (grouped && index === 0 ? OTHER_ITEMS : ""));
  const targets = new Map(grid.targets);
  targets.set(blank, { deviceId: blank, deviceIds: [] });
  return { ...grid, ids: [...grid.ids.slice(0, at), blank, ...grid.ids.slice(at)], cells: [...grid.cells.slice(0, at), row, ...grid.cells.slice(at)], targets };
}

/**
 * A custom table in the grid (slice 17): every cell white, and one blank row
 * at the foot, so typing there adds a row, as Excel's next empty row does.
 */
function customGridOf(document: PlotDocument, kind: OpenScheduleKind): GridView {
  const data = tableData(document, kind);
  const grid = gridOfTable(data);
  const blank = customRowKey(data.rows.length);
  const found = customTableOf(document, customIdOf(kind));
  const targets = new Map(grid.targets);
  targets.set(blank, { deviceId: blank, deviceIds: [] });
  return {
    kind,
    ...grid,
    ids: [...grid.ids, blank],
    cells: [...grid.cells, grid.columns.map(() => "")],
    targets,
    customKeys: data.columns.map((column) => column.key),
    ...(found ? { customTable: found.table } : {}),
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
  | { readonly type: "setRunLabel"; readonly runId: string; readonly label: string }
  | { readonly type: "setRunLength"; readonly runId: string; readonly lengthFt: number | null }
  | { readonly type: "editCableType"; readonly cableTypeId: string; readonly patch: Partial<Record<"code" | "description" | "application" | "installation" | "maker" | "partNumber", string>> }
  | Extract<CustomTableAction, { type: "editCustomTable" }>
  | Extract<PanelHandAction, { type: "setPanelPort" }>
  | { readonly type: "setHomeCloset"; readonly deviceIds: readonly string[]; readonly closetId: string | null }
  | BomItemAction
  | LaborAction
  | CellNoteAction
  | { readonly type: "editCloset"; readonly closetId: string; readonly patch: { readonly alarmBusFt?: number } };

/** Old-style schedule columns that hold a bare number, by column key. */
const NUMBER_COLUMNS: Readonly<Record<string, FieldKind>> = { mountHeight: "height", recordKbps: "number", fps: "number", recordDays: "number", motion: "percent" };

/**
 * The kind of a column that holds only a number (a count, a height, a rate,
 * a tap in watts): its cell refuses a letter as it is typed, with the tip,
 * like any number field. Null for every other column: those stay Excel's
 * way, any typing taken and a bad value refused on Enter. A Port may read
 * "Reader 2", an IP may read "DHCP".
 */
export function cellKindOf(view: GridView, index: number): FieldKind | null {
  const column = view.columns[index];
  if (!column || column.readOnly) return null;
  const how = view.setEdits?.[index];
  if (how) {
    if (how.kind === "bomItem" && how.field === "qty") return "whole";
    if (how.kind === "field" && how.field === "mountHeight") return "height";
    if (how.kind === "field" && how.field === "tap") return "tap";
    return null;
  }
  return view.customKeys ? null : (NUMBER_COLUMNS[column.key] ?? null);
}

/** "Reader 2", "Door 2", "R2", "2": the port number; 0 when the words name none, so the panel says which it has. */
function portNumberOf(text: string): number {
  const m = /(\d+)\s*$/.exec(text.trim());
  return m ? Number(m[1]) : 0;
}

/**
 * A typed Position or Port on the Termination Schedule as the panel's hand
 * change (slice 11): the other half comes from the row as it reads now. A
 * blank cell puts the door back on Plot's port; the same port is no change.
 */
function panelPortAction(view: GridView, edit: GridEdit, field: "board" | "port", deviceId: string, edits: readonly GridEdit[]): GridEditAction | null {
  const row = view.cells[view.ids.indexOf(edit.deviceId)] ?? [];
  const columnOf = (want: "board" | "port"): number => view.setEdits?.findIndex((how) => how?.kind === "panelPort" && how.field === want) ?? -1;
  const cellOf = (want: "board" | "port"): string => (columnOf(want) >= 0 ? (row[columnOf(want)] ?? "").trim() : "");
  // A Position and a Port typed on one row in one go (a paste, an import) make one move.
  const typed = (want: "board" | "port"): string | undefined => edits.find((one) => one.deviceId === edit.deviceId && one.key === view.columns[columnOf(want)]?.key)?.value.trim();
  const value = edit.value.trim();
  if (!value) return view.overridden?.has(`${edit.deviceId}:${edit.key}`) ? { type: "setPanelPort", doorId: deviceId, board: null, port: null } : null;
  // The other half typed blank in the same go: the value typed here still moves the door.
  const board = field === "board" ? value.toUpperCase() : (typed("board") || cellOf("board")).toUpperCase();
  const port = portNumberOf(field === "port" ? value : typed("port") || cellOf("port"));
  if (board === cellOf("board").toUpperCase() && port === portNumberOf(cellOf("port")) && port > 0) return null;
  return { type: "setPanelPort", doorId: deviceId, board, port };
}

/**
 * A typed cell in a schedule read off the model, as the Plot action it
 * becomes: the row's Device takes the field, cable or Typical, or its cable
 * run takes the tag. A cell with no way back into the model is refused.
 */
function setActionsForEdit(view: GridView, edit: GridEdit, edits: readonly GridEdit[] = [edit]): GridEditAction[] {
  const at = view.columns.findIndex((column) => column.key === edit.key);
  const how = view.setEdits?.[at];
  const target = view.targets?.get(edit.deviceId);
  const action = setActionForEdit(view, edit, edits);
  if (!action || action.type !== "editScheduleField" || !target || how?.kind !== "field") return action ? [action] : [];
  // A door's name and panel belong to every Device on the door, so the door stays one door.
  if (how.field !== "door" && how.field !== "panel" && how.field !== "fireRelease") return [action];
  return target.deviceIds.map((deviceId) => ({ ...action, deviceId }));
}

function setActionForEdit(view: GridView, edit: GridEdit, edits: readonly GridEdit[] = [edit]): GridEditAction | null {
  const at = view.columns.findIndex((column) => column.key === edit.key);
  const how = view.setEdits?.[at];
  const target = view.targets?.get(edit.deviceId);
  if (!how || !target || view.locked?.has(`${edit.deviceId}:${edit.key}`)) return null;
  const value = edit.value.trim();
  switch (how.kind) {
    case "field":
      if (how.field === "panel") checkPanelName(view, value);
      return { type: "editScheduleField", deviceId: target.deviceId, field: how.field, value };
    case "link":
      // The printed detail reads "A1 (L01)": the Typical is the code before the Sheet.
      return { type: "setDeviceLinkText", deviceId: target.deviceId, field: how.field, text: how.field === "typical" ? value.replace(/\s*\([^)]*\)\s*$/, "") : value };
    case "patch":
      return { type: "editPatchingField", deviceId: target.deviceId, field: how.field, value };
    case "runLabel":
      return target.runId ? { type: "setRunLabel", runId: target.runId, label: value } : null;
    case "runLength": {
      const problem = cableLengthProblem(value);
      if (problem) throw new Error(problem);
      // An added alarm module's run across to the panel's closet keeps its length on its closet (KAL-612 fixes 151).
      if (target.deviceId.startsWith(ALARM_BUS_ROW)) {
        if (cableLengthTbd(value)) throw new Error("Type the bus run's length in feet, like 250, or clear it to let Plot measure.");
        const feet = typedCableFeet(value);
        return { type: "editCloset", closetId: target.deviceId.slice(ALARM_BUS_ROW.length), patch: feet === null ? { alarmBusFt: undefined } : { alarmBusFt: feet } };
      }
      // The row's own cable takes it; a row with no run of its own writes the Device's one Cable length.
      return target.runId && !cableLengthTbd(value) ? { type: "setRunLength", runId: target.runId, lengthFt: typedCableFeet(value) } : { type: "editScheduleField", deviceId: target.deviceId, field: "cableLength", value };
    }
    case "cableType":
      return { type: "editCableType", cableTypeId: target.deviceId, patch: { [how.field]: value } };
    case "panelPort":
      return panelPortAction(view, edit, how.field, target.deviceId, edits);
    case "bomItem":
      // Only an Other Items row writes; a counted row's cells are Plot's.
      return target.deviceId.startsWith(BOM_ITEM_ROW) ? { type: "setBomItems", edits: [{ id: target.deviceId.slice(BOM_ITEM_ROW.length), field: how.field, value }] } : null;
    case "labor":
      return target.deviceId.startsWith(LABOR_ROW) ? laborCellAction(target.deviceId.slice(LABOR_ROW.length), how.field, value) : null;
    case "custom": {
      const row = customRowIndex(edit.deviceId);
      const col = view.customKeys?.[at];
      return row === null || !col ? null : { type: "editCustomTable", table: customIdOf(view.kind), cells: [{ row, col, value: edit.value.trim() }], what: `Edit a cell in ${view.customTable?.title ?? "your table"}` };
    }
  }
  return null;
}

/**
 * A typed Labor cell as the job's own value (Plot Nightly): Hours Each or Dollars Each sets the rate, Rate sets its
 * crew's dollars an hour. A blank cell puts the company table's value back.
 */
function laborCellAction(rateId: string, field: "each" | "rate", value: string): LaborAction | null {
  const rate = LABOR_RATES.find((item) => item.id === rateId);
  if (!rate) return null;
  const amount = value === "" ? null : Number(value.replace(/[$,\s]/g, ""));
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw new Error("Type a number of 0 or more, or clear the cell to use the company rate.");
  if (field === "rate") return rate.crew ? { type: "setLabor", crews: { [rate.crew]: amount } } : null;
  const kind = rate.hours !== undefined ? "hours" : "dollars";
  return { type: "setLabor", rates: { [rate.id]: amount === null ? null : { [kind]: amount } } };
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
  if (action.type === "editCableType") return Object.values(action.patch)[0] ?? "";
  if (action.type === "editCustomTable") return action.cells?.[0]?.value ?? "";
  if (action.type === "setBomItems") return action.edits[0]?.value ?? "";
  if (action.type === "deleteBomItems" || action.type === "setCellNote") return "\u0000";
  // A port move is already no change when it would be: always sent.
  if (action.type === "setPanelPort") return "\u0000";
  if (action.type === "setRunLength") return action.lengthFt === null ? "" : `${action.lengthFt} ft`;
  if (action.type === "editCloset") return action.patch.alarmBusFt === undefined ? "" : `${action.patch.alarmBusFt} ft`;
  if (action.type === "setHomeCloset" || action.type === "setLabor") return "\u0000";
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
    const list = isReadOnlyScheduleKind(view.kind)
      ? setActionsForEdit(view, edit, edits)
      : edit.key === "closet" && view.closetSource
        ? (current?.trim() === edit.value.trim() ? [] : [closetActionFor(view, edit)].filter((item): item is GridEditAction => item !== null))
        : [actionForEdit(view.kind, edit)].filter((item): item is GridEditAction => item !== null);
    const action = list[0] ?? null;
    const shown = action?.type === "setDeviceLinkText" && action.field === "typical" ? current?.replace(/\s*\([^)]*\)\s*$/, "") : current;
    if (action && shown !== actionValue(action) && shown?.trim() !== actionValue(action)) {
      actions.push(...list);
    }
  }
  return mergeBomItems(mergeCustomCells(onePortMove(actions)));
}

/** Loose items' typed cells as one action: one undo step, and cells typed into the blank row land on one new item. */
function mergeBomItems(actions: readonly GridEditAction[]): GridEditAction[] {
  const items = actions.filter((action): action is Extract<GridEditAction, { type: "setBomItems" }> => action.type === "setBomItems");
  if (items.length < 2) return [...actions];
  const first = items[0]!;
  const merged = { ...first, edits: items.flatMap((action) => action.edits) };
  return actions.filter((action) => action.type !== "setBomItems" || action === first).map((action) => (action === first ? merged : action));
}

/** A row's Position and Port typed together give the same move twice: keep it once. */
function onePortMove(actions: readonly GridEditAction[]): GridEditAction[] {
  const seen = new Set<string>();
  return actions.filter((action) => {
    if (action.type !== "setPanelPort") return true;
    const key = `${action.doorId}|${action.board}|${action.port}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A custom table's typed cells as one action, so a fill of 40 cells is one quick step. */
export function mergeCustomCells(actions: readonly GridEditAction[]): GridEditAction[] {
  const custom = actions.filter((action): action is Extract<GridEditAction, { type: "editCustomTable" }> => action.type === "editCustomTable");
  if (custom.length < 2) return [...actions];
  const first = custom[0]!;
  const cells = custom.flatMap((action) => action.cells ?? []);
  const merged = { ...first, cells, ...(first.what ? { what: first.what.replace(/^Edit a cell/, `Edit ${cells.length} cells`) } : {}) };
  return [...actions.filter((action) => action.type !== "editCustomTable" || action === first).map((action) => (action === first ? merged : action))];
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
  /** Pasted cells that fell on Plot's own (gray) cells and stayed as they were. */
  readonly kept?: number;
  /** A table read off the model: a block with its key header, for Import by key. */
  readonly tableRows?: readonly (readonly string[])[];
  /** A custom table: the paste as one step of its own, and what to say after it. */
  readonly actions?: readonly GridEditAction[];
  readonly said?: string;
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

/** A header row names the Tag column: "Tag", or the printed Camera Schedule's "Block Name" the export writes. */
function hasHeaderRow(block: readonly (readonly string[])[]): boolean {
  return (block[0] ?? []).some((cell) => TAG_HEADINGS.some((name) => sameHeading(cell, name)));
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
  if (isCustomKind(view.kind)) {
    const pasted = view.customTable ? planCustomPaste(view.customTable, input.text, input.anchor) : { action: null, said: "That table is gone." };
    return { header: false, renames: [], edits: [], scheduleRows: [], patchingRows: [], skipped: 0, actions: pasted.action ? [pasted.action] : [], said: pasted.said };
  }
  const block = splitClipboardBlock(input.text);
  // A schedule read off the model takes a pasted block cell for cell over its
  // own rows, in the columns that take typing; it never makes a row.
  if (isReadOnlyScheduleKind(view.kind)) {
    // A block with the table's key in its header is a table from Excel: it goes through Import, by key.
    const key = tableSpec(view.kind).matchBy;
    if ((block[0] ?? []).some((cell) => sameHeading(cell, key))) {
      return { header: true, renames: [], edits: [], scheduleRows: [], patchingRows: [], skipped: 0, tableRows: block };
    }
    const edits: GridEdit[] = [];
    let skipped = 0;
    let kept = 0;
    block.forEach((pasted, offset) => {
      const rowId = view.ids[input.anchor.row + offset];
      if (!rowId || !view.targets?.has(rowId)) {
        skipped += 1;
        return;
      }
      pasted.forEach((value, index) => {
        const column = view.columns[input.anchor.col + index];
        if (!column) return;
        // Plot's own cells take no paste: they stay, and the status line counts them.
        if (column.readOnly || view.locked?.has(`${rowId}:${column.key}`)) kept += 1;
        else edits.push({ deviceId: rowId, key: column.key, value });
      });
    });
    return { header: false, renames: [], edits, scheduleRows: [], patchingRows: [], skipped, kept };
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
  let kept = 0;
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
      } else if (column && deviceId) {
        kept += 1;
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
    kept,
  };
}

type Edges = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/** How far the card scrolls so a cell sits whole in the part of it that shows; 0 when it already does. */
export function scrollToSee(cell: Edges, seen: Edges): { x: number; y: number } {
  const by = (from: number, to: number, low: number, high: number): number =>
    from < low || to - from > high - low ? from - low : to > high ? to - high : 0;
  return { x: by(cell.left, cell.right, seen.left, seen.right), y: by(cell.top, cell.bottom, seen.top, seen.bottom) };
}
