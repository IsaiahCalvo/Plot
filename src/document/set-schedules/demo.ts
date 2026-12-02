import { floorLabel } from "../floor-label.ts";
import { doorPartRole, keptSentence, type KeptPart } from "../door-kept.ts";
import type { Device } from "../device.ts";
import { blockPlainName } from "../block-words.ts";
import { isHeadEnd } from "../closet-homes.ts";
import { isExisting, isFuture, isRemoved, isReplacement, isWork, STATUS_WORDS } from "../device-status.ts";
import { demoItemsOf, type DemoItem } from "../demo-items.ts";
import { closetLabelIn, riserCloset } from "../closets.ts";
import { drawingNumber } from "../sheet.ts";
import { blockOf, categoryNameOf, locationOf, sheetOf, typicalOf, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * The Demolition List (bughunt 14, left 1): every Device marked Remove, one
 * row each, by floor then tag, on its own G Sheet once the first one exists.
 * Schneider's sets show no demolition; this follows the AutoCAD and Revit
 * phase model, where demolished items keep their own list (ruling 2026-10-07).
 */

const COLUMNS: readonly SetColumn[] = [
  { key: "tag", header: "Block Name", weight: 0.9, align: "center" },
  { key: "floor", header: "Floor", weight: 0.45, align: "center" },
  { key: "location", header: "Location", weight: 1.3, edit: { kind: "field", field: "location" }, align: "center" },
  { key: "kind", header: "Block", weight: 1.2, align: "center" },
  { key: "description", header: "Block Description", weight: 1.8, edit: { kind: "field", field: "description" } },
  { key: "work", header: "Work", weight: 2.2 },
  { key: "sheet", header: "Page", weight: 0.55, align: "center" },
];

const NUMERIC = new Intl.Collator(undefined, { numeric: true });

export function demoDevices(host: SetScheduleHost): Device[] {
  // A replacement's old unit comes off at the same spot (Hopatcong PD HQ, hub job 67).
  return host.devices.filter((device) => isRemoved(device) || isReplacement(device)).slice().sort((a, b) => a.buildingFloor - b.buildingFloor || NUMERIC.compare(a.name, b.name));
}

/** "Wireless Access Point" for the Block named WAP, as the Legend and D01 say it (UI audit 16). */
function deviceWords(host: SetScheduleHost, device: Device): string {
  const block = blockOf(host, device);
  if (!block) return categoryNameOf(host, device);
  const series = host.stencil.series.find((item) => item.id === block.seriesId)?.name ?? "";
  return blockPlainName(block, series);
}

/**
 * The parts a door's Typical has, so the Demolition List keeps only those: A39 has no REX, yet a door kept as "lock,
 * contact, REX" said "Keep the door's lock, contact and REX" (blind test 2 round 2, OneKey finding 12). With no
 * Typical, every kept part counts.
 */
function doorHas(host: SetScheduleHost, device: Device): ReadonlySet<KeptPart> | undefined {
  const typical = typicalOf(host, device);
  if (!typical?.parts.length) return undefined;
  const roles = new Set<KeptPart>(["reader"]);
  for (const part of typical.parts) {
    const role = doorPartRole(part);
    if (role && role !== "box") roles.add(role);
    // A lock "with REX Switch" or "with DPS" holds the switch inside it: still a REX or contact the door keeps.
    if (/\b(REX|request[- ]to[- ]exit)\b/i.test(part.description)) roles.add("rex");
    if (/\b(DPS|DPI|door position|position switch|contact)\b/i.test(part.description)) roles.add("contact");
  }
  return roles;
}

/** Who lands what the door keeps: an intercom that is its own controller, and its security relay (A39), or the controller. */
function landerWords(host: SetScheduleHost, device: Device): string {
  const wiring = typicalOf(host, device)?.wiring;
  if (!wiring?.parts.some((part) => part.kind === "intercom")) return "the new controller lands";
  return wiring.cables.some((cable) => /security relay|ACC-IOX-RELAY/i.test(cable.home ?? "")) ? "the new intercom and its security relay land" : "the new intercom lands";
}

/**
 * What the installer does. Gear that stands in the closet (an ACP, a switch)
 * has no cable back to the closet: "its cable back to the closet" read wrong
 * for ACP-1-02 in IDF 1 (bughunt 37).
 */
function workWords(host: SetScheduleHost, device: Device): string {
  // A door that keeps its lock, contact or REX loses only its reader (KAL-693, Lopatcong MS).
  if (isReplacement(device) && keptSentence(device)) {
    const kept = keptSentence(device, doorHas(host, device));
    if (kept) return `Remove the existing reader and turn it over to the owner. Keep the door's ${kept.toLowerCase().replace("rex", "REX")}: ${landerWords(host, device)} ${kept.includes(" and ") ? "them" : "it"}.`;
    return "Remove the existing reader and turn it over to the owner.";
  }
  // An old unit that hangs elsewhere (`device status replace --from "Rm 35"`) comes off there, not at the new spot.
  if (isReplacement(device) && device.relocatedFrom) return `Remove the existing unit in ${device.relocatedFrom} and turn it over to the owner. The new Block goes at its own spot on the plan; reuse the old cable only where the Cable Schedule says so.`;
  if (isReplacement(device)) return "Remove the existing unit at this spot and turn it over to the owner. The new Block goes in its place; reuse its cable only where the Cable Schedule says so.";
  if (isHeadEnd(host, device)) return "Remove the Block from the closet. Turn it over to the owner.";
  return "Remove the Block and its cable back to the closet. Turn it over to the owner.";
}

export function demoSchedule(host: SetScheduleHost): SetTable {
  const rows = demoDevices(host).map((device) => ({
    deviceIds: [device.id],
    // The old unit's spot is typed on the status, not the new Device's Location: the cell takes no typing then.
    ...(isReplacement(device) && device.relocatedFrom ? { locked: ["location"] } : {}),
    cells: [
      device.name,
      floorLabel(device.buildingFloor),
      // A replaced unit that hangs elsewhere is listed where it hangs (blind test set 4 job 01 round 3: the old hub in
      // Rm 35 printed at the new hub's corridor spot).
      isReplacement(device) && device.relocatedFrom ? device.relocatedFrom : locationOf(device, host),
      deviceWords(host, device),
      // The old unit's model when no Description was typed: "LenelS2 MicroNode controller" printed blank (blind test set
      // 4 job 01, gap 8), though --oldModel names what comes off.
      device.description.trim() || (device.fields?.oldModel ?? "").trim(),
      workWords(host, device),
      sheetOf(device),
    ],
  }));
  return { title: "Demolition List", columns: COLUMNS, groups: [{ heading: "", rows: [...rows, ...closetGearRows(host)] }] };
}

/**
 * Old head-end gear typed for a closet (`plot demo add`, demo-items.ts): one row each, after the Devices, at the closet.
 * It has no Block, so its name cell reads its count and nothing on it takes typing.
 */
function closetGearRows(host: SetScheduleHost): { deviceIds: string[]; cells: string[]; locked: string[]; building?: string }[] {
  const items = demoItemsOf(host as SetScheduleHost & { readonly demoItems?: readonly DemoItem[] });
  if (items.length === 0) return [];
  const closets = host.closets ?? [];
  const sheets = host.sections.flatMap((section) => section.sheets);
  return items.flatMap((item) => {
    const closet = item.closetId ? closets.find((one) => one.id === item.closetId) : undefined;
    const sheet = item.sheetId ? sheets.find((one) => one.id === item.sheetId) : undefined;
    const room = item.room?.trim() ?? "";
    // A row in a room that is no closet (an office's old rack) takes its spot from the room and its Sheet (job 02, E102).
    if (!closet && !room) return [];
    const words = [item.description.trim(), item.model.trim()].filter(Boolean).join(", ");
    const building = closet?.building?.trim() || sheet?.building?.trim() || "";
    const floor = closet ? closet.buildingFloor : sheet?.buildingFloor;
    const them = item.qty > 1;
    const page = closet?.spot && !sheet ? drawingNumber(closet.spot.sheetId) : sheet ? drawingNumber(sheet.id) : "--";
    return [{
      deviceIds: [],
      locked: COLUMNS.map((column) => column.key),
      ...(building ? { building } : {}),
      cells: [
        them ? `(${item.qty})` : "--",
        floor === undefined ? "--" : floorLabel(floor),
        room || closetLabelIn(riserCloset(closet!), closets),
        room && !closet ? "Head-End Gear" : "Closet Gear",
        words,
        `Disconnect and remove ${them ? "them" : "it"} from ${room ? room : "the closet"}, with ${them ? "their" : "its"} power and patch cords. Turn ${them ? "them" : "it"} over to the owner.`,
        page,
      ],
    }];
  });
}

/**
 * A Device schedule as the set prints it on a renovation: a Device to remove
 * leaves it for the Demolition List, and an existing one keeps its row with
 * "(Existing)" after its name (ruling 2026-10-07). The name cell then takes
 * no typing: he renames it on the plan.
 */
export function withStatusRows(host: SetScheduleHost, table: SetTable): SetTable {
  const byId = new Map(host.devices.map((device) => [device.id, device]));
  const of = (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((d): d is Device => !!d);
  if (!host.devices.some((device) => !isWork(device) || isReplacement(device) || !!device.relocatedFrom)) return table;
  // The name the row is known by: a Device's tag, or a door's Point Name on the Access schedule. A zone row is no one Device.
  const at = ["tag", "point"].map((want) => table.columns.findIndex((column) => column.key === want)).find((index) => index >= 0) ?? -1;
  const key = table.columns[at]?.key ?? "";
  const groups = table.groups.map((group) => ({
    ...group,
    rows: group.rows
      .filter((row) => {
        const devices = of(row.deviceIds);
        return devices.length === 0 || !devices.every(isRemoved);
      })
      .map((row) => {
        const devices = of(row.deviceIds);
        const lead = devices[0];
        // A relocated Device that came from off its plan says from where (South River trailer, hub job 116 gap 5).
        if (lead && at >= 0 && lead.status === "relocate" && lead.relocatedFrom) return { ...row, cells: row.cells.map((cell, index) => (index === at ? `${cell} (Relocated from ${lead.relocatedFrom})`.trim() : cell)) };
        if (!lead || at < 0 || (isWork(lead) && !isReplacement(lead))) return row;
        const word = isExisting(lead) ? "(Existing)" : isFuture(lead) ? "(Future)" : isReplacement(lead) ? "(Replaces Existing)" : `(${STATUS_WORDS[lead.status ?? "new"]})`;
        const cells = row.cells.map((cell, index) => (index === at ? `${cell} ${word}`.trim() : cell));
        return isWork(lead) ? { ...row, cells } : { ...row, cells, locked: [...(row.locked ?? []), key] };
      }),
  }));
  return { ...table, groups };
}
