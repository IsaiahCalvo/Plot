import { deleteDeviceOn, type Device, type DeviceDeleteMode, type Stencil } from "./device.ts";
import { isPatchingSheet, PATCHING_SECTION } from "./patching.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";

/**
 * Delete a Sheet and move a Sheet, the two Sheet edits the Sheets panel and
 * the sheet tabs were missing. Both are one action, so each is one undo step,
 * and undo puts back every Device, Shape, note, Marker and View because the
 * history holds whole documents.
 *
 * The Drawing Number reads the Sheet's place in its Section (B01, B02, B03 in
 * the order the panel shows). After a move or a delete the Sections it touched
 * are renumbered, and every reference to a renumbered Sheet (a Device's
 * placement, the pick, the Sheet he last had open) follows it.
 */
export type SheetDeviceFate = "unplace" | "delete";

export type SheetAction =
  | { readonly type: "deleteSheet"; readonly sheetId: string; readonly devices: SheetDeviceFate }
  | { readonly type: "moveSheet"; readonly sheetId: string; readonly section: string; readonly index: number };

export const SHEET_ACTION_TYPES = ["deleteSheet", "moveSheet"] as const;

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

/** The parts of a Project these edits read and write. */
export type SheetHost = {
  readonly sections: readonly SectionLike[];
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly deviceDeleteMode: DeviceDeleteMode;
  readonly lastOpenSheetId: string | null;
};

export class SheetActionError extends Error {
  readonly name = "SheetActionError";
}

function sectionOf(host: SheetHost, sheetId: string): SectionLike {
  const section = host.sections.find((item) => item.sheets.some((sheet) => sheet.id === sheetId));
  if (!section) throw new SheetActionError(`Sheet ${sheetId} is not in this Project`);
  return section;
}

/** What goes with a Sheet if he deletes it: the dialog says so before he agrees. */
export function sheetDeleteFacts(host: Pick<SheetHost, "sections" | "devices">, sheetId: string): {
  devices: number; shapes: number; notes: number; markers: number; views: number; patching: number;
} {
  const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
  const patching = sheet && isPatchingSheet(sheet)
    ? host.sections.flatMap((section) => section.sheets).filter((item) => isPatchingSheet(item)).length
    : 0;
  return {
    devices: host.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId).length,
    shapes: sheet?.shapes.length ?? 0,
    notes: sheet?.notes?.notes.length ?? 0,
    markers: sheet?.markers.length ?? 0,
    views: sheet?.views.length ?? 0,
    patching,
  };
}

/** Section letter plus place, counting only the Sheets Plot numbers that way. */
function numberedId(letter: string, place: number): string {
  return `${letter}${place}`;
}

/**
 * The new id of every Sheet whose Drawing Number changes when the Sections are
 * read in their current order. An id that already reads right (B01 for B1) is
 * kept, so nothing churns that did not move.
 */
export function renumberPlan(sections: readonly SectionLike[], letters?: ReadonlySet<string>): Map<string, string> {
  const ids = new Map<string, string>();
  for (const section of sections) {
    if (letters && !letters.has(section.letter)) continue;
    let place = 0;
    for (const sheet of section.sheets) {
      if (isPatchingSheet(sheet)) continue;
      place += 1;
      const wanted = numberedId(section.letter, place);
      if (drawingNumber(sheet.id) !== drawingNumber(wanted)) ids.set(sheet.id, wanted);
    }
  }
  return ids;
}

const REF_KEYS = new Set(["sheetId", "lastOpenSheetId", "sourceSheetId", "targetSheetId", "tabMenuSheetId"]);

/** Every sheet reference in a value, rewritten through `ids`. Untouched branches keep their identity. */
function remap<T>(value: T, ids: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const out = remap(item, ids);
      if (out !== item) changed = true;
      return out;
    });
    return (changed ? next : value) as T;
  }
  if (!value || typeof value !== "object") return value;
  let changed = false;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    let next = item;
    if (REF_KEYS.has(key) && typeof item === "string" && ids.has(item)) next = ids.get(item)!;
    else if (item && typeof item === "object") next = remap(item, ids);
    if (next !== item) changed = true;
    out[key] = next;
  }
  return (changed ? out : value) as T;
}

/** A stock title ("Sheet B02") follows the new number; a title he typed stays. */
function renamedSheet(sheet: Sheet, id: string): Sheet {
  const stock = new Set([`Sheet ${sheet.id}`, `Sheet ${drawingNumber(sheet.id)}`]);
  const own = (value: string): string => (stock.has(value) ? `Sheet ${drawingNumber(id)}` : value);
  return { ...sheet, id, name: own(sheet.name), titleBlock: { ...sheet.titleBlock, drawingTitle: own(sheet.titleBlock.drawingTitle) } };
}

/** Apply a renumber plan to the whole host: Sheets, Devices, the last open Sheet. */
export function applyRenumber<H extends SheetHost>(host: H, ids: ReadonlyMap<string, string>): H {
  if (ids.size === 0) return host;
  const sections = host.sections.map((section) => ({
    ...section,
    sheets: section.sheets.map((sheet) => (ids.has(sheet.id) ? renamedSheet(sheet, ids.get(sheet.id)!) : sheet)),
  }));
  return remap({ ...host, sections }, ids) as H;
}

/**
 * Delete a Sheet. Its Devices become Unplaced (kept, back in the Unplaced
 * well) or are deleted with it, his choice. A Patching Schedule Sheet takes
 * the whole Patching Schedule off the Sheets, since its pages are one table;
 * the rows stay in the schedule and Put on Sheets brings the pages back.
 */
function deleteSheet<H extends SheetHost>(host: H, sheetId: string, fate: SheetDeviceFate): H {
  const section = sectionOf(host, sheetId);
  const sheet = section.sheets.find((item) => item.id === sheetId)!;
  const gone = new Set(isPatchingSheet(sheet)
    ? host.sections.flatMap((item) => item.sheets).filter((item) => isPatchingSheet(item)).map((item) => item.id)
    : [sheetId]);
  const onIt = (device: Device): boolean => device.placement.kind === "placed" && gone.has(device.placement.sheetId);
  let devices: Device[] = [...host.devices];
  if (fate === "delete") {
    for (const device of host.devices.filter(onIt)) {
      devices = deleteDeviceOn({ stencil: host.stencil, devices, deviceId: device.id, mode: host.deviceDeleteMode }).devices;
    }
  } else {
    devices = devices.map((device) => (onIt(device) ? { ...device, placement: { kind: "unplaced" as const } } : device));
  }
  const sections = host.sections.map((item) => ({ ...item, sheets: item.sheets.filter((one) => !gone.has(one.id)) }));
  const lastOpenSheetId = host.lastOpenSheetId && gone.has(host.lastOpenSheetId) ? null : host.lastOpenSheetId;
  const next = { ...host, sections, devices, lastOpenSheetId };
  return applyRenumber(next, renumberPlan(sections, new Set([section.letter])));
}

/**
 * Where a Sheet lands when he drops it at `index` in `letter`: Patching
 * Schedule Sheets stay a block at the end of their Section (Put on Sheets
 * rebuilds them there), so a plan Sheet dropped past them lands just before.
 */
export function clampMoveIndex(host: Pick<SheetHost, "sections">, sheetId: string, letter: string, index: number): number {
  const target = host.sections.find((item) => item.letter === letter);
  if (!target) return 0;
  const plain = target.sheets.filter((sheet) => sheet.id !== sheetId && !isPatchingSheet(sheet)).length;
  return Math.max(0, Math.min(Math.round(index), plain));
}

function moveSheet<H extends SheetHost>(host: H, sheetId: string, letter: string, index: number): H {
  const from = sectionOf(host, sheetId);
  const sheet = from.sheets.find((item) => item.id === sheetId)!;
  if (isPatchingSheet(sheet)) {
    throw new SheetActionError(`The Patching Schedule's Sheets stay together at the end of Section ${PATCHING_SECTION}`);
  }
  if (!host.sections.some((item) => item.letter === letter)) throw new SheetActionError(`Unknown Section: ${letter}`);
  const at = clampMoveIndex(host, sheetId, letter, index);
  const sections = host.sections.map((item) => {
    const kept = item.sheets.filter((one) => one.id !== sheetId);
    if (item.letter !== letter) return item.letter === from.letter ? { ...item, sheets: kept } : item;
    return { ...item, sheets: [...kept.slice(0, at), sheet, ...kept.slice(at)] };
  });
  const order = (list: readonly SectionLike[]): string => list.find((item) => item.letter === letter)!.sheets.map((one) => one.id).join(",");
  if (from.letter === letter && order(host.sections) === order(sections)) return host;
  return applyRenumber({ ...host, sections }, renumberPlan(sections, new Set([from.letter, letter])));
}

export function applySheetAction<H extends SheetHost>(host: H, action: SheetAction): H {
  switch (action.type) {
    case "deleteSheet":
      return deleteSheet(host, action.sheetId, action.devices);
    case "moveSheet":
      return moveSheet(host, action.sheetId, action.section, action.index);
  }
}

/**
 * The id a Sheet has after an action, so the desk stays on the Sheet he was
 * looking at when its Drawing Number changes. Null when it is gone. A
 * renumbered Sheet is a new object holding the same Shapes, so it is found
 * again by what it holds.
 */
export function sheetIdAfter(before: Pick<SheetHost, "sections">, after: Pick<SheetHost, "sections">, sheetId: string): string | null {
  const all = (host: Pick<SheetHost, "sections">): Sheet[] => host.sections.flatMap((item) => item.sheets);
  const was = all(before).find((sheet) => sheet.id === sheetId);
  if (!was) return null;
  const same = (a: Sheet, b: Sheet): boolean => a.shapes === b.shapes && a.viewport === b.viewport;
  const match = all(after).find((sheet) => same(sheet, was));
  if (match) return match.id;
  // Same id, but edited (new Shapes): still his Sheet, unless another Sheet was renumbered into it.
  const holder = all(after).find((sheet) => sheet.id === sheetId);
  if (!holder || all(before).some((sheet) => sheet !== was && same(sheet, holder))) return null;
  return sheetId;
}
