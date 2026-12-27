import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "./sheet.ts";
import { EDC_ARCH_D_TEMPLATE } from "./template.ts";
import { blockPlainName } from "./block-words.ts";
import { deviceField, emptyDevicePatch, findBlock, findCategory, isIpBlock, isIpDevice, withDeviceField, type Block, type Device, type DevicePatch, type Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import { cableSpecText, typicalSlotText } from "./device-links.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import { typicalCode } from "./typicals.ts";
import { createUnplacedFromExcel } from "./schedule.ts";
import { decideField, firstRowPerTag, matchTagCase, sharedTagSkip, sharedTags, type BlockChoices, type ImportReport, type SkippedRow } from "./excel-import.ts";
import { readXlsxSheet, writeXlsxSheet } from "./xlsx.ts";
import { parseDelimited, toTsv } from "./delimited.ts";
import { sameHeading } from "./tables/old-headings.ts";
import { autoLocationOf, excelLocation, type AutoRooms } from "./auto-location.ts";
import { patchingClosetGroups, type PatchingGroupHost } from "./patching-groups.ts";
import { refreshPage, type PageWant } from "./recipes/generated.ts";
import { reconcilePages } from "./recipes/reconcile.ts";
import { patchingExcelKeys, sortPatchingLines, type PatchingPrintKey } from "./patching-print.ts";
import { isDataType, patchRunOf, portViewOfEnd, runsOfDevice } from "./links/index.ts";
import type { PlotDocument } from "./model.ts";
import { keptList } from "./job-key.ts";
import type { SlotHost } from "./links/slots.ts";
import { subpanelController } from "./riser/riser-rs485.ts";
import { preampLandings } from "./systems/preamp-ports.ts";

export const PATCHING_SECTION = "D";
export const PATCHING_SECTION_TITLE = "Schedules";
/** The number old jobs gave Patching Sheets (PS1, PS2); they open as D Sheets (slice 12). */
export const PATCHING_SHEET_PREFIX = "PS";
/** A Patching page's key: "schedule:patching:1". */
export const PATCHING_KEY_PREFIX = "schedule:patching:";
/**
 * Lines a Patching page holds before it breaks: as many as fill the Arch D Viewport at full-size
 * rows (0.75 in, with the header row), so a page never breaks with a third of it empty (UI audit 12,
 * Left 3). A few leftovers still squeeze onto the last full page (up to PATCHING_MAX_ROWS).
 */
export const PATCHING_DEFAULT_ROWS = 27;
export const PATCHING_LEFTOVER_MAX = 4;
export const PATCHING_MAX_ROWS = 31;
export const PATCHING_TYPE_PT = 10;
export const PATCHING_TYPE_FLOOR_PT = 8;
export const PATCHING_TITLE = "Patching Schedule";
/** How far a short Patching Sheet grows its rows and type to use the page. */
export const PATCHING_GROWN_ROW_IN = 0.75;
export const PATCHING_GROWN_TYPE_PT = 14;

export type PatchingTableStyle = {
  readonly typePt: number;
  readonly rowHeightIn: number;
  readonly cellPaddingIn: number;
  readonly marginIn: number;
  readonly headerIn: number;
  readonly footerIn: number;
};

const LEGACY_PATCHING_ROW_IN = 0.95;

/** Rows sized to the 10 pt text (about 0.3 in), as a printed schedule reads. */
export const DEFAULT_PATCHING_TABLE_STYLE: PatchingTableStyle = {
  typePt: PATCHING_TYPE_PT,
  rowHeightIn: 0.3,
  cellPaddingIn: 0.06,
  marginIn: 0.35,
  headerIn: 0.48,
  footerIn: 0.28,
};

export const PATCHING_TABLE_STYLE_FLOOR: PatchingTableStyle = {
  typePt: PATCHING_TYPE_FLOOR_PT,
  rowHeightIn: 0.28,
  cellPaddingIn: 0.03,
  marginIn: 0.18,
  headerIn: 0.32,
  footerIn: 0.14,
};

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function finitePositive(value: unknown, fallback: number, floor: number, ceil: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(ceil, Math.max(floor, value));
}

export function clampPatchingTableStyle(style: Partial<PatchingTableStyle> | null | undefined): PatchingTableStyle {
  const base = DEFAULT_PATCHING_TABLE_STYLE;
  const floor = PATCHING_TABLE_STYLE_FLOOR;
  // 0.95 in was the old default row, stretched to fill the page. A PLT saved
  // with it gets today's default instead of 1-inch rows of 10 pt text.
  const rowHeightIn = style?.rowHeightIn === LEGACY_PATCHING_ROW_IN ? base.rowHeightIn : style?.rowHeightIn;
  return {
    typePt: finitePositive(style?.typePt, base.typePt, floor.typePt, 18),
    rowHeightIn: finitePositive(rowHeightIn, base.rowHeightIn, floor.rowHeightIn, 1.6),
    cellPaddingIn: finitePositive(style?.cellPaddingIn, base.cellPaddingIn, floor.cellPaddingIn, 0.2),
    marginIn: finitePositive(style?.marginIn, base.marginIn, floor.marginIn, 1.2),
    headerIn: finitePositive(style?.headerIn, base.headerIn, floor.headerIn, 1.2),
    footerIn: finitePositive(style?.footerIn, base.footerIn, floor.footerIn, 1),
  };
}

export function mixPatchingTableStyle(from: PatchingTableStyle, to: PatchingTableStyle, t: number): PatchingTableStyle {
  const u = Math.min(1, Math.max(0, t));
  return {
    typePt: lerp(from.typePt, to.typePt, u),
    rowHeightIn: lerp(from.rowHeightIn, to.rowHeightIn, u),
    cellPaddingIn: lerp(from.cellPaddingIn, to.cellPaddingIn, u),
    marginIn: lerp(from.marginIn, to.marginIn, u),
    headerIn: lerp(from.headerIn, to.headerIn, u),
    footerIn: lerp(from.footerIn, to.footerIn, u),
  };
}

export function tightenPatchingTableStyle(style: PatchingTableStyle, rowCount: number): PatchingTableStyle {
  const clamped = clampPatchingTableStyle(style);
  if (rowCount <= PATCHING_DEFAULT_ROWS) {
    return clamped;
  }
  const span = PATCHING_MAX_ROWS - PATCHING_DEFAULT_ROWS;
  const t = Math.min(1, (rowCount - PATCHING_DEFAULT_ROWS) / span);
  return mixPatchingTableStyle(clamped, PATCHING_TABLE_STYLE_FLOOR, t);
}

export const PATCHING_HEADERS = [
  "Tag",
  "Description",
  "Location",
  "Switch",
  "Switch port",
  "Patch-panel port",
  "VLAN",
  "IP",
  "Subnet mask",
  "Gateway",
  "MAC",
] as const;

export const FORBIDDEN_PATCHING_HEADERS = ["password", "license", "bacnet", "server"] as const;

export const PATCHING_FIELDS = [
  "description",
  "switch",
  "switchPort",
  "patchPanelPort",
  "vlan",
  "ip",
  "subnetMask",
  "gateway",
  "mac",
] as const;

export type PatchingField = (typeof PATCHING_FIELDS)[number];

/** Each field as the clash prompt and `plot patching apply` name it. */
export const PATCHING_FIELD_LABEL: { readonly [Field in PatchingField]: string } = {
  description: "Description",
  switch: "Switch",
  switchPort: "Switch port",
  patchPanelPort: "Patch-panel port",
  vlan: "VLAN",
  ip: "IP",
  subnetMask: "Subnet mask",
  gateway: "Gateway",
  mac: "MAC",
};

export type PatchingCopyRow = {
  readonly tag: string;
  readonly description: string;
  readonly switch: string;
  readonly switchPort: string;
  readonly patchPanelPort: string;
  readonly vlan: string;
  readonly ip: string;
  readonly subnetMask: string;
  readonly gateway: string;
  readonly mac: string;
  /** The room at the last export. */
  readonly location?: string;
  /** The room the export wrote for a blank Location (auto-location.ts). */
  readonly autoLocation?: string;
};

/**
 * `location` is absent when the file has no Location column; `missing` names
 * the other columns the file lacks. A column that is not in the file changes
 * nothing: a short sheet with only Tag and IP must not blank every switch.
 */
export type PatchingExcelRow = {
  readonly missing?: readonly PatchingField[];
  readonly tag: string;
  readonly description: string;
  readonly location?: string;
  readonly switch: string;
  readonly switchPort: string;
  readonly patchPanelPort: string;
  readonly vlan: string;
  readonly ip: string;
  readonly subnetMask: string;
  readonly gateway: string;
  readonly mac: string;
  /** The Device Plot wrote this tag's row for in the job's Excel, so the row follows it through a renumber (bughunt 30). */
  readonly wroteFor?: string;
};

export type PatchingRowView = {
  readonly deviceId: string;
  readonly tag: string;
  readonly description: string;
  /**
   * What the printed Schedule shows: the room, "Unplaced" for a Device on no plan, else blank.
   * A Sheet number here read like a room ("B01" between "Office 103" and "Lobby"); the Excel
   * file has its own Sheet column (bughunt 13 ruling).
   */
  readonly location: string;
  /** The room name he typed or Plot read off the plan. */
  readonly room: string;
  /** The Sheet the Device is on, or Unplaced. */
  readonly sheet: string;
  readonly switch: string;
  readonly switchPort: string;
  readonly patchPanelPort: string;
  readonly vlan: string;
  readonly ip: string;
  readonly subnetMask: string;
  readonly gateway: string;
  readonly mac: string;
  readonly unplaced: boolean;
  /** The closet heading this row sits under; absent when the job has one closet or none. */
  readonly closet?: string;
  /** The Device's Block in words, as the Legend names it ("Camera"): what paper prints when no Description is typed (UI audit 15). */
  readonly blockName?: string;
  /** The Device's Typical code ("N1"), for the printed row's detail reference; absent when it has none. */
  readonly typical?: string;
  /**
   * The jack this row is for when the Device has more than one data cable (2 for a two-jack outlet's
   * second cable): the paper gives each jack its own row and port, as the Cable Schedule gives it its own
   * line (Rahway Franklin hub fault 2). Absent on a Device's own row, which the grid and Excel edit.
   */
  readonly jack?: number;
  /**
   * A row for closet gear that is no Device: the NQ-P0100 pre-amp beside the amplifiers, on its own switch port
   * (preamp-ports.ts). Paper and Excel only, read only; an import leaves its row alone.
   */
  readonly gear?: true;
};

/** A printed line: a closet heading across the table, or a Device's row. */
export type PatchingLine =
  | { readonly kind: "band"; readonly heading: string }
  | { readonly kind: "row"; readonly row: PatchingRowView };

/** What the rows read: the Devices, plus the closets and Sheets that group them. */
export type PatchingRowsHost = Pick<PatchingHost, "stencil" | "devices"> & PatchingGroupHost;

export type PatchingClash = {
  readonly tag: string;
  readonly field: PatchingField | "location";
  readonly mine: string;
  readonly excel: string;
};

export type PatchingClashChoice = "keep-mine" | "take-excel";

export type PatchingClashResolution = {
  readonly tag: string;
  readonly field: PatchingField | "location";
  readonly choice: PatchingClashChoice;
};

export type PatchingSheetLayout = {
  readonly rowCount: number;
  readonly typePt: number;
  readonly rowHeightIn: number;
  readonly cellPaddingIn: number;
  readonly marginIn: number;
  readonly headerIn: number;
  readonly footerIn: number;
};

export type PatchingSection = {
  readonly letter: string;
  readonly title: string;
  readonly sheets: readonly Sheet[];
};

export type PatchingHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly sections: readonly PatchingSection[];
  readonly scheduleCopies: { readonly patching: readonly PatchingCopyRow[] };
};

export class PatchingClashError extends Error {
  readonly name = "PatchingClashError";
  readonly clashes: readonly PatchingClash[];

  constructor(clashes: readonly PatchingClash[]) {
    super("Plot and Excel both changed this cell. Pick which one to keep.");
    this.clashes = clashes;
  }
}

export function emptyPatchingCopies(): readonly PatchingCopyRow[] {
  return [];
}

export function isPatchingField(value: unknown): value is PatchingField {
  return typeof value === "string" && (PATCHING_FIELDS as readonly string[]).includes(value);
}

/** A Patching Schedule page: known by its key, or by its old PS number in a job from before slice 12. */
export function isPatchingSheet(sheet: Pick<Sheet, "kind" | "id" | "generated">): boolean {
  if (sheet.kind !== "schedule") return false;
  if (sheet.generated) return sheet.generated.key.startsWith(PATCHING_KEY_PREFIX);
  return patchingSheetIndex(sheet.id) !== null;
}

/** Which page of the Patching Schedule this Sheet prints, from 0. */
export function patchingPageIndex(sheet: Pick<Sheet, "id" | "generated">): number {
  const key = sheet.generated?.key;
  if (key?.startsWith(PATCHING_KEY_PREFIX)) {
    const n = Number(key.slice(PATCHING_KEY_PREFIX.length));
    return Number.isInteger(n) && n >= 1 ? n - 1 : 0;
  }
  return patchingSheetIndex(sheet.id) ?? 0;
}

export function patchingSheetId(index: number): string {
  return `${PATCHING_SHEET_PREFIX}${index + 1}`;
}

export function patchingSheetIndex(sheetId: string): number | null {
  if (!sheetId.startsWith(PATCHING_SHEET_PREFIX)) {
    return null;
  }
  const n = Number(sheetId.slice(PATCHING_SHEET_PREFIX.length));
  if (!Number.isInteger(n) || n < 1) {
    return null;
  }
  return n - 1;
}

export function locationOfDevice(device: Device): string {
  return device.placement.kind === "unplaced" ? "Unplaced" : drawingNumber(device.placement.sheetId);
}

/**
 * A Device with a Patching row: an IP Device, or one on no IP Block whose cable lands on a switch port
 * (the paging head end on SW-MDF, an amplifier on the head end's TL-SG1016PE), which is patched too (bughunt 7).
 */
export function hasPatchingRow(stencil: Stencil, device: Device): boolean {
  return isIpDevice(stencil, device) || (device.patch?.switch ?? "").trim() !== "";
}

/**
 * A LENS expansion on a LENS IP job is a network panel too: it takes its own Ethernet drops from the owner's
 * switch, as the base does (Rutgers Prep: the Patching Schedule listed LENS-1-01 and not EXP-1-01). On a LENS-2
 * job the expansion hangs off the head end's relays and has no network row.
 */
export function isLensIpExpansion(devices: readonly Device[], device: Device): boolean {
  return device.blockId === "block-exp" && devices.some((one) => one.blockId === "block-lens-ip" && isWork(one));
}

function sortedIpDevices(document: Pick<PatchingHost, "stencil" | "devices">): Device[] {
  return document.devices
    // EDC patches its own work: an existing or demolished Device has no row (device-status.ts, ruling 2026-10-07).
    .filter((device) => (hasPatchingRow(document.stencil, device) || isLensIpExpansion(document.devices, device)) && isWork(device))
    // A subpanel enclosure's MR52s talk RS-485 to their controller and take no switch port (Linden, job 173 gap 3).
    .filter((device) => !subpanelController(document as never, device))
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

/** IP Devices in schedule order: by floor, Series and number, under their closet when the job has two or more. */
export function ipDevicesOf(document: PatchingRowsHost): Device[] {
  return patchingDeviceGroups(document).flatMap((group) => group.devices);
}

function patchingDeviceGroups(document: PatchingRowsHost): { heading: string; closet?: string; devices: readonly Device[] }[] {
  const sorted = sortedIpDevices(document);
  return patchingClosetGroups(document, sorted) ?? [{ heading: "", devices: sorted }];
}

/**
 * The Block's name, with the model its Typical puts there (bughunt 26): a Verkada CD53 dropped on
 * the pole Typical N12 is a CD63-E, as N01 and the Bill of Materials say. Only when the Block's name
 * starts with the Typical camera's maker; the stock camera stays "Camera".
 */
function paperName(document: PatchingRowsHost, device: Device, blockName: string): string {
  const typical = deviceTypical(document as never, device);
  const first = typical ? [...typical.parts].sort((a, b) => a.key - b.key)[0] : undefined;
  const maker = first?.maker.trim() ?? "";
  const part = deviceField(device, "model").trim() || first?.partNumber.trim() || "";
  return maker && part && blockName.startsWith(`${maker} `) ? `${maker} ${part}` : blockName;
}

function rowViewOf(device: Device, closet: string, document: PatchingRowsHost): PatchingRowView {
  const stencil = document.stencil;
  const block = stencil ? findBlock(stencil, device.blockId) : undefined;
  const series = block && stencil ? stencil.series.find((item) => item.id === block.seriesId)?.name ?? "" : "";
  const found = stencil && device.typical?.kind !== "tbd" ? deviceTypical(document as Parameters<typeof deviceTypical>[0], device) : null;
  // A paging head end is named by its lead part, as the AV schedule names it ("System Controller"), not the PA Block's
  // stock words "Paging adapter" (Rumson, hub job 145 gap 4).
  const lead = series === "PA" && found?.wiring?.leadPart ? found.wiring.parts.find((part) => part.id === found.wiring!.leadPart)?.label : undefined;
  const blockName = lead ?? (block ? paperName(document, device, blockPlainName(block, series)) : "");
  const typical = device.typical?.kind === "tbd" ? "TBD" : found ? typicalCode(found) : "";
  return {
    deviceId: device.id,
    tag: device.name,
    description: device.description,
    location: deviceField(device, "location") || (device.placement.kind === "unplaced" ? "Unplaced" : ""),
    room: deviceField(device, "location"),
    sheet: locationOfDevice(device),
    switch: device.patch.switch,
    switchPort: device.patch.switchPort,
    patchPanelPort: device.patch.patchPanelPort,
    vlan: device.patch.vlan,
    ip: device.patch.ip,
    subnetMask: device.patch.subnetMask,
    gateway: device.patch.gateway,
    mac: device.patch.mac,
    unplaced: device.placement.kind === "unplaced",
    ...(closet ? { closet } : {}),
    ...(blockName ? { blockName } : {}),
    ...(typical ? { typical } : {}),
  };
}

/**
 * A row for each of a Device's data cables after its first: the second jack of a two-jack outlet
 * lands on its own switch port (`device cable-port --n 2`), which the Device's row cannot hold.
 * Paper only: the row reads the run, and the Device's own row stays the one the grid and Excel edit.
 */
function jackRowsOf(document: PatchingRowsHost, row: PatchingRowView): PatchingRowView[] {
  const host = document as Partial<SlotHost>;
  if (!host.cableRuns || !host.cableTypes) return [];
  const links = host as SlotHost;
  const first = patchRunOf(links, row.deviceId);
  const data = runsOfDevice(links, row.deviceId).filter((run) => !run.cord && run.id !== first?.id && run.cableTypeId !== null && isDataType(links.cableTypes.find((type) => type.id === run.cableTypeId)));
  if (data.length === 0) return [];
  const order = (slot: string | undefined): number => Number(/#(\d+)$/.exec(slot ?? "")?.[1] ?? 0);
  return data
    .sort((a, b) => order(a.slot) - order(b.slot) || (a.slot ?? "").localeCompare(b.slot ?? ""))
    .map((run, at) => {
      const port = portViewOfEnd(links, run.b);
      return {
        ...row,
        switch: port.switch,
        switchPort: port.switchPort,
        patchPanelPort: port.patchPanelPort,
        vlan: "",
        ip: "",
        subnetMask: "",
        gateway: "",
        mac: "",
        jack: at + 2,
      };
    });
}

/** A Device's row and then a row for each further jack. */
function deviceLines(document: PatchingRowsHost, device: Device, closet: string): PatchingLine[] {
  const row = rowViewOf(device, closet, document);
  return [row, ...jackRowsOf(document, row)].map((one) => ({ kind: "row" as const, row: one }));
}

export function patchingRowsOf(document: PatchingRowsHost): PatchingRowView[] {
  return patchingDeviceGroups(document).flatMap((group) => group.devices.map((device) => rowViewOf(device, group.closet ?? group.heading, document)));
}

/** Every printed line: each closet's heading then its rows, or just the rows with one closet or none. */
export function patchingLinesOf(document: PatchingRowsHost): PatchingLine[] {
  const gear = preampPatchingRows(document);
  return patchingDeviceGroups(document).flatMap((group) => [
    ...(group.heading ? [{ kind: "band" as const, heading: group.heading }] : []),
    ...group.devices.flatMap((device) => deviceLines(document, device, group.closet ?? group.heading)),
    // The pre-amp sits under its amplifier's closet: it was missing from the Patching Schedule (blind test 4, job 04 round 3 bug 1).
    ...gear.filter((one) => group.devices.some((device) => device.id === one.ampId)).map((one) => ({ kind: "row" as const, row: one.row(group.closet ?? group.heading) })),
  ]);
}

/** The pre-amps' rows (preamp-ports.ts): its tag, its amplifier's Location and Page, and its own switch port. */
function preampPatchingRows(document: PatchingRowsHost): { ampId: string; row: (closet: string) => PatchingRowView }[] {
  const host = document as Partial<SlotHost>;
  if (!host.cableRuns || !host.cableTypes) return [];
  return preampLandings(document as never).flatMap(({ amp, end, run, switchName, port }) => {
    if (!amp || !end) return [];
    const row = (closet: string): PatchingRowView => {
      // The amplifier's Typical is not the pre-amp's: the row names none.
      const { typical: _typical, ...like } = rowViewOf(amp, closet, document);
      return { ...like, deviceId: "", tag: run.tag, description: "", blockName: PREAMP_WORDS, switch: switchName, switchPort: port, patchPanelPort: "", vlan: "", ip: "", subnetMask: "", gateway: "", mac: "", gear: true };
    };
    return [{ ampId: amp.id, row }];
  });
}

/** The pre-amp's words on the Patching Schedule, as the Bill of Materials names the NQ-P0100. */
export const PREAMP_WORDS = "Nyquist Matrix Mixer Preamp (NQ-P0100)";

export function snapshotPatching(document: PatchingRowsHost, rooms?: AutoRooms, held?: ReadonlyMap<string, Partial<PatchingCopyRow>>): PatchingCopyRow[] {
  const byId = new Map(document.devices.map((device) => [device.id, device]));
  return patchingRowsOf(document).map((row) => ({
    ...autoLocationOf(byId.get(row.deviceId)!, rooms),
    tag: row.tag,
    description: row.description,
    switch: row.switch,
    switchPort: row.switchPort,
    patchPanelPort: row.patchPanelPort,
    vlan: row.vlan,
    ip: row.ip,
    subnetMask: row.subnetMask,
    gateway: row.gateway,
    mac: row.mac,
    ...(row.room ? { location: row.room } : {}),
    // Where Plot kept its own value, the copy is the file's cell: the same file read again still loses to Plot.
    ...held?.get(row.deviceId),
  }));
}

export function patchingSheetSizes(count: number): number[] {
  if (count <= 0) {
    return [0];
  }
  if (count <= PATCHING_DEFAULT_ROWS) {
    return [count];
  }
  const full = Math.floor(count / PATCHING_DEFAULT_ROWS);
  const rem = count % PATCHING_DEFAULT_ROWS;
  if (rem === 0) {
    return Array.from({ length: full }, () => PATCHING_DEFAULT_ROWS);
  }
  if (rem <= PATCHING_LEFTOVER_MAX) {
    const sheets = Array.from({ length: full }, () => PATCHING_DEFAULT_ROWS);
    let left = rem;
    for (let i = sheets.length - 1; i >= 0 && left > 0; i -= 1) {
      const room = PATCHING_MAX_ROWS - (sheets[i] ?? 0);
      const take = Math.min(room, left);
      sheets[i] = (sheets[i] ?? 0) + take;
      left -= take;
    }
    if (left === 0) {
      return sheets;
    }
  }
  return [...Array.from({ length: full }, () => PATCHING_DEFAULT_ROWS), rem];
}

export function patchingTypePt(rowCount: number, style: PatchingTableStyle = DEFAULT_PATCHING_TABLE_STYLE): number {
  return tightenPatchingTableStyle(style, rowCount).typePt;
}

export function patchingRowHeights(
  layout: PatchingSheetLayout,
  rowCount: number,
  boxH: number,
): { readonly headerH: number; readonly dataH: number } {
  // Rows keep their set height and the table stops where the rows stop; it
  // never stretches a short list to fill the Arch D page. A row is never
  // shorter than its text plus padding.
  const text = layout.typePt / 72 + layout.cellPaddingIn * 2;
  const dataH = Math.max(layout.rowHeightIn, text);
  const headerH = Math.max(Math.min(dataH, 0.42), text);
  void rowCount;
  void boxH;
  return { headerH, dataH };
}

/** Baseline that centers one line of `typePt` text in a row `rowH` tall. */
export function patchingBaselineIn(top: number, rowH: number, typePt: number): number {
  return top + rowH / 2 + (typePt / 72) * 0.35;
}

export function patchingLayoutFor(
  sheet: Sheet,
  rowCount: number,
  style: PatchingTableStyle = DEFAULT_PATCHING_TABLE_STYLE,
): PatchingSheetLayout {
  const box = viewportBoxInches(sheet);
  const tightened = tightenPatchingTableStyle(style, rowCount);
  const lines = Math.max(1, rowCount + 1);
  const available = Math.max(1, box.h - tightened.marginIn * 2 - tightened.headerIn - tightened.footerIn);
  const needed = tightened.rowHeightIn * lines;
  const fitted = needed > available ? mixPatchingTableStyle(tightened, PATCHING_TABLE_STYLE_FLOOR, 1) : tightened;
  const fitAvailable = Math.max(1, box.h - fitted.marginIn * 2 - fitted.headerIn - fitted.footerIn);
  const setRow = Math.min(fitted.rowHeightIn, fitAvailable / lines);
  // The page is for the installer on a ladder (critique 3, finding 9): a sheet
  // of rows fills the Viewport the way the spec's 21-row sheet does, rows and
  // type growing together (up to PATCHING_GROWN_ROW_IN and PATCHING_GROWN_TYPE_PT)
  // so a blank cell is big enough to write in on site. Never smaller than set.
  const grownRow = Math.min(PATCHING_GROWN_ROW_IN, fitAvailable / Math.max(lines, PATCHING_DEFAULT_ROWS + 1));
  const rowHeightIn = Math.max(setRow, Math.min(grownRow, fitAvailable / lines));
  const typePt = Math.max(fitted.typePt, Math.min(PATCHING_GROWN_TYPE_PT, Math.round(rowHeightIn * 72 * 0.3 * 2) / 2));
  return {
    rowCount,
    typePt,
    rowHeightIn,
    cellPaddingIn: fitted.cellPaddingIn,
    marginIn: fitted.marginIn,
    headerIn: fitted.headerIn,
    footerIn: fitted.footerIn,
  };
}

/**
 * The lines each Patching Sheet prints. A heading counts as a line. A
 * heading never ends a page alone, and a page that opens partway through a
 * closet repeats that closet's heading first.
 */
export function patchingPagesOf(document: PatchingRowsHost): PatchingLine[][] {
  // "Print in this order" sorts the rows inside each closet (patching-print.ts).
  const lines = sortPatchingLines(patchingLinesOf(document), document);
  const sizes = patchingSheetSizes(lines.length);
  const pages: PatchingLine[][] = [];
  let start = 0;
  let heading = "";
  sizes.forEach((size, index) => {
    let page = lines.slice(start, start + size);
    start += size;
    if (heading && page[0]?.kind === "row") page = [{ kind: "band", heading }, ...page];
    for (const line of page) if (line.kind === "band") heading = line.heading;
    if (page.at(-1)?.kind === "band" && index < sizes.length - 1) page = page.slice(0, -1);
    pages.push(page);
  });
  return pages;
}

export function linesOnPatchingSheet(document: PatchingRowsHost, sheetIndex: number): PatchingLine[] {
  return patchingPagesOf(document)[sheetIndex] ?? [];
}

export function rowsOnPatchingSheet(document: PatchingRowsHost, sheetIndex: number): PatchingRowView[] {
  return linesOnPatchingSheet(document, sheetIndex).flatMap((line) => (line.kind === "row" ? [line.row] : []));
}

function makePatchingSheet(input: { id: string; name: string; projectName: string; titleFrom?: TitleBlock }): Sheet {
  return {
    id: input.id,
    name: input.name,
    kind: "schedule",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(
      emptyTitleBlock({ projectName: input.projectName, drawingTitle: input.name, template: EDC_ARCH_D_TEMPLATE }),
      input.titleFrom,
    ),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
}

/** The Patching Schedule's pages by what they show: "schedule:patching:2" is its second page (slice 12). */
export function patchingWants(input: PatchingRowsHost): PageWant[] {
  const sizes = patchingSheetSizes(patchingLinesOf(input).length);
  return sizes.map((_size, index) => ({
    recipe: "schedule",
    key: `${PATCHING_KEY_PREFIX}${index + 1}`,
    title: sizes.length === 1 ? PATCHING_TITLE : `${PATCHING_TITLE} ${index + 1} of ${sizes.length}`,
  }));
}

/** True when the job prints a Patching Schedule: it has a row, or its Sheets are already in the set, and he has not taken it off. */
export function patchingInSet(input: PatchingRowsHost & { readonly sections: readonly PatchingSection[]; readonly schedulesOff?: readonly string[] }): boolean {
  if ((input.schedulesOff ?? []).includes("patching")) return false;
  // It rode a page he detached: those Shapes print it now, so Plot draws it nowhere else (issue 846).
  if (input.sections.some((section) => section.sheets.some((sheet) => (sheet.detachedFrom?.riders ?? []).includes("patching")))) return false;
  return input.sections.some((section) => section.sheets.some(isPatchingSheet)) || patchingLinesOf(input).length > 0;
}

/**
 * The Patching Schedule as a recipe (slice 12): its pages in Section D,
 * known by key, numbered by the Section's one rule (D01, D02 after his own
 * Sheets), each keeping his notes and typed title through a reflow. `on`
 * false takes the pages off (a page with his work stays as a plain Sheet).
 */
export function buildPatchingScheduleOn(input: Omit<PatchingGroupHost, "sections"> & {
  sections: readonly PatchingSection[];
  devices: readonly Device[];
  stencil: Stencil;
  projectName: string;
}, on = true): PatchingSection[] {
  const wants = on ? patchingWants(input) : [];
  const titleFrom = titleSourceSheet(input)?.titleBlock;
  // An old page with its PS number keeps its place among the pages: match it by key first.
  const legacy = (sheet: Sheet): Sheet => (sheet.generated || !isPatchingSheet(sheet) ? sheet : { ...sheet, generated: { recipe: "schedule", key: `${PATCHING_KEY_PREFIX}${(patchingSheetIndex(sheet.id) ?? 0) + 1}`, title: sheet.titleBlock.drawingTitle } });
  const sections = input.sections.map((section) => {
    if (section.letter !== PATCHING_SECTION) {
      return section.sheets.some(isPatchingSheet) ? { ...section, sheets: section.sheets.filter((sheet) => !isPatchingSheet(sheet)) } : section;
    }
    if (wants.length === 0 && !section.sheets.some(isPatchingSheet)) return section;
    const sheets = reconcilePages({ letter: section.letter, sheets: section.sheets.map(legacy) }, {
      wants,
      owns: isPatchingSheet,
      make: (want, id, existing) => {
        if (!existing) return { ...makePatchingSheet({ id, name: want.title, projectName: input.projectName, ...(titleFrom ? { titleFrom } : {}) }), generated: want };
        // Review 8: a title Plot wrote follows the count ("1 of 3"); one he typed stays.
        return refreshPage(existing, id, want, (title) => new RegExp(`^${PATCHING_TITLE}( \\d+ of \\d+)?$`).test(title));
      },
    });
    if (!sheets) return section;
    return { ...section, title: section.title || PATCHING_SECTION_TITLE, sheets };
  });
  return keptList(input.sections, sections);
}

function normalizeTag(value: string): string {
  return value.trim();
}

/** A column by its heading; an old file's heading reads as its new one ("Sheet" is the Page column). */
function headerIndex(headers: readonly string[], name: string): number {
  return headers.findIndex((header) => sameHeading(header, name));
}

function cellOf(cells: readonly string[], index: number): string {
  return index >= 0 ? (cells[index] ?? "") : "";
}

export function parsePatchingRows(rows: readonly PatchingExcelRow[]): PatchingExcelRow[] {
  const parsed: PatchingExcelRow[] = [];
  for (const row of rows) {
    const tag = normalizeTag(row.tag);
    // A blank Tag on a row that holds something stays, so Apply can list it (bughunt 31).
    if (tag.length === 0 && untaggedPatchingRows([row]).length === 0) {
      continue;
    }

    parsed.push({
      ...(row.missing && row.missing.length > 0 ? { missing: row.missing } : {}),
      ...(row.wroteFor ? { wroteFor: row.wroteFor } : {}),
      tag,
      description: row.description,
      ...(row.location === undefined ? {} : { location: row.location.trim() }),
      switch: row.switch.trim(),
      switchPort: row.switchPort.trim(),
      patchPanelPort: row.patchPanelPort.trim(),
      vlan: row.vlan.trim(),
      ip: row.ip.trim(),
      subnetMask: row.subnetMask.trim(),
      gateway: row.gateway.trim(),
      mac: row.mac.trim(),
    });
  }
  return parsed;
}

export function parsePatchingTable(rows: readonly (readonly string[])[]): PatchingExcelRow[] {
  if (rows.length === 0) {
    return [];
  }
  const headers = rows[0] ?? [];
  const joined = headers.map((header) => header.trim().toLowerCase()).join(" ");
  for (const forbidden of FORBIDDEN_PATCHING_HEADERS) {
    if (headerIndex(headers, forbidden) >= 0 || joined.includes(forbidden)) {
      throw new Error("The Patching Schedule has no place for passwords, licenses, BACnet or servers");
    }
  }
  const tagAt = headerIndex(headers, "Tag");
  if (tagAt < 0) {
    throw new Error("Plot can't find a Tag column. Keep the header row with the rows.");
  }
  const parsed: PatchingExcelRow[] = [];
  const locationAt = headerIndex(headers, "Location");
  const FIELD_HEADERS: { readonly [Field in PatchingField]: string } = {
    description: "Description", switch: "Switch", switchPort: "Switch port", patchPanelPort: "Patch-panel port",
    vlan: "VLAN", ip: "IP", subnetMask: "Subnet mask", gateway: "Gateway", mac: "MAC",
  };
  const missing = PATCHING_FIELDS.filter((field) => headerIndex(headers, FIELD_HEADERS[field]) < 0);
  // Plot's own export (it has a Page column, "Sheet" before) heads each closet's
  // rows with a row that fills only Tag; that row is not a Device.
  const exported = headerIndex(headers, "Page") >= 0;
  for (const cells of rows.slice(1)) {
    if (exported && isHeadingRow(cells, tagAt)) continue;
    parsed.push({
      ...(missing.length > 0 ? { missing } : {}),
      tag: cellOf(cells, tagAt),
      description: cellOf(cells, headerIndex(headers, "Description")),
      ...(locationAt >= 0 ? { location: cellOf(cells, locationAt) } : {}),
      switch: cellOf(cells, headerIndex(headers, "Switch")),
      switchPort: cellOf(cells, headerIndex(headers, "Switch port")),
      patchPanelPort: cellOf(cells, headerIndex(headers, "Patch-panel port")),
      vlan: cellOf(cells, headerIndex(headers, "VLAN")),
      ip: cellOf(cells, headerIndex(headers, "IP")),
      subnetMask: cellOf(cells, headerIndex(headers, "Subnet mask")),
      gateway: cellOf(cells, headerIndex(headers, "Gateway")),
      mac: cellOf(cells, headerIndex(headers, "MAC")),
    });
  }
  return parsePatchingRows(parsed);
}

/** Pasted or `.csv` text: tabs when any line has one, else commas; Papa reads the quotes. */
export function parsePatchingTsv(text: string): PatchingExcelRow[] {
  if (text.trim().length === 0) {
    return [];
  }
  return parsePatchingTable(parseDelimited(text));
}

/** Excel's columns: the printed ones plus the Sheet, so Location can be the room. */
export const PATCHING_XLSX_HEADERS = ["Tag", "Description", "Page", "Location", ...PATCHING_HEADERS.slice(3)] as const;

/** A Device tag's shape: letters, then parts joined by dashes ("C-2-09", "SW-MDF"). */
const TAG_SHAPE = /^[A-Za-z][A-Za-z0-9]*(-[A-Za-z0-9]+)+$/;

/**
 * A closet heading in Excel: its own row, the label under Tag and every other cell blank. A row he
 * adds with only a tag ("C-2-09") is a new Device, not a heading: it was dropped with no word (bughunt 8).
 */
function isHeadingRow(cells: readonly string[], tagAt: number): boolean {
  return !TAG_SHAPE.test((cells[tagAt] ?? "").trim()) && cells.every((cell, index) => (index === tagAt ? cell.trim() !== "" : cell.trim() === ""));
}

/**
 * Excel's rows: the header, then each closet's heading on a row of its own
 * (under Tag) and its rows. The columns follow the job's print order, the
 * ones that do not print after them, and Sheet just before Location; the
 * rows follow "Print in this order" (patching-print.ts). The export matches the grid. The job workbook keeps the printed Description.
 */
export function patchingTableOf(document: PatchingRowsHost, cells: "shown" | "typed" | "grid" = "shown"): string[][] {
  const keys: (PatchingPrintKey | "sheet" | "cable" | "typical")[] = patchingExcelKeys(document).flatMap((key) => (key === "location" ? ["sheet" as const, key] : [key]));
  if (cells === "grid") keys.push("cable", "typical");
  const { cableTypes = [], typicals = [] } = document as Partial<SlotHost & Pick<PlotDocument, "typicals">>;
  const devices = new Map(document.devices.map((device) => [device.id, device]));
  const headers = keys.map((key) => key === "cable" ? "Cable" : key === "typical" ? "Typical" : PATCHING_XLSX_HEADERS[XLSX_KEYS.indexOf(key)]!);
  const tagAt = keys.indexOf("tag");
  return [
    headers,
    // A further jack's row is paper only: Excel keeps one row a tag, so a round trip edits the Device.
    ...sortPatchingLines(patchingLinesOf(document).filter((line) => line.kind === "band" || line.row.jack === undefined), document).map((line) =>
      line.kind === "band" ? keys.map((_key, at) => (at === tagAt ? line.heading : "")) : keys.map((key) => {
        const row = line.row;
        const device = devices.get(row.deviceId);
        if (key === "cable") return row.gear ? "A1" : cableSpecText(device?.cable, cableTypes);
        if (key === "typical") return typicalSlotText(device?.typical, typicals);
        if (key === "description" && (cells === "shown" || (cells === "grid" && row.gear)) && !row.description.trim()) return row.blockName ?? "";
        return key === "location" ? row.room : row[key];
      }),
    ),
  ];
}

/** PATCHING_XLSX_HEADERS' keys, in its order. */
const XLSX_KEYS = ["tag", "description", "sheet", "location", "switch", "switchPort", "patchPanelPort", "vlan", "ip", "subnetMask", "gateway", "mac"] as const;

/** An Excel Description that is only the Device's Block name is the one Plot wrote for a blank: nothing typed. */
function blockNameAsBlank<R extends { description: string }>(row: R, device: Device, document: PatchingRowsHost): R {
  const words = row.description.trim();
  return words && words === rowViewOf(device, "", document).blockName ? { ...row, description: "" } : row;
}

export function serializePatchingTsv(document: PatchingRowsHost): string {
  return toTsv(patchingTableOf(document, "grid"));
}

export function serializePatchingXlsx(document: PatchingRowsHost): Uint8Array {
  return writeXlsxSheet({ sheetName: PATCHING_TITLE, rows: patchingTableOf(document, "grid") });
}

export async function parsePatchingXlsx(bytes: Uint8Array): Promise<PatchingExcelRow[]> {
  return parsePatchingTable(await readXlsxSheet(bytes));
}

export function patchingXlsxPathFor(pltPath: string): string {
  const trimmed = pltPath.endsWith(".plt") ? pltPath.slice(0, -4) : pltPath;
  return `${trimmed} Patching Schedule.xlsx`;
}

function baselineOf(copies: readonly PatchingCopyRow[], tag: string): PatchingCopyRow {
  return (
    copies.find((row) => row.tag === tag) ?? {
      tag,
      description: "",
      switch: "",
      switchPort: "",
      patchPanelPort: "",
      vlan: "",
      ip: "",
      subnetMask: "",
      gateway: "",
      mac: "",
    }
  );
}

function fieldValue(source: {
  description: string;
  switch: string;
  switchPort: string;
  patchPanelPort: string;
  vlan: string;
  ip: string;
  subnetMask: string;
  gateway: string;
  mac: string;
}, field: PatchingField): string {
  return source[field];
}

function withField<T extends { description: string } & DevicePatch>(row: T, field: PatchingField, value: string): T {
  if (field === "description") {
    return { ...row, description: value };
  }
  return { ...row, [field]: value };
}

function patchFrom(next: { description: string } & DevicePatch): DevicePatch {
  return {
    switch: next.switch,
    switchPort: next.switchPort,
    patchPanelPort: next.patchPanelPort,
    vlan: next.vlan,
    ip: next.ip,
    subnetMask: next.subnetMask,
    gateway: next.gateway,
    mac: next.mac,
  };
}

function resolutionFor(
  resolutions: readonly PatchingClashResolution[],
  tag: string,
  field: PatchingField | "location",
): PatchingClashChoice | undefined {
  return resolutions.find((item) => item.tag === tag && item.field === field)?.choice;
}

function categoryLabel(stencil: Stencil, device: Device): string {
  const block = findBlock(stencil, device.blockId);
  const category = block?.categoryId ? findCategory(stencil, block.categoryId) : undefined;
  return category?.name.replace(/s$/, "") ?? block?.name ?? "other";
}

/**
 * The IP Block a new tag names by its prefix (`SW-1-01` is a Switch), if any. Given the job's Devices,
 * it is the Block this job uses most among the IP Blocks that tag the same way, so a row added in Excel
 * to an all-Verkada job comes in as the job's Verkada camera, not the stock Axis "C" (bughunt 8, left
 * item 3). With no Device of that prefix in the job, the stock Block.
 */
export function ipBlockForTag(stencil: Stencil, tag: string, devices: readonly Device[] = []): Block | undefined {
  const stock = stockIpBlockForTag(stencil, tag);
  if (!stock) return undefined;
  const kin = stencil.blocks.filter((block) => block.seriesId === stock.seriesId && isIpBlock(stencil, block));
  const uses = new Map<string, number>();
  for (const device of devices) {
    if (kin.some((block) => block.id === device.blockId)) uses.set(device.blockId, (uses.get(device.blockId) ?? 0) + 1);
  }
  const top = Math.max(0, ...uses.values());
  if (top === 0 || (uses.get(stock.id) ?? 0) === top) return stock;
  return kin.find((block) => uses.get(block.id) === top) ?? stock;
}

function stockIpBlockForTag(stencil: Stencil, tag: string): Block | undefined {
  const ip = stencil.blocks.filter((block) => isIpBlock(stencil, block));
  const byName = ip.slice().sort((a, b) => b.name.length - a.name.length);
  for (const block of byName) {
    if (tag === block.name || tag.startsWith(`${block.name}-`)) {
      return block;
    }
  }
  const series = stencil.series
    .filter((item) => ip.some((block) => block.seriesId === item.id))
    .sort((a, b) => b.name.length - a.name.length);
  for (const item of series) {
    if (tag === item.name || tag.startsWith(`${item.name}-`)) {
      return ip.find((block) => block.seriesId === item.id);
    }
  }
  return undefined;
}

/** Each tag's Device in the job's Excel as Plot wrote it: tag to Device id, for the rows he can't renumber. */
export function patchingExcelIdsOf(document: Pick<PatchingRowsHost, "devices">, table: readonly (readonly string[])[]): Record<string, string> {
  const at = (table[0] ?? []).findIndex((header) => header.trim().toLowerCase() === "tag");
  const byName = new Map(document.devices.map((device) => [device.name, device.id]));
  const ids: Record<string, string> = {};
  for (const cells of table.slice(1)) {
    const tag = (cells[at] ?? "").trim();
    const id = byName.get(tag);
    if (id) ids[tag] = id;
  }
  return ids;
}

/** The job's Excel rows, each marked with the Device Plot wrote its tag for. */
export function withWroteFor(rows: readonly PatchingExcelRow[], ids: Readonly<Record<string, string>> | null | undefined): PatchingExcelRow[] {
  if (!ids) return [...rows];
  return rows.map((row) => {
    const id = Object.hasOwn(ids, row.tag.trim()) ? ids[row.tag.trim()] : undefined;
    return id ? { ...row, wroteFor: id } : row;
  });
}

/**
 * Rows the job's Excel holds under the tags Plot wrote, carried to each Device's tag now (bughunt 30).
 * Deleting C-1-02 closes the gap, so C-1-03 is C-1-02; an IP typed on Excel's C-1-03 row went to the
 * camera that is C-1-03 now. A row whose Device was deleted since is listed, not added back.
 */
function retagPatchingRows(rows: readonly PatchingExcelRow[], devices: readonly Device[]): { rows: PatchingExcelRow[]; skipped: SkippedRow[]; excelTag: Map<string, string> } {
  const excelTag = new Map<string, string>();
  const byId = new Map(devices.map((device) => [device.id, device]));
  const skipped: SkippedRow[] = [];
  const out: PatchingExcelRow[] = [];
  for (const row of rows) {
    if (!row.wroteFor) {
      out.push(row);
      continue;
    }
    const device = byId.get(row.wroteFor);
    if (!device) {
      skipped.push({ tag: row.tag, reason: "deleted", why: "You deleted this Block in Plot after Plot wrote this file." });
      continue;
    }
    if (device.name !== row.tag) excelTag.set(device.name, row.tag);
    out.push(device.name === row.tag ? row : { ...row, tag: device.name });
  }
  return { rows: out, skipped, excelTag };
}

/**
 * Rows with a blank Tag that hold something: an IP typed on such a row was dropped without a word
 * (bughunt 30, left item 1). Each is listed by what it holds, so he can find it in Excel.
 */
function untaggedPatchingRows(rows: readonly PatchingExcelRow[]): SkippedRow[] {
  const why = "This row has no tag, so Plot can't tell which Block it is.";
  const order: readonly PatchingField[] = ["ip", "mac", "description", "switch", "switchPort", "patchPanelPort", "vlan", "subnetMask", "gateway"];
  return rows.flatMap((row) => {
    if (normalizeTag(row.tag) !== "") return [];
    const field = order.find((key) => row[key].trim() !== "");
    const location = (row.location ?? "").trim();
    if (!field && !location) return [];
    const holds = field ? `Its ${PATCHING_FIELD_LABEL[field]} is ${row[field].trim()}.` : `Its Location is ${location}.`;
    return [{ tag: "No tag", reason: "no-tag" as const, why: `${why} ${holds}` }];
  });
}

/**
 * Apply an Excel Patching Schedule by Tag. Survey's rules: every matching row
 * applies by the three-way rule, a new tag becomes an Unplaced Device when its
 * prefix names an IP Block (or the review step picked one), and a row Plot
 * cannot place is listed in `report.skipped`. Only a same-cell clash stops.
 */
export function applyPatchingExcelOn(input: {
  document: PatchingHost;
  rows: readonly PatchingExcelRow[];
  resolutions?: readonly PatchingClashResolution[];
  blocks?: BlockChoices;
  /** The room the plan gives each Device: a Location equal to it stays automatic. */
  rooms?: AutoRooms;
  /** The job's Excel as Plot last wrote it (plot-store.ts): the base copy for its rows, ahead of the last export. */
  baseline?: readonly PatchingCopyRow[];
}): { devices: Device[]; copies: readonly PatchingCopyRow[]; report: ImportReport } {
  const { stencil } = input.document;
  // The pre-amp's row is Plot's own closet gear, no Device: an import leaves it alone, as it does a closet heading.
  const gear = new Set(preampLandings(input.document as never).map((landing) => landing.run.tag.toUpperCase()));
  const retagged = retagPatchingRows(parsePatchingRows(input.rows).filter((row) => row.tag !== "" && !gear.has(row.tag.trim().toUpperCase())), input.document.devices);
  const unique = firstRowPerTag(matchTagCase(retagged.rows, input.document.devices.map((device) => device.name)));
  const skipped: SkippedRow[] = [...untaggedPatchingRows(input.rows), ...retagged.skipped, ...unique.skipped];
  // The workbook Plot wrote is newer than any export: its cells win for the tags it holds (bughunt nov17).
  const written = new Set((input.baseline ?? []).map((row) => row.tag));
  const copies = [...(input.baseline ?? []), ...input.document.scheduleCopies.patching.filter((row) => !written.has(row.tag))];
  const byTag = new Map(input.document.devices.map((device) => [device.name, device]));
  const clashes: PatchingClash[] = [];
  const resolutions = input.resolutions ?? [];
  const updates = new Map<string, Device>();
  /** Devices whose change shows: the ones the report names. */
  const seen = new Set<string>();
  /** By Device, the cells left in the file because Plot's value stayed. */
  const held = new Map<string, Partial<PatchingCopyRow>>();
  const created: Device[] = [];
  const added: { tag: string; block: string }[] = [];

  const shared = sharedTags(input.document.devices);
  for (const excelRow of unique.rows) {
    if (shared.has(excelRow.tag)) {
      skipped.push(sharedTagSkip(excelRow.tag));
      continue;
    }
    const existing = byTag.get(excelRow.tag);
    const row = existing ? blockNameAsBlank(excelRow, existing, input.document) : excelRow;
    if (!existing) {
      const picked = input.blocks?.[row.tag];
      const block = picked
        ? stencil.blocks.find((item) => item.id === picked && isIpBlock(stencil, item))
        : ipBlockForTag(stencil, row.tag, input.document.devices);
      if (!block) {
        skipped.push({ tag: row.tag, reason: "unknown-block", why: "No Block has this tag, and Plot can't tell its symbol from the prefix." });
        continue;
      }
      let device: Device = {
        ...createUnplacedFromExcel({ stencil, devices: [...input.document.devices, ...created], block, row }),
        patch: patchFrom(row),
      };
      device = withDeviceField(device, "location", row.location ?? "");
      created.push(device);
      added.push({ tag: device.name, block: block.name });
      byTag.set(device.name, device);
      continue;
    }
    if (!hasPatchingRow(stencil, existing)) {
      skipped.push({ tag: row.tag, reason: "wrong-kind", why: `This tag is a ${categoryLabel(stencil, existing).toLowerCase()} Block, which has no network row.` });
      continue;
    }

    const base = baselineOf(copies, retagged.excelTag.get(row.tag) ?? row.tag);
    const mine: { description: string } & DevicePatch = { description: existing.description, ...existing.patch };
    let next = { ...mine };
    let room = deviceField(existing, "location");
    const pick = (field: PatchingField | "location", baseValue: string, mineValue: string, excelValue: string): string | null => {
      const choice = resolutionFor(resolutions, row.tag, field);
      if (choice === "take-excel") return excelValue;
      const decision = choice === "keep-mine" ? "mine" : decideField(baseValue, mineValue, excelValue);
      if (decision === "mine") held.set(existing.id, { ...held.get(existing.id), [field]: excelValue, ...(field === "location" && !excelValue && row.location ? { autoLocation: row.location } : {}) });
      if (decision === "excel") return excelValue;
      if (decision === "clash") clashes.push({ tag: row.tag, field, mine: mineValue, excel: excelValue });
      return null;
    };
    for (const field of PATCHING_FIELDS) {
      if (row.missing?.includes(field)) continue;
      const taken = pick(field, fieldValue(base, field), fieldValue(mine, field), fieldValue(row, field));
      if (taken !== null) next = withField(next, field, taken);
    }
    // An old export wrote the Sheet id under Location; that is not a room.
    const excelRoom = row.location === undefined || row.location === locationOfDevice(existing) || (existing.placement.kind === "placed" && row.location === existing.placement.sheetId) ? null : excelLocation(row.location, existing.id, input.rooms, base.autoLocation);
    if (excelRoom !== null) {
      const taken = pick("location", base.location ?? "", room, excelRoom);
      if (taken !== null) room = taken;
    }

    let updated: Device = { ...existing, description: next.description, patch: patchFrom(next) };
    updated = withDeviceField(updated, "location", room);
    // By value: setting the location field again reorders the Device's keys, and every ACP and AMP read
    // "Updated" with nothing changed (bughunt 8).
    const samePatch = (Object.keys(updated.patch) as (keyof DevicePatch)[]).every((key) => updated.patch[key] === existing.patch[key]);
    if (!samePatch || updated.description !== existing.description || deviceField(updated, "location") !== deviceField(existing, "location")) {
      updates.set(existing.id, updated);
      // A typed room the plan names too comes back automatic and reads no different, as on the other schedules (schedule.ts).
      const was = deviceField(existing, "location");
      if (!samePatch || updated.description !== existing.description || deviceField(updated, "location") !== "" || was !== input.rooms?.[existing.id]) seen.add(existing.id);
    }
  }

  if (clashes.length > 0) {
    throw new PatchingClashError(clashes);
  }

  const devices = [...input.document.devices.map((device) => updates.get(device.id) ?? device), ...created];
  return {
    devices,
    copies: snapshotPatching({ ...input.document, devices }, input.rooms, held),
    report: {
      updated: input.document.devices.filter((device) => seen.has(device.id)).map((device) => device.name),
      added,
      skipped,
    },
  };
}

/**
 * A Device whose own cable list runs a CAT6 data line (A1), though its Block is no IP Block: a paging head end's
 * PA-01-01 to the school switch (Kent Place gap 5). It may name its switch and port, and then has a Patching row.
 */
function runsDataLine(document: { readonly cableTypes?: readonly { readonly id: string; readonly code: string }[] }, device: Device): boolean {
  if (device.cable?.kind !== "list" || !document.cableTypes) return false;
  return device.cable.items.some((item) => /^A\d$/i.test(document.cableTypes!.find((type) => type.id === item.cableTypeId)?.code ?? ""));
}

export function editPatchingFieldOn(input: {
  document: Pick<PatchingHost, "stencil" | "devices"> & { readonly cableTypes?: readonly { readonly id: string; readonly code: string }[] };
  deviceId: string;
  field: PatchingField;
  value: string;
}): Device[] {
  const device = input.document.devices.find((item) => item.id === input.deviceId);
  if (!device) {
    throw new Error("That Block is not in this Project");
  }
  if (!hasPatchingRow(input.document.stencil, device) && !isLensIpExpansion(input.document.devices, device) && !runsDataLine(input.document, device)) {
    throw new Error(`${device.name} is not an IP Block`);
  }
  if (input.field === "description") {
    return input.document.devices.map((item) =>
      item.id === device.id ? { ...item, description: input.value } : item,
    );
  }
  return input.document.devices.map((item) =>
    item.id === device.id
      ? { ...item, patch: { ...item.patch, [input.field]: input.value } }
      : item,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCopyRow(value: unknown): PatchingCopyRow {
  if (!isRecord(value)) {
    throw new Error("A saved Patching Schedule row is damaged.");
  }
  const patch = value.patch && isRecord(value.patch) ? value.patch : value;
  return {
    tag: typeof value.tag === "string" ? value.tag : "",
    description: typeof value.description === "string" ? value.description : "",
    switch: typeof patch.switch === "string" ? patch.switch : "",
    switchPort: typeof patch.switchPort === "string" ? patch.switchPort : "",
    patchPanelPort: typeof patch.patchPanelPort === "string" ? patch.patchPanelPort : "",
    vlan: typeof patch.vlan === "string" ? patch.vlan : "",
    ip: typeof patch.ip === "string" ? patch.ip : "",
    subnetMask: typeof patch.subnetMask === "string" ? patch.subnetMask : "",
    gateway: typeof patch.gateway === "string" ? patch.gateway : "",
    mac: typeof patch.mac === "string" ? patch.mac : "",
    ...(typeof value.location === "string" && value.location ? { location: value.location } : {}),
    ...(typeof value.autoLocation === "string" && value.autoLocation ? { autoLocation: value.autoLocation } : {}),
  };
}

export function parsePatchingTableStyle(value: unknown): PatchingTableStyle {
  if (value === undefined || value === null) {
    return DEFAULT_PATCHING_TABLE_STYLE;
  }
  if (!isRecord(value)) {
    throw new Error("The Patching Schedule's table style is damaged.");
  }
  return clampPatchingTableStyle({
    typePt: typeof value.typePt === "number" ? value.typePt : DEFAULT_PATCHING_TABLE_STYLE.typePt,
    rowHeightIn: typeof value.rowHeightIn === "number" ? value.rowHeightIn : DEFAULT_PATCHING_TABLE_STYLE.rowHeightIn,
    cellPaddingIn:
      typeof value.cellPaddingIn === "number" ? value.cellPaddingIn : DEFAULT_PATCHING_TABLE_STYLE.cellPaddingIn,
    marginIn: typeof value.marginIn === "number" ? value.marginIn : DEFAULT_PATCHING_TABLE_STYLE.marginIn,
    headerIn: typeof value.headerIn === "number" ? value.headerIn : DEFAULT_PATCHING_TABLE_STYLE.headerIn,
    footerIn: typeof value.footerIn === "number" ? value.footerIn : DEFAULT_PATCHING_TABLE_STYLE.footerIn,
  });
}

export function parsePatchingCopies(value: unknown): PatchingCopyRow[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("The saved Patching Schedule rows are damaged.");
  }
  return value.map(parseCopyRow);
}

export { emptyDevicePatch };
