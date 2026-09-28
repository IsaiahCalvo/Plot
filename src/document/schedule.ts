import { layerIdForCategory } from "./layers.ts";
import {
  emptyDevicePatch,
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
import { readXlsxSheet, writeXlsxSheet } from "./xlsx.ts";
import { emptyPatchingCopies, parsePatchingCopies, type PatchingCopyRow } from "./patching.ts";

export type ScheduleHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly scheduleCopies: ScheduleCopies;
};

export const SCHEDULE_KINDS = ["camera", "door"] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

export const OPEN_SCHEDULE_KINDS = ["camera", "door", "patching"] as const;
export type OpenScheduleKind = (typeof OPEN_SCHEDULE_KINDS)[number];

export const SCHEDULE_FIELDS = ["type", "description"] as const;
export type ScheduleField = (typeof SCHEDULE_FIELDS)[number];

export const SCHEDULE_HEADERS = ["Tag", "Type", "Sheet", "Description"] as const;

const CATEGORY_ID: { readonly [Kind in ScheduleKind]: string } = {
  camera: "cameras",
  door: "doors",
};

export type ScheduleCopyRow = {
  readonly tag: string;
  readonly type: string;
  readonly description: string;
};

export type ScheduleCopies = {
  readonly camera: readonly ScheduleCopyRow[];
  readonly door: readonly ScheduleCopyRow[];
  readonly patching: readonly PatchingCopyRow[];
};

export type ScheduleExcelRow = {
  readonly tag: string;
  readonly type: string;
  readonly sheet: string;
  readonly description: string;
};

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
};

export class ScheduleClashError extends Error {
  readonly name = "ScheduleClashError";
  readonly clashes: readonly ScheduleClash[];

  constructor(clashes: readonly ScheduleClash[]) {
    super("Same-field clash. Keep mine or take Excel.");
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
  return isScheduleKind(value) || value === "patching";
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
  return blockOf(stencil, device)?.categoryId === CATEGORY_ID[kind];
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
  return device.placement.kind === "unplaced" ? "Unplaced" : device.placement.sheetId;
}

export function typeLabelOfDevice(stencil: Stencil, device: Device): string {
  return blockOf(stencil, device)?.name ?? "";
}

export function scheduleRowsOf(document: ScheduleHost, kind: ScheduleKind): ScheduleRowView[] {
  return devicesOnSchedule(document, kind).map((device) => ({
    deviceId: device.id,
    tag: device.name,
    type: typeLabelOfDevice(document.stencil, device),
    sheet: sheetLabelOfDevice(device),
    description: device.description,
    unplaced: device.placement.kind === "unplaced",
  }));
}

export function snapshotSchedule(document: ScheduleHost, kind: ScheduleKind): ScheduleCopyRow[] {
  return scheduleRowsOf(document, kind).map((row) => ({
    tag: row.tag,
    type: row.type,
    description: row.description,
  }));
}

export function markScheduleCopiedOn(document: ScheduleHost, kind: ScheduleKind): ScheduleCopies {
  return {
    ...document.scheduleCopies,
    [kind]: snapshotSchedule(document, kind),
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
        `${row.tag} is a ${category?.name.replace(/s$/, "") ?? other.name} Device, not a ${kind === "camera" ? "camera" : "door"}`,
      );
    }
    throw new Error(`${row.tag} has unknown Type ${row.type.trim()}`);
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
  const match = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)-(\\d+)$`).exec(tag);
  if (!match) {
    return null;
  }
  const floor = Number(match[1]);
  const sequence = Number(match[2]);
  if (!Number.isInteger(floor) || floor < 1 || !Number.isInteger(sequence) || sequence < 1) {
    return null;
  }
  return { floor, sequence };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function baselineOf(copies: readonly ScheduleCopyRow[], tag: string): ScheduleCopyRow {
  return copies.find((row) => row.tag === tag) ?? { tag, type: "", description: "" };
}

function decideField(base: string, mine: string, excel: string): "same" | "mine" | "excel" | "clash" {
  if (mine === excel) {
    return "same";
  }
  if (mine === base && excel !== base) {
    return "excel";
  }
  if (excel === base && mine !== base) {
    return "mine";
  }
  return "clash";
}

function resolutionFor(
  resolutions: readonly ScheduleClashResolution[],
  tag: string,
  field: ScheduleField,
): ScheduleClashChoice | undefined {
  return resolutions.find((item) => item.tag === tag && item.field === field)?.choice;
}

function createUnplacedFromExcel(input: {
  stencil: Stencil;
  devices: readonly Device[];
  block: Block;
  row: ScheduleExcelRow;
}): Device {
  const series = requireSeries(input.stencil, input.block.seriesId);
  const parsed = parseFloorSequence(input.row.tag, series);
  const buildingFloor = parsed?.floor ?? 1;
  const sequence = parsed?.sequence ?? nextSequence(input.devices, series.id, buildingFloor);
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
  const seen = new Map<string, number>();
  const parsed: ScheduleExcelRow[] = [];
  for (const row of rows) {
    const tag = normalizeTag(row.tag);
    if (tag.length === 0) {
      continue;
    }
    if (seen.has(tag)) {
      throw new Error(`Tag ${tag} appears twice in Excel`);
    }
    seen.set(tag, 1);
    parsed.push({
      tag,
      type: row.type.trim(),
      sheet: row.sheet.trim(),
      description: row.description,
    });
  }
  return parsed;
}

export function applyScheduleExcelOn(input: {
  document: ScheduleHost;
  kind: ScheduleKind;
  rows: readonly ScheduleExcelRow[];
  resolutions?: readonly ScheduleClashResolution[];
}): { devices: Device[]; copies: ScheduleCopies } {
  const rows = parseScheduleRows(input.rows);
  const copies = input.document.scheduleCopies[input.kind];
  const byTag = new Map(input.document.devices.map((device) => [device.name, device]));
  const clashes: ScheduleClash[] = [];
  const resolutions = input.resolutions ?? [];
  const updates = new Map<string, Device>();
  const created: Device[] = [];

  for (const row of rows) {
    const existing = byTag.get(row.tag);
    if (existing && !deviceMatchesSchedule(input.document.stencil, existing, input.kind)) {
      const category = blockOf(input.document.stencil, existing);
      const categoryName = category?.categoryId ? findCategory(input.document.stencil, category.categoryId)?.name : undefined;
      throw new Error(
        `${row.tag} is a ${categoryName?.replace(/s$/, "") ?? "other"} Device, not a ${input.kind === "camera" ? "camera" : "door"}`,
      );
    }
    const block = resolveBlockForRow(input.document.stencil, input.kind, row, existing);
    if (!existing) {
      const device = createUnplacedFromExcel({
        stencil: input.document.stencil,
        devices: [...input.document.devices, ...created],
        block,
        row,
      });
      created.push(device);
      byTag.set(device.name, device);
      continue;
    }

    const base = baselineOf(copies, row.tag);
    const mineType = typeLabelOfDevice(input.document.stencil, existing);
    const next: { type: string; description: string } = {
      type: mineType,
      description: existing.description,
    };

    for (const field of SCHEDULE_FIELDS) {
      const mine = field === "type" ? mineType : existing.description;
      const excel = field === "type" ? (row.type.length > 0 ? block.name : mineType) : row.description;
      const baseValue = field === "type" ? base.type : base.description;
      const decision = decideField(baseValue, mine, excel);
      if (decision === "same" || decision === "mine") {
        continue;
      }
      if (decision === "excel") {
        if (field === "type") {
          next.type = excel;
        } else {
          next.description = excel;
        }
        continue;
      }
      const choice = resolutionFor(resolutions, row.tag, field);
      if (!choice) {
        clashes.push({ tag: row.tag, field, mine, excel });
        continue;
      }
      if (choice === "take-excel") {
        if (field === "type") {
          next.type = excel;
        } else {
          next.description = excel;
        }
      }
    }

    let updated = existing;
    if (next.type !== mineType) {
      const nextBlock = findBlockByName(input.document.stencil, input.kind, next.type);
      if (!nextBlock) {
        throw new Error(`${row.tag} has unknown Type ${next.type}`);
      }
      updated = withScheduleType(updated, nextBlock);
    }
    if (next.description !== existing.description) {
      updated = { ...updated, description: next.description };
    }
    if (updated !== existing) {
      updates.set(existing.id, updated);
    }
  }

  if (clashes.length > 0) {
    throw new ScheduleClashError(clashes);
  }

  const devices = [
    ...input.document.devices.map((device) => updates.get(device.id) ?? device),
    ...created,
  ];
  const nextDocument = { ...input.document, devices };
  return {
    devices,
    copies: {
      ...input.document.scheduleCopies,
      [input.kind]: snapshotSchedule(nextDocument, input.kind),
    },
  };
}

export function editScheduleFieldOn(input: {
  document: ScheduleHost;
  deviceId: string;
  field: ScheduleField | "tag";
  value: string;
}): Device[] {
  const device = input.document.devices.find((item) => item.id === input.deviceId);
  if (!device) {
    throw new Error("That Device is not in this Project");
  }
  if (input.field === "tag") {
    return renameDeviceOn(input.document.devices, device, input.value);
  }
  if (input.field === "description") {
    return input.document.devices.map((item) =>
      item.id === device.id ? { ...item, description: input.value } : item,
    );
  }
  const kind: ScheduleKind | null = deviceMatchesSchedule(input.document.stencil, device, "camera")
    ? "camera"
    : deviceMatchesSchedule(input.document.stencil, device, "door")
      ? "door"
      : null;
  if (!kind) {
    throw new Error("Edit Type on a camera or door Device");
  }
  const block = findBlockByName(input.document.stencil, kind, input.value);
  if (!block) {
    throw new Error(`${device.name} has unknown Type ${input.value.trim()}`);
  }
  return input.document.devices.map((item) => (item.id === device.id ? withScheduleType(item, block) : item));
}

/**
 * A Tag typed in a Schedule renames the Device: the plan label and every
 * Schedule show the new name, because they are the same Device. The Tag is
 * Excel's identity, so it cannot be blank or used by another Device.
 */
function renameDeviceOn(devices: readonly Device[], device: Device, value: string): Device[] {
  const tag = normalizeTag(value);
  if (tag.length === 0) {
    throw new Error("A Tag cannot be blank");
  }
  if (tag === device.name) {
    return [...devices];
  }
  if (devices.some((item) => item.id !== device.id && item.name === tag)) {
    throw new Error(`${tag} is already a Device in this Project`);
  }
  return devices.map((item) => (item.id === device.id ? { ...item, name: tag } : item));
}

function headerIndex(headers: readonly string[], name: string): number {
  return headers.findIndex((header) => header.trim().toLowerCase() === name.toLowerCase());
}

export function parseScheduleTable(rows: readonly (readonly string[])[]): ScheduleExcelRow[] {
  if (rows.length === 0) {
    return [];
  }
  const headers = rows[0] ?? [];
  const tagAt = headerIndex(headers, "Tag");
  if (tagAt < 0) {
    throw new Error("Excel needs a Tag column");
  }
  const typeAt = headerIndex(headers, "Type");
  const sheetAt = headerIndex(headers, "Sheet");
  const descriptionAt = headerIndex(headers, "Description");
  const parsed: ScheduleExcelRow[] = [];
  for (const cells of rows.slice(1)) {
    parsed.push({
      tag: cells[tagAt] ?? "",
      type: typeAt >= 0 ? (cells[typeAt] ?? "") : "",
      sheet: sheetAt >= 0 ? (cells[sheetAt] ?? "") : "",
      description: descriptionAt >= 0 ? (cells[descriptionAt] ?? "") : "",
    });
  }
  return parseScheduleRows(parsed);
}

export function parseScheduleTsv(text: string): ScheduleExcelRow[] {
  const trimmed = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (trimmed.trim().length === 0) {
    return [];
  }
  const lines = trimmed.split("\n").filter((line, index, all) => !(index === all.length - 1 && line.length === 0));
  const delimiter = lines.some((line) => line.includes("\t")) ? "\t" : ",";
  return parseScheduleTable(lines.map((line) => splitDelimited(line, delimiter)));
}

function splitDelimited(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i] ?? "";
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === delimiter) {
      cells.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current);
  return cells;
}

export function serializeScheduleTsv(document: ScheduleHost, kind: ScheduleKind): string {
  const rows = [
    [...SCHEDULE_HEADERS].join("\t"),
    ...scheduleRowsOf(document, kind).map((row) =>
      [row.tag, row.type, row.sheet, row.description].map(escapeTsv).join("\t"),
    ),
  ];
  return `${rows.join("\n")}\n`;
}

function escapeTsv(value: string): string {
  if (/[\t\n\r"]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function tableOf(document: ScheduleHost, kind: ScheduleKind): string[][] {
  return [
    [...SCHEDULE_HEADERS],
    ...scheduleRowsOf(document, kind).map((row) => [row.tag, row.type, row.sheet, row.description]),
  ];
}

export function serializeScheduleXlsx(document: ScheduleHost, kind: ScheduleKind): Uint8Array {
  return writeXlsxSheet({ sheetName: scheduleTitle(kind), rows: tableOf(document, kind) });
}

export function parseScheduleXlsx(bytes: Uint8Array): ScheduleExcelRow[] {
  return parseScheduleTable(readXlsxSheet(bytes));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCopyRow(value: unknown): ScheduleCopyRow {
  if (!isRecord(value)) {
    throw new Error("PLT Schedule copy is invalid");
  }
  return {
    tag: typeof value.tag === "string" ? value.tag : "",
    type: typeof value.type === "string" ? value.type : "",
    description: typeof value.description === "string" ? value.description : "",
  };
}

export function parseScheduleCopies(value: unknown): ScheduleCopies {
  if (value === undefined || value === null) {
    return emptyScheduleCopies();
  }
  if (!isRecord(value)) {
    throw new Error("PLT Schedule copies are invalid");
  }
  return {
    camera: Array.isArray(value.camera) ? value.camera.map(parseCopyRow) : [],
    door: Array.isArray(value.door) ? value.door.map(parseCopyRow) : [],
    patching: parsePatchingCopies(value.patching),
  };
}

export function parseScheduleView(value: unknown): OpenScheduleKind | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isOpenScheduleKind(value)) {
    throw new Error("PLT Schedule view is invalid");
  }
  return value;
}

