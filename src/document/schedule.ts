import { keptProblem, keptValue } from "./door-kept.ts";
import { isNightly } from "./nightly.ts";
import { linkProblem, linkValue } from "./door-wireless-link.ts";
import { mountHeightProblem } from "./systems/clock-heights.ts";
import { sameHeading } from "./tables/old-headings.ts";
import { tapProblem } from "./systems/tap-text.ts";
import { FLOOR_IN_TAG, parseFloor } from "./floor-label.ts";
import type { Sheet } from "./sheet.ts";
import { drawingNumber } from "./sheet.ts";
import { layerIdForCategory } from "./layers.ts";
import {
  DEVICE_FIELD_KEYS,
  deviceField,
  emptyDevicePatch,
  isDeviceFieldKey,
  parseDeviceFields,
  withDeviceField,
  reachProblem,
  cableLengthProblem,
  extenderProblem,
  wireGuardProblem,
  wireGuardValue,
  slcRunProblem,
  slcRunValue,
  lockPowerProblem,
  leavesProblem,
  leavesValue,
  spotProblem,
  spotValue,
  lockPowerValue,
  extenderValue,
  typedCableFeet,
  cableLengthTbd,
  reachValue,
  type DeviceFieldKey,
  type DeviceFields,
  findBlock,
  findCategory,
  nextSequence,
  requireBlock,
  requireSeries,
  type Block,
  type Device,
  type Series,
  type Stencil,
} from "./device.ts";
import { tagBuildingOf, tagTakenBy } from "./tag-buildings.ts";
import { readXlsxSheet, writeXlsxSheet } from "./xlsx.ts";
import { cameraExcelRows, cameraPrintedWords, serializeCameraScheduleTsv, serializeCameraScheduleXlsx } from "./tables/camera-grid.ts";
import type { PlotDocument } from "./model.ts";
import { parseDelimited, toTsv } from "./delimited.ts";
import { cameraMounting } from "./set-schedules/camera.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { cableRunsOf } from "./set-schedules/cable.ts";
import { deviceChains } from "./set-schedules/device-chain.ts";
import { doorHardware, doorOfHardware, doorRoleOf, isDoorScheduleRow, type DoorHardware } from "./door-schedule.ts";
import { decideField, firstRowPerTag, matchTagCase, sharedTagSkip, sharedTags, type BlockChoices, type ImportReport, type SkippedRow } from "./excel-import.ts";
import { emptyPatchingCopies, parsePatchingCopies, type PatchingCopyRow } from "./patching.ts";
import { autoLocationOf, excelLocation, withAutoLocations, type AutoRooms } from "./auto-location.ts";
import { cableLengthText, deviceRuns, roundingOf, type DeviceRun } from "./pathways.ts";
import type { CableRun as CableRunRecord } from "./links/types.ts";

export type ScheduleHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly scheduleCopies: ScheduleCopies;
  /** The Sheets, so the Door Schedule can see Openings and each plan's scale. */
  readonly sections?: readonly { readonly sheets: readonly Sheet[] }[];
  /** Model-linking's cable runs: a length he set on one wins over the drawn route's (links/types.ts). */
  readonly cableRuns?: readonly CableRunRecord[];
};

/**
 * Integration: the drawn Pathways (pathways.ts, shared routes on a Sheet)
 * measure a Device's cable; model-linking's run record can also carry a
 * length. A length on the Device's own run wins; else the drawn route's.
 */
function withRecordedLength(document: ScheduleHost, device: Device, run: DeviceRun | undefined): DeviceRun | undefined {
  const own = document.cableRuns?.find((item) => item.a.kind === "device" && item.a.deviceId === device.id && item.lengthFt !== undefined);
  if (!own) return run;
  return { pathwayId: run?.pathwayId ?? "", sheetId: run?.sheetId ?? "", label: run?.label ?? "", lengthFt: own.lengthFt! };
}

export const SCHEDULE_KINDS = ["camera", "door"] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

/**
 * Every table the Schedules panel opens (tables/index.ts has each one's
 * spec). Camera, Door and Patching are edited in the grid and round-trip
 * through Excel; the set schedules (set-schedules/) and the Enclosure and
 * Board schedules (G01, H01) are read off the model and only export.
 */
export const OPEN_SCHEDULE_KINDS = ["camera", "door", "patching", "access", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "storage", "demo", "wifi", "rf", "enclosure", "board", "termination", "cableTypes"] as const;
/** A table he makes himself (tables/custom.ts): "custom:t1". */
export type CustomTableKind = `custom:${string}`;
/** Plot Nightly's labor table (labor/table.ts): opens only with Nightly on, never prints. */
export type NightlyScheduleKind = "labor";
export type OpenScheduleKind = (typeof OPEN_SCHEDULE_KINDS)[number] | CustomTableKind | NightlyScheduleKind;

/** True for a custom table's kind, "custom:t1" (BUILD-PLAN slice 17). */
export function isCustomTableKind(value: unknown): value is CustomTableKind {
  return typeof value === "string" && value.startsWith("custom:") && value.length > 7;
}

export const SCHEDULE_FIELDS = ["type", "description", ...DEVICE_FIELD_KEYS] as const;
export type ScheduleField = (typeof SCHEDULE_FIELDS)[number];

export const SCHEDULE_HEADERS = ["Tag", "Type", "Page", "Description"] as const;

/**
 * The columns each Schedule writes and reads, in Excel's order. A Camera row
 * carries its room, model and mounting height; a Door row names the door it
 * serves and its hardware, so the rows group by door (workflow audit 13).
 */
/** Read off the plan's Pathways, never typed: Excel export writes them and import skips them. */
export type ComputedScheduleKey = "cableLength" | "pathway";

export const SCHEDULE_COLUMNS: { readonly [Kind in ScheduleKind]: readonly { key: "tag" | "sheet" | ScheduleField | ComputedScheduleKey; header: string }[] } = {
  camera: [
    { key: "tag", header: "Tag" },
    { key: "type", header: "Type" },
    { key: "sheet", header: "Page" },
    { key: "location", header: "Location" },
    { key: "model", header: "Model" },
    { key: "mountHeight", header: "Mount height" },
    { key: "description", header: "Description" },
    { key: "cableLength", header: "Cable length" },
    { key: "pathway", header: "Pathway" },
  ],
  door: [
    { key: "tag", header: "Tag" },
    { key: "type", header: "Type" },
    { key: "sheet", header: "Page" },
    { key: "door", header: "Door" },
    { key: "hardware", header: "Hardware" },
    { key: "panel", header: "Panel" },
    // The lock this door takes when it differs from its Typical's (Haledon, hub job 98 gap 2); blank follows the Typical.
    { key: "lockModel", header: "Lock Model" },
    { key: "location", header: "Location" },
    { key: "description", header: "Description" },
    { key: "cableLength", header: "Cable length" },
    { key: "pathway", header: "Pathway" },
  ],
};

export function scheduleHeaders(kind: ScheduleKind): string[] {
  return SCHEDULE_COLUMNS[kind].map((column) => column.header);
}

const CATEGORY_ID: { readonly [Kind in ScheduleKind]: string } = {
  camera: "cameras",
  door: "doors",
};

export type ScheduleCopyRow = {
  readonly tag: string;
  /** The Device's Building, kept for a tag two Buildings share. */
  readonly building?: string;
  readonly type: string;
  readonly description: string;
  /** The room the export wrote for a blank Location (auto-location.ts). */
  readonly autoLocation?: string;
} & DeviceFields;

export type ScheduleCopies = {
  readonly camera: readonly ScheduleCopyRow[];
  readonly door: readonly ScheduleCopyRow[];
  readonly patching: readonly PatchingCopyRow[];
  /**
   * The tables read off the model (Cable, Access and the rest), as the last
   * export or import wrote them: table id, then the row's key (its Cable Tag,
   * Device Name or Point Name), then each white column's header and value.
   * The base for Survey's three-way rule (tables/excel.ts).
   */
  readonly tables?: TableCopies;
};

export type TableCopies = Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>>;

/** A field left out means that column is not in the file: it changes nothing. */
export type ScheduleExcelRow = {
  /** Columns the file lacks; they change nothing. */
  readonly missing?: readonly ScheduleField[];
  /** The file's Building cell: which Building's Device a tag the Buildings share means. */
  readonly building?: string;
  readonly tag: string;
  readonly type: string;
  readonly sheet: string;
  readonly description: string;
} & DeviceFields;

export type ScheduleClash = {
  readonly tag: string;
  readonly field: ScheduleField;
  readonly mine: string;
  readonly excel: string;
};

export type ScheduleClashChoice = "keep-mine" | "take-excel";

export type ScheduleClashResolution = {
  readonly tag: string;
  readonly field: ScheduleField;
  readonly choice: ScheduleClashChoice;
};

export type ScheduleRowView = {
  readonly deviceId: string;
  readonly tag: string;
  readonly type: string;
  readonly sheet: string;
  readonly description: string;
  readonly unplaced: boolean;
  /** A door row's reader, contact and REX Tags; blank on every other row. */
  readonly reader: string;
  readonly contact: string;
  readonly rex: string;
  /** Feet of cable along its Pathway with slack (142 ft), blank when none or no scale. */
  readonly cableLength: string;
  /** The Pathways that serve it, in words: Conduit 3/4". */
  readonly pathway: string;
} & { readonly [Key in DeviceFieldKey]: string };

export class ScheduleClashError extends Error {
  readonly name = "ScheduleClashError";
  readonly clashes: readonly ScheduleClash[];

  constructor(clashes: readonly ScheduleClash[]) {
    super("Plot and Excel both changed this cell. Pick which one to keep.");
    this.clashes = clashes;
  }
}

export function emptyScheduleCopies(): ScheduleCopies {
  return { camera: [], door: [], patching: emptyPatchingCopies() };
}

export function isScheduleKind(value: unknown): value is ScheduleKind {
  return value === "camera" || value === "door";
}

export function isOpenScheduleKind(value: unknown): value is OpenScheduleKind {
  if (value === "labor") return isNightly();
  return isCustomTableKind(value) || (typeof value === "string" && (OPEN_SCHEDULE_KINDS as readonly string[]).includes(value));
}

/** The tables Plot builds from the model alone: only white cells take typing, no Excel import. */
export const READ_ONLY_SCHEDULE_KINDS = ["access", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "storage", "demo", "wifi", "rf", "enclosure", "board", "termination", "cableTypes"] as const;
/** A custom table rides the same path as a table read off the model: its cells are all white. */
export type ReadOnlyScheduleKind = (typeof READ_ONLY_SCHEDULE_KINDS)[number] | CustomTableKind | NightlyScheduleKind;

export function isReadOnlyScheduleKind(value: unknown): value is ReadOnlyScheduleKind {
  return value === "labor" || isCustomTableKind(value) || (typeof value === "string" && (READ_ONLY_SCHEDULE_KINDS as readonly string[]).includes(value));
}

export function scheduleTitle(kind: ScheduleKind): string {
  return kind === "camera" ? "Camera Schedule" : "Door Schedule";
}

export function scheduleCategoryId(kind: ScheduleKind): string {
  return CATEGORY_ID[kind];
}

function blockOf(stencil: Stencil, device: Device): Block | undefined {
  return findBlock(stencil, device.blockId);
}

export function deviceMatchesSchedule(stencil: Stencil, device: Device, kind: ScheduleKind): boolean {
  const block = blockOf(stencil, device);
  if (block?.categoryId === CATEGORY_ID[kind]) return true;
  // A lock on the plan is a door wherever its Block is filed: Avon's 26 wireless locks sat in a
  // "Wireless Locks" Category of their own, on the plans and in no schedule (look pass six, Nov 10).
  return kind === "door" && block?.figure === "lock";
}

export function devicesOnSchedule(document: ScheduleHost, kind: ScheduleKind): Device[] {
  return document.devices
    .filter((device) => deviceMatchesSchedule(document.stencil, device, kind))
    .slice()
    .sort((left, right) => {
      if (left.buildingFloor !== right.buildingFloor) {
        return left.buildingFloor - right.buildingFloor;
      }
      if (left.seriesId !== right.seriesId) {
        return left.seriesId.localeCompare(right.seriesId);
      }
      return left.sequence - right.sequence;
    });
}

export function sheetLabelOfDevice(device: Device): string {
  return device.placement.kind === "unplaced" ? "Unplaced" : drawingNumber(device.placement.sheetId);
}

export function typeLabelOfDevice(stencil: Stencil, device: Device): string {
  return blockOf(stencil, device)?.name ?? "";
}

function rowOf(document: ScheduleHost, device: Device, hardware?: DoorHardware, run?: DeviceRun): ScheduleRowView {
  return {
    deviceId: device.id,
    tag: device.name,
    type: typeLabelOfDevice(document.stencil, device),
    sheet: sheetLabelOfDevice(device),
    description: device.description,
    unplaced: device.placement.kind === "unplaced",
    location: deviceField(device, "location"),
    model: deviceField(device, "model"),
    mountHeight: deviceField(device, "mountHeight"),
    door: deviceField(device, "door") || hardware?.name || "",
    hardware: deviceField(device, "hardware"),
    panel: deviceField(device, "panel"),
    fireRelease: deviceField(device, "fireRelease"),
    surface: deviceField(device, "surface"),
    ceilingType: deviceField(device, "ceilingType"),
    wallType: deviceField(device, "wallType"),
    exitSupply: deviceField(device, "exitSupply"),
    zone: deviceField(device, "zone"),
    tap: deviceField(device, "tap"),
    oldTag: deviceField(device, "oldTag"),
    lockModel: deviceField(device, "lockModel"),
    recordKbps: deviceField(device, "recordKbps"),
    fps: deviceField(device, "fps"),
    motion: deviceField(device, "motion"),
    recordDays: deviceField(device, "recordDays"),
    reach: deviceField(device, "reach"),
    alarmDelay: deviceField(device, "alarmDelay"),
    extender: deviceField(device, "extender"),
    lockPower: deviceField(device, "lockPower"),
    link: deviceField(device, "link"),
    leaves: deviceField(device, "leaves"),
    channel24: deviceField(device, "channel24"),
    channel5: deviceField(device, "channel5"),
    channel6: deviceField(device, "channel6"),
    txPower: deviceField(device, "txPower"),
    antenna: deviceField(device, "antenna"),
    uplink: deviceField(device, "uplink"),
    oldModel: deviceField(device, "oldModel"),
    spot: deviceField(device, "spot"),
    kept: deviceField(device, "kept"),
    alarmArea: deviceField(device, "alarmArea"),
    wireGuard: deviceField(device, "wireGuard"),
    slcRun: deviceField(device, "slcRun"),
    reader: hardware?.reader.join(", ") ?? "",
    contact: hardware?.contact.join(", ") ?? "",
    rex: hardware?.rex.join(", ") ?? "",
    cableLength: cableLengthText(withRecordedLength(document, device, run)),
    pathway: run?.label ?? "",
  };
}

/**
 * The rows a Schedule shows and exports. A Camera Schedule is every camera.
 * A Door Schedule is one row per door, naming its reader, contact and REX,
 * plus any reader or contact that belongs to no door (door-schedule.ts).
 */
export function scheduleRowsOf(document: ScheduleHost, kind: ScheduleKind): ScheduleRowView[] {
  const devices = devicesOnSchedule(document, kind);
  const sheets = document.sections?.flatMap((section) => section.sheets) ?? [];
  const runs = deviceRuns(sheets, devices, roundingOf(document));
  if (kind !== "door") {
    return devices.map((device) => rowOf(document, device, undefined, runs.get(device.id)));
  }
  const attached = doorOfHardware(document.stencil, document.devices, sheets);
  const hardware = doorHardware(document.stencil, document.devices, sheets);
  // Doors first on each floor, then the loose hardware; the Series order holds within each.
  const loose = (device: Device): number => (doorRoleOf(document.stencil, device) === "door" ? 0 : 1);
  return devices
    .filter((device) => isDoorScheduleRow(document.stencil, device, attached))
    .sort((a, b) => a.buildingFloor - b.buildingFloor || loose(a) - loose(b))
    .map((device) => withChainedLeg(document, device, rowOf(document, device, hardware.get(device.id), runs.get(device.id))));
}

/**
 * A wireless lock gateway chained from the one before it (device-chain.ts) shows the Cable Schedule's leg, its length and
 * "chained from GW-1-02", not its own home run to the closet (blind test 3 job 02 round 2: GW-1-01 read 287 ft and "Home
 * run to WC1" while the Cable Schedule ran it 240 ft from GW-1-02). A length he typed on the Device stays his.
 */
function withChainedLeg(document: ScheduleHost, device: Device, row: ScheduleRowView): ScheduleRowView {
  const host = document as unknown as SetScheduleHost;
  if (!host.typicals || !host.cableTypes || !host.sections) return row;
  if (document.cableRuns?.some((item) => item.a.kind === "device" && item.a.deviceId === device.id && item.lengthFt !== undefined)) return row;
  try {
    const link = deviceChains(host).links.get(device.id);
    if (link?.kind !== "gateway") return row;
    const leg = cableRunsOf(host).find((run) => run.deviceId === device.id && run.code.toUpperCase() === link.code.toUpperCase() && run.feed);
    if (!leg) return row;
    return { ...row, cableLength: leg.feet !== null ? `${leg.feet} ft` : "", pathway: leg.pathway };
  } catch {
    return row;
  }
}

/** By Device, the cells an import left in the file because Plot's value stayed. */
type HeldCells = ReadonlyMap<string, Partial<ScheduleCopyRow>>;

/** Every Device in the Schedule's Category, for the three-way Excel rule: hardware on a door included. */
export function snapshotSchedule(document: ScheduleHost, kind: ScheduleKind, rooms?: AutoRooms, held?: HeldCells): ScheduleCopyRow[] {
  const shared = sharedTags(document.devices);
  return devicesOnSchedule(document, kind).map((device) => {
    const row = rowOf(document, device);
    const building = shared.has(device.name) ? tagBuildingOf(device, document.sections) : "";
    const copy: Record<string, string> = { tag: row.tag, ...(building ? { building } : {}), type: row.type, description: row.description, ...autoLocationOf(device, rooms) };
    for (const key of DEVICE_FIELD_KEYS) {
      if (row[key]) {
        copy[key] = row[key];
      }
    }
    // Where Plot kept its own value, the copy is the file's cell: the same file read again still loses to Plot.
    return { ...copy, ...held?.get(device.id) } as ScheduleCopyRow;
  });
}

/** A cell's value on a Device, for the three-way rule. */
function scheduleValueOf(stencil: Stencil, device: Device, field: ScheduleField): string {
  if (field === "type") {
    return typeLabelOfDevice(stencil, device);
  }
  if (field === "description") {
    return device.description;
  }
  return deviceField(device, field);
}

export function markScheduleCopiedOn(document: ScheduleHost, kind: ScheduleKind, rooms?: AutoRooms): ScheduleCopies {
  return {
    ...document.scheduleCopies,
    [kind]: snapshotSchedule(document, kind, rooms),
  };
}

function normalizeTag(value: string): string {
  return value.trim();
}

function blocksInSchedule(stencil: Stencil, kind: ScheduleKind): Block[] {
  return stencil.blocks.filter((block) => block.categoryId === CATEGORY_ID[kind]);
}

function findBlockByName(stencil: Stencil, kind: ScheduleKind, name: string): Block | undefined {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const matches = blocksInSchedule(stencil, kind).filter(
    (block) => block.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return matches[0];
}

function inferBlockFromTag(stencil: Stencil, kind: ScheduleKind, tag: string): Block | undefined {
  const trimmed = normalizeTag(tag);
  const candidates = blocksInSchedule(stencil, kind)
    .slice()
    .sort((left, right) => right.name.length - left.name.length);
  for (const block of candidates) {
    if (trimmed === block.name || trimmed.startsWith(`${block.name}-`)) {
      return block;
    }
  }
  const seriesList = stencil.series
    .filter((series) => blocksInSchedule(stencil, kind).some((block) => block.seriesId === series.id))
    .slice()
    .sort((left, right) => right.name.length - left.name.length);
  for (const series of seriesList) {
    if (trimmed === series.name || trimmed.startsWith(`${series.name}-`)) {
      return blocksInSchedule(stencil, kind).find((block) => block.seriesId === series.id);
    }
  }
  return undefined;
}

function resolveBlockForRow(
  stencil: Stencil,
  kind: ScheduleKind,
  row: ScheduleExcelRow,
  existing: Device | undefined,
): Block {
  if (row.type.trim().length > 0) {
    const named = findBlockByName(stencil, kind, row.type);
    if (named) {
      return named;
    }
    const other = stencil.blocks.find((block) => block.name.toLowerCase() === row.type.trim().toLowerCase());
    if (other) {
      const category = other.categoryId ? findCategory(stencil, other.categoryId) : undefined;
      throw new Error(
        `${row.tag} is a ${category?.name.replace(/s$/, "") ?? other.name} Block, not a ${kind === "camera" ? "camera" : "door"}`,
      );
    }
    throw new Error(`${row.tag} has a Type Plot doesn't know: ${row.type.trim()}`);
  }
  if (existing) {
    const current = requireBlock(stencil, existing.blockId);
    if (current.categoryId === CATEGORY_ID[kind]) {
      return current;
    }
  }
  const inferred = inferBlockFromTag(stencil, kind, row.tag);
  if (inferred) {
    return inferred;
  }
  throw new Error(`${row.tag} needs a Type`);
}

function parseFloorSequence(tag: string, series: Series): { floor: number; sequence: number } | null {
  const prefix = series.pieces
    .filter((piece): piece is Extract<Series["pieces"][number], { kind: "text" }> => piece.kind === "text")
    .map((piece) => piece.value)
    .join("");
  if (prefix.length === 0) {
    return null;
  }
  const match = new RegExp(`^${escapeRegExp(prefix)}-(${FLOOR_IN_TAG})-(\\d+)$`).exec(tag);
  if (!match) {
    return null;
  }
  const floor = parseFloor(match[1]);
  const sequence = Number(match[2]);
  if (floor === null || !Number.isInteger(sequence) || sequence < 1) {
    return null;
  }
  return { floor, sequence };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function baselineOf(copies: readonly ScheduleCopyRow[], tag: string, building = ""): ScheduleCopyRow {
  const same = (row: ScheduleCopyRow): boolean => (row.building ?? "").trim().toUpperCase() === building.trim().toUpperCase();
  return copies.find((row) => row.tag === tag && same(row)) ?? (building ? undefined : copies.find((row) => row.tag === tag)) ?? { tag, type: "", description: "" };
}

function baseValueOf(base: ScheduleCopyRow, field: ScheduleField): string {
  if (field === "type") return base.type;
  if (field === "description") return base.description;
  return base[field] ?? "";
}

/** The file's value for a field, or null when the file has no such column. */
function excelValueOf(row: ScheduleExcelRow, field: ScheduleField): string | null {
  if (row.missing?.includes(field)) return null;
  if (field === "type") return row.type;
  if (field === "description") return row.description;
  const value = row[field];
  return value === undefined ? null : value;
}

function resolutionFor(
  resolutions: readonly ScheduleClashResolution[],
  tag: string,
  field: ScheduleField,
): ScheduleClashChoice | undefined {
  return resolutions.find((item) => item.tag === tag && item.field === field)?.choice;
}

/** A new Excel row becomes an Unplaced Device: Excel never places on the plan. */
export function createUnplacedFromExcel(input: {
  stencil: Stencil;
  devices: readonly Device[];
  block: Block;
  row: { readonly tag: string; readonly description: string };
}): Device {
  const series = requireSeries(input.stencil, input.block.seriesId);
  const parsed = parseFloorSequence(input.row.tag, series);
  const buildingFloor = parsed?.floor ?? 1;
  const sequence = parsed?.sequence ?? nextSequence(input.devices, series.id, buildingFloor, series);
  return {
    id: crypto.randomUUID(),
    blockId: input.block.id,
    seriesId: series.id,
    name: input.row.tag,
    sequence,
    buildingFloor,
    layerId: layerIdForCategory(input.block.categoryId),
    placement: { kind: "unplaced" },
    description: input.row.description,
    patch: emptyDevicePatch(),
    cable: null,
    typical: null,
  };
}

function withScheduleType(device: Device, block: Block): Device {
  return {
    ...device,
    blockId: block.id,
    seriesId: block.seriesId,
    layerId: layerIdForCategory(block.categoryId),
  };
}

export function parseScheduleRows(rows: readonly ScheduleExcelRow[]): ScheduleExcelRow[] {
  const parsed: ScheduleExcelRow[] = [];
  for (const row of rows) {
    const tag = normalizeTag(row.tag);
    if (tag.length === 0) {
      continue;
    }
    const extra: Record<string, string> = {};
    for (const key of DEVICE_FIELD_KEYS) {
      const value = row[key];
      if (value !== undefined) {
        extra[key] = value.trim();
      }
    }
    const missing = row.missing && row.missing.length > 0 ? { missing: row.missing } : {};
    const building = row.building?.trim() ? { building: row.building.trim() } : {};
    parsed.push({ ...missing, ...extra, ...building, tag, type: row.type.trim(), sheet: row.sheet.trim(), description: row.description });
  }
  return parsed;
}

function withScheduleValue(device: Device, stencil: Stencil, kind: ScheduleKind, field: ScheduleField, value: string): Device {
  if (field === "type") {
    const block = findBlockByName(stencil, kind, value);
    return block ? withScheduleType(device, block) : device;
  }
  if (field === "description") {
    return { ...device, description: value };
  }
  return withDeviceField(device, field, value);
}

/**
 * Apply an Excel Camera or Door Schedule by Tag. Every matching row is
 * applied by the three-way rule; a new tag becomes an Unplaced Device when
 * its Type or tag prefix names a Block (or the review step picked one); a row
 * Plot cannot place is listed in `report.skipped`, never thrown. Only a real
 * same-cell clash stops the apply, to ask.
 */
export function applyScheduleExcelOn(input: {
  document: ScheduleHost;
  kind: ScheduleKind;
  rows: readonly ScheduleExcelRow[];
  resolutions?: readonly ScheduleClashResolution[];
  blocks?: BlockChoices;
  /** The room the plan gives each Device: a Location equal to it stays automatic. */
  rooms?: AutoRooms;
}): { devices: Device[]; copies: ScheduleCopies; report: ImportReport } {
  const { stencil } = input.document;
  // A tag two Buildings share is on one row a Building: its Building cell, else its Page, tells the rows apart.
  const twice = sharedTags(input.document.devices);
  const placeOf = (row: ScheduleExcelRow): string => (twice.has(row.tag) ? row.building || row.sheet : "");
  const unique = firstRowPerTag(matchTagCase(parseScheduleRows(input.rows), input.document.devices.map((device) => device.name)), placeOf);
  const skipped: SkippedRow[] = [...unique.skipped];
  const copies = input.document.scheduleCopies[input.kind];
  const byTag = new Map(input.document.devices.map((device) => [device.name, device]));
  const clashes: ScheduleClash[] = [];
  const resolutions = input.resolutions ?? [];
  const updates = new Map<string, Device>();
  // Devices whose every change shows the same words: a typed Location equal to
  // the plan's room comes back automatic (2026-09-29), which reads no different.
  const unseen = new Set<string>();
  const created: Device[] = [];
  const added: { tag: string; block: string }[] = [];
  const kindWord = input.kind === "camera" ? "camera" : "door";
  // The export fills a blank Model or Mount height with what N01 prints from the Typical; read once, lazily.
  let printedWords: ReturnType<typeof cameraPrintedWords> | null = null;
  const shownFallback = (device: Device, field: ScheduleField): string | null => {
    if (input.kind !== "camera" || (field !== "model" && field !== "mountHeight") || !("typicals" in input.document)) return null;
    try {
      printedWords ??= cameraPrintedWords(input.document as unknown as PlotDocument);
    } catch {
      return null;
    }
    return printedWords.get(device.id)?.[field] ?? null;
  };
  // A door with no name typed exports the name Plot gives it from its room ("Corridor door"); read once, lazily.
  let doorNames: Map<string, string> | null = null;
  const shownDoor = (device: Device): string => {
    doorNames ??= new Map(scheduleRowsOf(withAutoLocations(input.document, input.rooms ?? {}), "door").map((row) => [row.deviceId, row.door]));
    return doorNames.get(device.id) ?? "";
  };
  const held = new Map<string, Partial<ScheduleCopyRow>>();

  const shared = sharedTags(input.document.devices);
  // A tag two Buildings share names the Device in the row's Building (the Camera Schedule's export writes a
  // Building column), else the one on the row's Page (the Door Schedule's writes a Page column).
  const inBuilding = (row: ScheduleExcelRow): Device | undefined => {
    const want = (row.building ?? "").trim().replace(/\s+/g, " ").toUpperCase();
    const named = input.document.devices.filter((device) => device.name === row.tag);
    const byBuilding = want ? named.filter((device) => tagBuildingOf(device, input.document.sections).replace(/\s+/g, " ").toUpperCase() === want) : [];
    const byPage = row.sheet ? named.filter((device) => device.placement.kind === "placed" && sheetLabelOfDevice(device) === row.sheet) : [];
    return byBuilding.length === 1 ? byBuilding[0] : byPage.length === 1 ? byPage[0] : undefined;
  };
  for (const row of unique.rows) {
    const sharedOne = shared.has(row.tag) ? inBuilding(row) : undefined;
    if (shared.has(row.tag) && !sharedOne) {
      skipped.push(sharedTagSkip(row.tag, true));
      continue;
    }
    const existing = sharedOne ?? byTag.get(row.tag);
    if (existing && !deviceMatchesSchedule(stencil, existing, input.kind)) {
      const block = blockOf(stencil, existing);
      const categoryName = block?.categoryId ? findCategory(stencil, block.categoryId)?.name : undefined;
      skipped.push({ tag: row.tag, reason: "wrong-kind", why: `This tag is a ${categoryName?.replace(/s$/, "").toLowerCase() ?? "other"} Block, not a ${kindWord}.` });
      continue;
    }
    const picked = input.blocks?.[row.tag];
    const chosen = picked ? blocksInSchedule(stencil, input.kind).find((block) => block.id === picked) : undefined;
    let block: Block;
    try {
      block = chosen ?? resolveBlockForRow(stencil, input.kind, row, existing);
    } catch (error) {
      const why = error instanceof Error ? error.message.replace(`${row.tag} `, "This row ") : "Plot can't tell its Block.";
      skipped.push({ tag: row.tag, reason: "unknown-block", why: `${why}.`.replace(/\.\.$/, ".") });
      continue;
    }
    if (!existing) {
      let device = createUnplacedFromExcel({ stencil, devices: [...input.document.devices, ...created], block, row });
      for (const key of DEVICE_FIELD_KEYS) {
        const problem = badCell(key, row[key] ?? "");
        if (problem) skipped.push({ tag: row.tag, reason: "bad-cell", why: `Mount Height left blank. ${problem}` });
        else device = withDeviceField(device, key, row[key] ?? "");
      }
      created.push(device);
      added.push({ tag: device.name, block: block.name });
      byTag.set(device.name, device);
      continue;
    }

    const base = baselineOf(copies, row.tag, sharedOne ? tagBuildingOf(sharedOne, input.document.sections) : "");
    let next = chosen ? withScheduleType(existing, chosen) : existing;
    let seen = next !== existing;
    for (const field of SCHEDULE_FIELDS) {
      const raw = excelValueOf(row, field);
      if (raw === null || (field === "type" && chosen)) {
        continue;
      }
      // The export writes the Typical's part and height into a blank Model or Mount height; coming back, they're no edit.
      if (raw !== "" && raw === shownFallback(existing, field) && !scheduleValueOf(stencil, existing, field)) continue;
      // The desk and `plot` refuse a Mount Height they can't read; so does a file (bughunt 22, Left 4).
      const problem = badCell(field, raw);
      if (problem) {
        skipped.push({ tag: row.tag, reason: "bad-cell", why: `Mount Height kept as it was. ${problem}` });
        continue;
      }
      const mine = scheduleValueOf(stencil, existing, field);
      // The Camera Schedule's export fills a blank Surface, Ceiling type or Wall type with the words N01 reads off
      // the mount. Those words coming back are no edit: an untouched export and import typed "Ceiling" and
      // "Acoustical" into every camera, and they stuck when its Typical changed (campus bughunt, Nov 17).
      if (input.kind === "camera" && !mine && raw === shownMounting(input.document, existing, field)) continue;
      if (input.kind === "door" && field === "door" && !mine && raw !== "" && raw === shownDoor(existing)) continue;
      const excel = field === "type" ? (raw.length > 0 ? block.name : mine) : field === "location" ? excelLocation(raw, existing.id, input.rooms, base.autoLocation) : raw;
      const decision = decideField(baseValueOf(base, field), mine, excel);
      const hold = (): void => {
        held.set(existing.id, { ...held.get(existing.id), [field]: excel, ...(field === "location" && !excel && raw ? { autoLocation: raw } : {}) });
      };
      if (decision === "mine") hold();
      if (decision === "same" || decision === "mine") {
        continue;
      }
      if (decision === "clash") {
        const choice = resolutionFor(resolutions, row.tag, field);
        if (!choice) {
          clashes.push({ tag: row.tag, field, mine, excel });
          continue;
        }
        if (choice === "keep-mine") {
          hold();
          continue;
        }
      }
      next = withScheduleValue(next, stencil, input.kind, field, excel);
      if (!(field === "location" && excel === "" && mine === input.rooms?.[existing.id])) seen = true;
    }
    if (JSON.stringify(next) !== JSON.stringify(existing)) {
      updates.set(existing.id, next);
      if (!seen) unseen.add(existing.id);
    }
  }

  if (clashes.length > 0) {
    throw new ScheduleClashError(clashes);
  }

  const devices = [...input.document.devices.map((device) => updates.get(device.id) ?? device), ...created];
  const nextDocument = { ...input.document, devices };
  return {
    devices,
    copies: { ...input.document.scheduleCopies, [input.kind]: snapshotSchedule(nextDocument, input.kind, input.rooms, held) },
    report: {
      updated: input.document.devices.filter((device) => updates.has(device.id) && !unseen.has(device.id)).map((device) => updates.get(device.id)!.name),
      added,
      skipped,
    },
  };
}

const MOUNT_FIELDS = ["surface", "ceilingType", "wallType"] as const;

/** The words the Camera Schedule shows for a camera's Surface, Ceiling type or Wall type; null for other fields. */
function shownMounting(document: ScheduleHost, device: Device, field: ScheduleField): string | null {
  const at = MOUNT_FIELDS.indexOf(field as (typeof MOUNT_FIELDS)[number]);
  if (at < 0 || !("typicals" in document)) return null;
  try {
    return cameraMounting(document as unknown as SetScheduleHost, device)[at] ?? null;
  } catch {
    return null;
  }
}

/** Why a file's cell can't be used, or null. Only Mount Height is checked, as the desk checks it. */
function badCell(field: string, value: string): string | null {
  return field === "mountHeight" ? mountHeightProblem(value) : field === "tap" ? tapProblem(value) : field === "reach" ? reachProblem(value) : field === "extender" ? extenderProblem(value) : field === "wireGuard" ? wireGuardProblem(value) : field === "slcRun" ? slcRunProblem(value) : field === "lockPower" ? lockPowerProblem(value) : field === "link" ? linkProblem(value) : field === "leaves" ? leavesProblem(value) : field === "spot" ? spotProblem(value) : field === "kept" ? keptProblem(value) : field === "cableLength" ? cableLengthProblem(value) : null;
}

/** The Block a Type typed or picked for this Device names, or none: the same lookup the Type edit makes. */
export function scheduleTypeBlock(document: { readonly stencil: Stencil; readonly devices: readonly Device[] }, deviceId: string, value: string): Block | undefined {
  const device = document.devices.find((item) => item.id === deviceId);
  if (!device) return undefined;
  const kind: ScheduleKind | null = deviceMatchesSchedule(document.stencil, device, "camera") ? "camera" : deviceMatchesSchedule(document.stencil, device, "door") ? "door" : null;
  return kind ? findBlockByName(document.stencil, kind, value) : undefined;
}

export function editScheduleFieldOn(input: {
  document: ScheduleHost;
  deviceId: string;
  field: ScheduleField | "tag";
  value: string;
}): Device[] {
  const device = input.document.devices.find((item) => item.id === input.deviceId);
  if (!device) {
    throw new Error("That Block is not in this Project");
  }
  if (input.field === "tag") {
    return renameDeviceOn(input.document.devices, device, input.value, input.document.sections);
  }
  if (input.field === "description") {
    return input.document.devices.map((item) =>
      item.id === device.id ? { ...item, description: input.value } : item,
    );
  }
  if (isDeviceFieldKey(input.field)) {
    const key = input.field;
    const problem = key === "mountHeight" ? mountHeightProblem(input.value) : key === "tap" ? tapProblem(input.value) : key === "reach" ? reachProblem(input.value) : key === "extender" ? extenderProblem(input.value) : key === "wireGuard" ? wireGuardProblem(input.value) : key === "slcRun" ? slcRunProblem(input.value) : key === "lockPower" ? lockPowerProblem(input.value) : key === "link" ? linkProblem(input.value) : key === "leaves" ? leavesProblem(input.value) : key === "spot" ? spotProblem(input.value) : key === "kept" ? keptProblem(input.value) : key === "cableLength" ? cableLengthProblem(input.value) : null;
    if (problem) throw new Error(problem);
    const typed = key === "reach" ? reachValue(input.value) : key === "extender" ? extenderValue(input.value) : key === "wireGuard" ? wireGuardValue(input.value) : key === "slcRun" ? slcRunValue(input.value) : key === "lockPower" ? lockPowerValue(input.value) : key === "link" ? linkValue(input.value) : key === "leaves" ? leavesValue(input.value) : key === "spot" ? spotValue(input.value) : key === "kept" ? keptValue(input.value) : key === "cableLength" ? (cableLengthTbd(input.value) ? "TBD" : String(typedCableFeet(input.value) ?? "")) : input.value.trim();
    return input.document.devices.map((item) => (item.id === device.id ? withDeviceField(item, key, typed) : item));
  }
  const kind: ScheduleKind | null = deviceMatchesSchedule(input.document.stencil, device, "camera")
    ? "camera"
    : deviceMatchesSchedule(input.document.stencil, device, "door")
      ? "door"
      : null;
  if (!kind) {
    throw new Error("Edit Type on a camera or door Block");
  }
  const block = findBlockByName(input.document.stencil, kind, input.value);
  if (!block) {
    throw new Error(`${device.name} has a Type Plot doesn't know: ${input.value.trim()}`);
  }
  return input.document.devices.map((item) => (item.id === device.id ? withScheduleType(item, block) : item));
}

/**
 * A Tag typed in a Schedule renames the Device: the plan label and every
 * Schedule show the new name, because they are the same Device. The Tag is
 * Excel's identity, so it cannot be blank or used by another Device.
 */
/**
 * Rename several Devices in one batch (e.g. swapping two tags in one field return, #673),
 * validating uniqueness against the FINAL tag set rather than intermediate states.
 */
export function renameDevicesOn(
  devices: readonly Device[],
  changes: readonly { readonly deviceId: string; readonly value: string }[],
  sections?: ScheduleHost["sections"],
): Device[] {
  if (changes.length === 0) return [...devices];
  const byId = new Map(devices.map((item) => [item.id, item]));
  const wanted = new Map<string, string>();
  for (const change of changes) {
    if (!byId.has(change.deviceId)) {
      throw new Error("That Block is not in this Project");
    }
    const tag = normalizeTag(change.value);
    if (tag.length === 0) {
      throw new Error("Type a Tag");
    }
    wanted.set(change.deviceId, tag);
  }
  const next = devices.map((item) => {
    const tag = wanted.get(item.id);
    return tag !== undefined ? { ...item, name: tag } : item;
  });
  const nextById = new Map(next.map((item) => [item.id, item]));
  for (const [deviceId, tag] of wanted) {
    const before = byId.get(deviceId)!;
    if (tag === before.name) continue;
    const after = nextById.get(deviceId)!;
    const taken = tagTakenBy(next, after, tag, sections);
    if (taken) {
      const building = tagBuildingOf(taken, sections);
      throw new Error(building ? `${taken.name} is already a tag in ${building}. Pick another tag.` : `${taken.name} is already a Block in this Project`);
    }
  }
  return next;
}

function renameDeviceOn(devices: readonly Device[], device: Device, value: string, sections?: ScheduleHost["sections"]): Device[] {
  return renameDevicesOn(devices, [{ deviceId: device.id, value }], sections);
}

/** A column by its heading; an old file's heading reads as its new one ("Sheet" is the Page column). */
function headerIndex(headers: readonly string[], name: string): number {
  return headers.findIndex((header) => sameHeading(header, name));
}

/**
 * The Tag column's headings: Plot's own, and the printed Camera Schedule's
 * "Block Name", which its Excel export and the grid show (tables/camera-grid.ts).
 */
export const TAG_HEADINGS: readonly string[] = ["Tag", "Block Name"];

/** A field's printed Camera Schedule heading, read the same as its own on import. */
const FIELD_HEADER_PRINTED: { readonly [Key in DeviceFieldKey]?: string } = { model: "Camera Part Number" };

function anyHeaderIndex(headers: readonly string[], names: readonly string[]): number {
  for (const name of names) {
    const at = headerIndex(headers, name);
    if (at >= 0) return at;
  }
  return -1;
}

export function parseScheduleTable(rows: readonly (readonly string[])[]): ScheduleExcelRow[] {
  if (rows.length === 0) {
    return [];
  }
  const headers = rows[0] ?? [];
  const tagAt = anyHeaderIndex(headers, TAG_HEADINGS);
  if (tagAt < 0) {
    throw new Error("Plot can't find a Tag or Block Name column. Keep the header row with the rows.");
  }
  const typeAt = headerIndex(headers, "Type");
  const sheetAt = headerIndex(headers, "Page");
  const buildingAt = headerIndex(headers, "Building");
  const descriptionAt = anyHeaderIndex(headers, ["Description", "Block Description"]);
  // A column the file has is read, blank or not; one it lacks changes nothing.
  const extraAt = DEVICE_FIELD_KEYS.map((key) => [key, anyHeaderIndex(headers, [FIELD_HEADER[key], ...(FIELD_HEADER_PRINTED[key] ? [FIELD_HEADER_PRINTED[key]!] : [])])] as const).filter(([, at]) => at >= 0);
  const parsed: ScheduleExcelRow[] = [];
  for (const cells of rows.slice(1)) {
    const extra: Record<string, string> = {};
    for (const [key, at] of extraAt) {
      extra[key] = cells[at] ?? "";
    }
    const building = buildingAt >= 0 ? (cells[buildingAt] ?? "").trim() : "";
    parsed.push({
      ...extra,
      ...(building ? { building } : {}),
      ...(descriptionAt < 0 ? { missing: ["description" as const] } : {}),
      tag: cells[tagAt] ?? "",
      type: typeAt >= 0 ? (cells[typeAt] ?? "") : "",
      sheet: sheetAt >= 0 ? (cells[sheetAt] ?? "") : "",
      description: descriptionAt >= 0 ? (cells[descriptionAt] ?? "") : "",
    });
  }
  const out = parseScheduleRows(parsed);
  fileHeaders.set(out, headers);
  return out;
}

/** The header row each parsed file had, so an import can name the columns it skipped. */
const fileHeaders = new WeakMap<readonly ScheduleExcelRow[], readonly string[]>();

/**
 * The file's columns Plot read nothing from (tester, issue 783): a "Foreman"
 * a GC added is skipped and named, as the other tables' imports do. Plot's
 * own export columns (the printed ones it works out) are not named.
 */
export function skippedScheduleColumns(document: PlotDocument, kind: ScheduleKind, rows: readonly ScheduleExcelRow[]): string[] {
  const headers = fileHeaders.get(rows);
  if (!headers) return [];
  const own = kind === "camera" ? cameraExcelRows(document)[0] ?? [] : scheduleHeaders(kind);
  const known = [...TAG_HEADINGS, "Type", "Page", "Building", "Description", "Block Description", ...Object.values(FIELD_HEADER), ...Object.values(FIELD_HEADER_PRINTED).filter((name): name is string => Boolean(name)), ...own];
  const names = headers.map((header) => header.trim()).filter((header) => header && !known.some((name) => sameHeading(header, name)));
  return [...new Set(names)];
}

export const FIELD_HEADER: { readonly [Key in DeviceFieldKey]: string } = {
  location: "Location",
  model: "Model",
  mountHeight: "Mount height",
  door: "Door",
  hardware: "Hardware",
  panel: "Panel",
  fireRelease: "Unlock on FA",
  surface: "Surface",
  ceilingType: "Ceiling Type",
  wallType: "Wall Type",
  exitSupply: "Exit Device Supply",
  zone: "Zone",
  tap: "Tap (W)",
  oldTag: "Old tag",
  lockModel: "Lock Model",
  recordKbps: "Data Rate (Kbps)",
  fps: "FPS",
  motion: "Motion %",
  recordDays: "Days",
  reach: "Reaches the network by",
  cableLength: "Cable length (ft)",
  alarmDelay: "Zone Type",
  extender: "PoE Extender",
  lockPower: "Lock Power",
  leaves: "Leaves",
  channel24: "2.4 GHz Channel",
  channel5: "5 GHz Channel",
  channel6: "6 GHz Channel",
  txPower: "Transmit Power",
  antenna: "Antenna",
  uplink: "Uplink",
  oldModel: "Old model",
  spot: "Spot",
  kept: "Existing, kept",
  alarmArea: "Alarm Area",
  wireGuard: "Wire Guard",
  slcRun: "BSLC Run",
  link: "Wireless Link",
};

/** Pasted or `.csv` text: tabs when any line has one, else commas; Papa reads the quotes. */
export function parseScheduleTsv(text: string): ScheduleExcelRow[] {
  if (text.trim().length === 0) {
    return [];
  }
  return parseScheduleTable(parseDelimited(text));
}

export function serializeScheduleTsv(document: ScheduleHost, kind: ScheduleKind): string {
  // The Camera Schedule writes the grid's columns (N01's), so a bare block pastes back in place.
  if (kind === "camera") return serializeCameraScheduleTsv(document as PlotDocument);
  return toTsv(scheduleTableOf(document, kind));
}

/** A schedule's header and rows, as its own Excel file has them. */
export function scheduleTableOf(document: ScheduleHost, kind: ScheduleKind): string[][] {
  const columns = SCHEDULE_COLUMNS[kind];
  return [scheduleHeaders(kind), ...scheduleRowsOf(document, kind).map((row) => columns.map((column) => row[column.key]))];
}

export function serializeScheduleXlsx(document: ScheduleHost, kind: ScheduleKind): Uint8Array {
  if (kind === "camera") return serializeCameraScheduleXlsx(document as PlotDocument);
  return writeXlsxSheet({ sheetName: scheduleTitle(kind), rows: scheduleTableOf(document, kind) });
}

export async function parseScheduleXlsx(bytes: Uint8Array): Promise<ScheduleExcelRow[]> {
  return parseScheduleTable(await readXlsxSheet(bytes));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCopyRow(value: unknown): ScheduleCopyRow {
  if (!isRecord(value)) {
    throw new Error("A saved Schedule row is damaged.");
  }
  return {
    ...(parseDeviceFields(value) ?? {}),
    tag: typeof value.tag === "string" ? value.tag : "",
    ...(typeof value.building === "string" && value.building ? { building: value.building } : {}),
    type: typeof value.type === "string" ? value.type : "",
    description: typeof value.description === "string" ? value.description : "",
    ...(typeof value.autoLocation === "string" && value.autoLocation ? { autoLocation: value.autoLocation } : {}),
  };
}

export function parseScheduleCopies(value: unknown): ScheduleCopies {
  if (value === undefined || value === null) {
    return emptyScheduleCopies();
  }
  if (!isRecord(value)) {
    throw new Error("The saved Schedule rows are damaged.");
  }
  return {
    camera: Array.isArray(value.camera) ? value.camera.map(parseCopyRow) : [],
    door: Array.isArray(value.door) ? value.door.map(parseCopyRow) : [],
    patching: parsePatchingCopies(value.patching),
    ...parseTableCopies(value.tables),
  };
}

/** Only string cells survive; a damaged table copy reads as no copy (Excel's cells then win). */
function parseTableCopies(value: unknown): { tables?: TableCopies } {
  if (!isRecord(value)) return {};
  const tables: Record<string, Record<string, Record<string, string>>> = {};
  for (const [id, rows] of Object.entries(value)) {
    if (!isRecord(rows)) continue;
    const out: Record<string, Record<string, string>> = {};
    for (const [key, cells] of Object.entries(rows)) {
      if (!isRecord(cells)) continue;
      out[key] = Object.fromEntries(Object.entries(cells).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
    }
    tables[id] = out;
  }
  return Object.keys(tables).length ? { tables } : {};
}

export function parseScheduleView(value: unknown): OpenScheduleKind | null {
  if (value === undefined || value === null) {
    return null;
  }
  // The Labor card is Plot Nightly's: with Nightly off (or on the server) the job opens with no card open.
  if (value === "labor") return isNightly() ? "labor" : null;
  if (!isOpenScheduleKind(value)) {
    throw new Error("A Schedule view is damaged.");
  }
  return value;
}

