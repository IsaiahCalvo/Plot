import { deleteDeviceOn, type Device, type DeviceDeleteMode, type Stencil } from "./device.ts";
import { isPatchingSheet, PATCHING_SECTION } from "./patching.ts";
import { drawingNumber, holdsDevices, type Sheet } from "./sheet.ts";
import { isDetailSheet } from "./detail-sheets.ts";
import { isRiserSheet } from "./riser/riser-sheets.ts";
import { isSystemDiagramSheet } from "./system-page/diagram-sheets.ts";
import { isPhotoSheet } from "./photo-page/photo-sheets.ts";
import { isSetScheduleSheet, setScheduleKindOfSheet, setScheduleRiders } from "./set-schedules/sheets.ts";
import { generalNoteTexts } from "./general-notes.ts";
import { keepKeys, sheetKeys } from "./sheet-keys.ts";

/** Sheets Plot lays out itself: the Patching Schedule's, the set schedules' and the Typicals' detail Sheets. */
function isGeneratedSheet(sheet: Sheet): boolean {
  return isPatchingSheet(sheet) || isDetailSheet(sheet) || isRiserSheet(sheet) || isSystemDiagramSheet(sheet) || isPhotoSheet(sheet) || isSetScheduleSheet(sheet);
}

/**
 * Delete a Sheet and move a Sheet, the two Sheet edits the Sheets panel and
 * the sheet tabs were missing. Both are one action, so each is one undo step,
 * and undo puts back every Device, Shape, note, Marker and View because the
 * history holds whole documents.
 *
 * The Drawing Number is the Sheet's permanent id (spec story 27). Sheet in Set
 * and the issue order follow position; the Drawing Number does not. A move
 * within a Section keeps every id, a delete leaves a gap, and a Sheet moved to
 * another Section takes that Section's next free number. Renumbering by
 * position happens only when he asks for it (renumberSheets, one undo step),
 * and every reference to a renumbered Sheet (a Device's placement, the pick,
 * the Sheet he last had open) follows it.
 */
export type SheetDeviceFate = "unplace" | "delete";

export type SheetAction =
  | { readonly type: "deleteSheet"; readonly sheetId: string; readonly devices: SheetDeviceFate }
  | { readonly type: "moveSheet"; readonly sheetId: string; readonly section: string; readonly index: number }
  | { readonly type: "renumberSheets"; readonly section: string; readonly byFloor?: boolean };

export const SHEET_ACTION_TYPES = ["deleteSheet", "moveSheet", "renumberSheets"] as const;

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
  if (!section) throw new SheetActionError(`Page ${sheetId} is not in this Project`);
  return section;
}

const STOCK_NOTES = new Set(generalNoteTexts());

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
    // The three stock general notes every plan starts with are not his work, so
    // a blank Page never says "Its 3 keynotes go with it" (KAL-798).
    notes: (sheet?.notes?.notes ?? []).filter((note) => note.text.trim() !== "" && !STOCK_NOTES.has(note.text)).length,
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
 * The next free id in a Section: one past the highest number that Section's
 * letter already uses. Gaps a delete left stay gaps, so a new Sheet never
 * slides in between two he already numbered.
 */
export function nextFreeSheetId(sections: readonly SectionLike[], letter: string): string {
  let top = 0;
  for (const section of sections) {
    for (const sheet of section.sheets) {
      if (!sheet.id.startsWith(letter)) continue;
      const rest = sheet.id.slice(letter.length);
      if (/^[0-9]+$/.test(rest)) top = Math.max(top, Number(rest));
    }
  }
  return numberedId(letter, top + 1);
}

/**
 * The lowest free id in a Section, for a Sheet Plot makes itself (a riser or
 * system diagram): deleting C01 to C03 and adding the risers again gives C01
 * to C03, not C04 to C06 (CLI-E2E-2). A Sheet he adds keeps nextFreeSheetId.
 */
export function lowestFreeSheetId(sections: readonly SectionLike[], letter: string): string {
  const taken = new Set(sections.flatMap((section) => section.sheets.map((sheet) => drawingNumber(sheet.id))));
  for (let place = 1; ; place += 1) if (!taken.has(drawingNumber(numberedId(letter, place)))) return numberedId(letter, place);
}

/**
 * The new id of every Sheet whose Drawing Number changes when the Sections are
 * read in their current order (the explicit Renumber Sheets command). An id that already reads right (B01 for B1) is
 * kept, so nothing churns that did not move.
 */
export function renumberPlan(sections: readonly SectionLike[], letters?: ReadonlySet<string>): Map<string, string> {
  const ids = new Map<string, string>();
  for (const section of sections) {
    if (letters && !letters.has(section.letter)) continue;
    let place = 0;
    for (const sheet of section.sheets) {
      if (isGeneratedSheet(sheet)) continue;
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
    // An issue's Sheets follow a renumber, so its Drawing List X and title block row stay on the Sheet (slice 14).
    else if (key === "sheetIds" && Array.isArray(item) && item.some((one) => typeof one === "string" && ids.has(one))) next = item.map((one) => (typeof one === "string" && ids.has(one) ? ids.get(one)! : one));
    else if (item && typeof item === "object") next = remap(item, ids);
    if (next !== item) changed = true;
    out[key] = next;
  }
  return (changed ? out : value) as T;
}

/** A stock title ("Page B02", or "Sheet B02" from an older file) follows the new number; a title he typed stays. */
function renamedSheet(sheet: Sheet, id: string): Sheet {
  const stock = new Set(["Page", "Sheet"].flatMap((word) => [`${word} ${sheet.id}`, `${word} ${drawingNumber(sheet.id)}`]));
  const own = (value: string): string => (stock.has(value) ? `Page ${drawingNumber(id)}` : value);
  return { ...sheet, id, name: own(sheet.name), titleBlock: { ...sheet.titleBlock, drawingTitle: own(sheet.titleBlock.drawingTitle) } };
}

/** Apply a renumber plan to the whole host: Sheets, Devices, the last open Sheet. */
export function applyRenumber<H extends SheetHost>(host: H, ids: ReadonlyMap<string, string>): H {
  if (ids.size === 0) return host;
  const keyed = keepKeys(host.sections.flatMap((section) => section.sheets), ids, isGeneratedSheet);
  // A Section with no renumbered Sheet keeps its identity.
  const sections = host.sections.map((section) => (section.sheets.some((sheet) => ids.has(sheet.id)) ? {
    ...section,
    sheets: section.sheets.map((sheet) => (ids.has(sheet.id) ? renamedSheet(keyed(sheet), ids.get(sheet.id)!) : sheet)),
  } : section));
  return remap({ ...host, sections }, ids) as H;
}

/**
 * A match line that named a deleted Sheet names none, so its label reads
 * MATCH LINE and a new Sheet later given that number is not named by mistake.
 * A Hyperlink to it goes nowhere until he picks another Page, for the same reason.
 */
function dropMatchTargets(sheet: Sheet, gone: ReadonlySet<string>): Sheet {
  const named = (shape: Sheet["shapes"][number]): boolean =>
    shape.geom.kind === "matchline" && shape.geom.targetSheetId !== null && gone.has(shape.geom.targetSheetId);
  const linked = (shape: Sheet["shapes"][number]): boolean => shape.link !== undefined && shape.link.kind !== "url" && gone.has(shape.link.sheetId);
  if (!sheet.shapes.some((shape) => named(shape) || linked(shape))) return sheet;
  return { ...sheet, shapes: sheet.shapes.map((shape) => (linked(shape) ? { ...shape, link: { kind: "page" as const, sheetId: "" } } : named(shape) && shape.geom.kind === "matchline" ? { ...shape, geom: { ...shape.geom, targetSheetId: null } } : shape)) };
}

/**
 * Delete a Sheet. Its Devices become Unplaced (kept, back in the Unplaced
 * well) or are deleted with it, his choice. A Patching Schedule Sheet takes
 * the whole Patching Schedule off the Sheets, since its pages are one table;
 * the rows stay in the schedule and Put on Sheets brings the pages back.
 */
/**
 * Why a Sheet can't be deleted, or null. The desk asks this before its
 * "Delete C01?" question, so it never asks and then refuses (bughunt 12).
 */
export function sheetDeleteRefusal(sheet: Sheet): string | null {
  if (isRiserSheet(sheet)) return "Plot draws the riser from your closets and the Blocks placed on the plans. It goes only when the job has no closet or no placed Block.";
  if (isSystemDiagramSheet(sheet)) return "Plot draws the System Diagram from the Blocks on the job. To leave it out of the set, turn off Page in Set. To draw your own, use Detach.";
  if (isPhotoSheet(sheet)) return "Plot lays out the photo Pages from the Blocks' photos. To drop one, take the photos off its Blocks. To leave it out of the set, turn off Page in Set.";
  if (isDetailSheet(sheet)) return "Plot lays out Detail Pages from the Typicals in use. To drop one, unpin its Typical or take it off its Blocks.";
  return null;
}

function deleteSheet<H extends SheetHost>(host: H, sheetId: string, fate: SheetDeviceFate): H {
  const section = sectionOf(host, sheetId);
  const sheet = section.sheets.find((item) => item.id === sheetId)!;
  const refused = sheetDeleteRefusal(sheet);
  if (refused) throw new SheetActionError(refused);
  // A schedule's pages are one table: deleting one takes that schedule off the Sheets.
  const schedule = setScheduleKindOfSheet(sheet);
  const gone = new Set(isPatchingSheet(sheet)
    ? host.sections.flatMap((item) => item.sheets).filter((item) => isPatchingSheet(item)).map((item) => item.id)
    : schedule
      ? host.sections.flatMap((item) => item.sheets).filter((item) => setScheduleKindOfSheet(item) === schedule).map((item) => item.id)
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
  const sections = host.sections.map((item) => ({ ...item, sheets: item.sheets.filter((one) => !gone.has(one.id)).map((one) => dropMatchTargets(one, gone)) }));
  const lastOpenSheetId = host.lastOpenSheetId && gone.has(host.lastOpenSheetId) ? null : host.lastOpenSheetId;
  // A deleted Sheet leaves the issues that listed it, so a later Sheet given its number reads none of its revisions (slice 14).
  const issues = (host as { readonly issues?: readonly { readonly sheetIds: readonly string[] }[] }).issues;
  const kept = issues?.map((issue) => (issue.sheetIds.some((id) => gone.has(id)) ? { ...issue, sheetIds: issue.sheetIds.filter((id) => !gone.has(id)) } : issue));
  // Slice 12: schedules are automatic, so deleting one's page takes that schedule off the set; it stays off until he puts it back.
  const offKind = isPatchingSheet(sheet) ? "patching" : schedule;
  const off = (host as { readonly schedulesOff?: readonly string[] }).schedulesOff;
  // The short schedules that shared the Sheet go off the set with it: one left behind would only make the Sheet again.
  const schedulesOff = offKind ? { schedulesOff: [...new Set([...(off ?? []), offKind, ...setScheduleRiders(sheet)])].sort() } : {};
  // A crew's file can still name this Page, so no later Page goes by its key.
  const past = isGeneratedSheet(sheet) ? {} : { pastSheetKeys: [...((host as { readonly pastSheetKeys?: readonly string[] }).pastSheetKeys ?? []), sheetKeys(host.sections.flatMap((item) => item.sheets)).get(sheetId)!] };
  // The gap stays: B01, B03 is right after deleting B02 (spec story 27).
  return { ...host, sections, devices, lastOpenSheetId, ...(kept ? { issues: kept } : {}), ...schedulesOff, ...past };
}

/**
 * Where a Sheet lands when he drops it at `index` in `letter`: Patching
 * Schedule Sheets stay a block at the end of their Section (Put on Sheets
 * rebuilds them there), so a plan Sheet dropped past them lands just before.
 */
export function clampMoveIndex(host: Pick<SheetHost, "sections">, sheetId: string, letter: string, index: number): number {
  const target = host.sections.find((item) => item.letter === letter);
  if (!target) return 0;
  const kept = target.sheets.filter((sheet) => sheet.id !== sheetId);
  const plain = kept.filter((sheet) => !isGeneratedSheet(sheet)).length;
  // Riser Sheets lead Section C, so a plain Sheet goes after them: a clock riser Plot adds as C02 sits
  // after the riser C01, not before it (ruling 2026-10-03, number order; decisions audit 5).
  const risers = kept.filter((sheet) => isRiserSheet(sheet) || isSystemDiagramSheet(sheet)).length;
  return Math.max(risers, Math.min(Math.round(index), risers + plain));
}

/**
 * Why Plot keeps this Sheet where it is, or null when he may move it. The
 * tab's menu greys out Move earlier, Move later and Section with this
 * sentence (control sweep 4: they were offered, then always refused).
 */
export function sheetMoveRefusal(sheet: Sheet): string | null {
  if (isPatchingSheet(sheet)) return `Plot numbers the Patching Schedule's Pages in Section ${PATCHING_SECTION}, after your own Pages`;
  if (isRiserSheet(sheet)) return "Riser Pages stay in floor order at the start of Section C";
  if (isSystemDiagramSheet(sheet)) return "The System Diagram stays after the riser Pages in Section C";
  if (isPhotoSheet(sheet)) return "Photo Pages stay in Page and tag order in Section P";
  if (isDetailSheet(sheet)) return "Detail Pages stay in code order at the end of their Section";
  if (isSetScheduleSheet(sheet)) return "A schedule's Pages stay together in their Section, ahead of the detail Pages";
  return null;
}

function moveSheet<H extends SheetHost>(host: H, sheetId: string, letter: string, index: number): H {
  const from = sectionOf(host, sheetId);
  const sheet = from.sheets.find((item) => item.id === sheetId)!;
  const refusal = sheetMoveRefusal(sheet);
  if (refusal) throw new SheetActionError(refusal);
  if (!host.sections.some((item) => item.letter === letter)) throw new SheetActionError(`There is no Section ${letter}`);
  const at = clampMoveIndex(host, sheetId, letter, index);
  const sections = host.sections.map((item) => {
    const kept = item.sheets.filter((one) => one.id !== sheetId);
    if (item.letter !== letter) return item.letter === from.letter ? { ...item, sheets: kept } : item;
    return { ...item, sheets: [...kept.slice(0, at), sheet, ...kept.slice(at)] };
  });
  const order = (list: readonly SectionLike[]): string => list.find((item) => item.letter === letter)!.sheets.map((one) => one.id).join(",");
  if (from.letter === letter && order(host.sections) === order(sections)) return host;
  const moved = { ...host, sections };
  if (from.letter === letter) return moved;
  // Across Sections: it takes the next free number there; the old number stays a gap.
  return applyRenumber(moved, new Map([[sheetId, nextFreeSheetId(host.sections, letter)]]));
}

/**
 * The Section's Sheets with its plan Sheets put in floor order (P2, P1, 1, M1, 2 ... Roof), each
 * into a slot a plan Sheet held, so other Sheets keep their places (bughunt 23). A campus keeps its
 * buildings in the order they first come; two plans of one floor keep their order.
 */
export function plansByFloor<S extends Sheet>(sheets: readonly S[]): S[] {
  const slots = sheets.flatMap((sheet, index) => (holdsDevices(sheet) && !isGeneratedSheet(sheet) ? [index] : []));
  const plans = slots.map((index) => sheets[index]!);
  const buildings = [...new Set(plans.map((sheet) => (sheet.building ?? "").trim().toLowerCase()))];
  const rank = (sheet: S) => buildings.indexOf((sheet.building ?? "").trim().toLowerCase());
  const sorted = plans.map((sheet, order) => ({ sheet, order })).sort((a, b) => rank(a.sheet) - rank(b.sheet) || a.sheet.buildingFloor - b.sheet.buildingFloor || a.order - b.order);
  const out = [...sheets];
  slots.forEach((slot, index) => { out[slot] = sorted[index]!.sheet; });
  return out;
}

/** True when numbering this Section's plan Sheets by floor would change a number. */
export function plansOutOfFloorOrder(sections: readonly SectionLike[], letter: string): boolean {
  const section = sections.find((item) => item.letter === letter);
  if (!section) return false;
  const ordered = sections.map((item) => (item === section ? { ...item, sheets: plansByFloor(item.sheets) } : item));
  return renumberPlan(ordered, new Set([letter])).size > 0;
}

/** Renumber Sheets in this Section: B01, B02, B03 by position, one undo step. By floor, the plans go in floor order first. */
function renumberSheets<H extends SheetHost>(host: H, letter: string, byFloor = false): H {
  if (!host.sections.some((item) => item.letter === letter)) throw new SheetActionError(`There is no Section ${letter}`);
  const ordered = byFloor ? { ...host, sections: host.sections.map((item) => (item.letter === letter ? { ...item, sheets: plansByFloor(item.sheets) } : item)) } : host;
  const ids = renumberPlan(ordered.sections, new Set([letter]));
  if (byFloor && ids.size === 0) return host;
  return applyRenumber(ordered, ids);
}

export function applySheetAction<H extends SheetHost>(host: H, action: SheetAction): H {
  switch (action.type) {
    case "deleteSheet":
      return deleteSheet(host, action.sheetId, action.devices);
    case "moveSheet":
      return moveSheet(host, action.sheetId, action.section, action.index);
    case "renumberSheets":
      return renumberSheets(host, action.section, action.byFloor === true);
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
