import { deviceField, type Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { zoneNameAt } from "./zones.ts";

/**
 * The room the plan gives each placed Device (its "automatic" Location), by
 * Device id. A Zone he drew and named is read here, in the document, so the
 * job-folder workbook written on save carries it too; the browser adds the
 * rooms it reads off a PDF plan (room-labels.ts) and a Zone still wins.
 */
export type AutoRooms = Readonly<Record<string, string>>;

type Host = {
  readonly devices: readonly Device[];
  readonly sections?: readonly { readonly sheets: readonly { readonly id: string; readonly shapes: readonly { readonly geom: { readonly kind: string } }[] }[] }[];
};

/** Every placed Device's Zone name, typed Location or not. */
export function zoneRoomsOf(document: Host): Record<string, string> {
  const out: Record<string, string> = {};
  const sheets = new Map((document.sections ?? []).flatMap((section) => section.sheets).map((sheet) => [sheet.id, sheet]));
  for (const device of document.devices) {
    if (device.placement.kind !== "placed") continue;
    const sheet = sheets.get(device.placement.sheetId);
    if (!sheet) continue;
    const room = zoneNameAt(sheet.shapes, { xIn: device.placement.xIn, yIn: device.placement.yIn });
    if (room) out[device.id] = room;
  }
  return out;
}

/** The rooms to read an import or write an export against: the plan's, with a Zone ahead of a PDF label. */
export function autoRoomsFor(document: Host, fromPlan?: AutoRooms): AutoRooms {
  return { ...(fromPlan ?? {}), ...zoneRoomsOf(document) };
}

/** The document as Excel sees it: each blank Location shows its room. A copy; never saved. */
export function withAutoLocations<D extends { readonly devices: readonly Device[] }>(document: D, rooms: AutoRooms): D {
  let changed = false;
  const devices = document.devices.map((device) => {
    const room = rooms[device.id];
    if (!room || deviceField(device, "location")) return device;
    changed = true;
    return { ...device, fields: { ...device.fields, location: room } };
  });
  return changed ? { ...document, devices } : document;
}

/**
 * Excel's Location for a Device, read against the plan (owner's decision,
 * 2026-09-29). The export writes the room the Device sits in; a cell that
 * still says that room, or still says the room the last export wrote, is the
 * automatic value and comes back as "" (nothing typed), so renaming the Zone
 * later still flows through. Anything else is what he typed.
 */
export function excelLocation(excel: string, deviceId: string, rooms: AutoRooms | undefined, shownAtExport?: string): string {
  const value = excel.trim();
  if (!value) return "";
  const room = rooms?.[deviceId];
  if (room && value === room) return "";
  if (shownAtExport && value === shownAtExport) return "";
  return value;
}

/** What the last export showed as automatic for a Device with no typed Location. */
export function autoLocationOf(device: Device, rooms: AutoRooms | undefined): { autoLocation?: string } {
  const room = rooms?.[device.id];
  return room && !deviceField(device, "location") ? { autoLocation: room } : {};
}

/**
 * Rooms read off a PDF plan's words, kept beside the job's Excel so a save can write them without
 * reading the plan again (hand-off walk, Nov 10: the job's Excel had blank Locations where the printed
 * Patching Schedule showed the room). Each is good only while its Device sits where it sat on the same
 * plan: `at` says where. A room of "" is a spot the plan names no room for.
 */
export type PlanRoomEntries = Readonly<Record<string, { readonly at: string; readonly room: string }>>;

type PlanHost = Pick<PlotDocument, "devices" | "sections">;

/** Each Device a plan read can name a room for (placed on a PDF plan, no typed Location, in no Zone), with where it sits. */
export function planRoomSpots(document: PlanHost): Map<string, string> {
  const out = new Map<string, string>();
  const sheets = new Map(document.sections.flatMap((section) => section.sheets).map((sheet) => [sheet.id, sheet]));
  const planKeys = new Map<string, string | null>();
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || deviceField(device, "location")) continue;
    const sheet = sheets.get(device.placement.sheetId);
    if (!sheet) continue;
    let plan = planKeys.get(sheet.id);
    if (plan === undefined) {
      const underlay = sheet.viewport.underlay;
      plan = underlay && underlay.source.kind === "pdf" ? JSON.stringify([underlay.source.fileName, underlay.source.bytesBase64.length, underlay.source.page, underlay.placement, underlay.clip ?? null]) : null;
      planKeys.set(sheet.id, plan);
    }
    if (plan === null) continue;
    const at = { xIn: device.placement.xIn, yIn: device.placement.yIn };
    if (zoneNameAt(sheet.shapes, at)) continue;
    out.set(device.id, `${sheet.id}|${at.xIn}|${at.yIn}|${plan}`);
  }
  return out;
}

/** The kept entries that still hold for this document. */
export function planRoomsStillTrue(document: PlanHost, kept: PlanRoomEntries | null | undefined): Record<string, { at: string; room: string }> {
  const out: Record<string, { at: string; room: string }> = {};
  if (!kept) return out;
  for (const [id, at] of planRoomSpots(document)) {
    const entry = kept[id];
    if (entry && entry.at === at && typeof entry.room === "string") out[id] = { at, room: entry.room };
  }
  return out;
}

/** The entries as rooms by Device id, the blanks left out. */
export function roomsOfEntries(entries: PlanRoomEntries): Record<string, string> {
  return Object.fromEntries(Object.entries(entries).flatMap(([id, entry]) => (entry.room ? [[id, entry.room]] : [])));
}
