import type { Device } from "./device.ts";
import { statusOf } from "./device-status.ts";

/**
 * Doubled Devices for Delete duplicates (OVERKILL): the same Block, with the same Status, on the same
 * spot of one Page. A plan pasted twice leaves each Device under its copy, and each copy is a row in
 * the Schedules and the BOM. Different Blocks on one spot (a reader and its REX, a camera pair) are a
 * real stack and are left alone, as is an Existing unit under its New one.
 */

/** Paper inches: two symbol centers closer than this are one spot. Hand placement never lands this close. */
export const DOUBLE_TOLERANCE_IN = 1 / 16;

/** One spot's copies: the one to keep and the extras to delete. */
export type DeviceDouble = { readonly keep: Device; readonly extras: readonly Device[] };

/** How much he typed into a Device: its facts, patch, description, closet and his own picks. */
export function filledCount(device: Device): number {
  const typed = (value: string | undefined): number => (value && value.trim() ? 1 : 0);
  let n = typed(device.description) + typed(device.homeClosetId) + typed(device.relocatedFrom);
  for (const value of Object.values(device.fields ?? {})) n += typed(value);
  for (const value of Object.values(device.patch)) n += typed(value);
  if (device.cable?.override) n += 1;
  if (device.typical?.override) n += 1;
  if (device.view) n += 1;
  if (device.range) n += 1;
  return n;
}

const center = (device: Device): { x: number; y: number } | null => {
  const p = device.placement;
  return p.kind === "placed" ? { x: p.xIn + p.widthIn / 2, y: p.yIn + p.heightIn / 2 } : null;
};

/**
 * The doubled Devices on one Page, in Device order. Keeps the copy with the most filled in, else the
 * first placed. `among` limits the search to those Devices (the pick).
 */
export function doubledDevices(devices: readonly Device[], sheetId: string, among?: ReadonlySet<string>, toleranceIn = DOUBLE_TOLERANCE_IN): DeviceDouble[] {
  const groups: { lead: { x: number; y: number }; key: string; members: Device[] }[] = [];
  for (const device of devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheetId) continue;
    if (among && !among.has(device.id)) continue;
    const at = center(device)!;
    const key = `${device.blockId}\u0000${statusOf(device)}`;
    const group = groups.find((g) => g.key === key && Math.hypot(g.lead.x - at.x, g.lead.y - at.y) < toleranceIn);
    if (group) group.members.push(device);
    else groups.push({ lead: at, key, members: [device] });
  }
  return groups
    .filter((g) => g.members.length > 1)
    .map((g) => {
      // Stable: on a tie the first placed stays first.
      const keep = g.members.reduce((best, d) => (filledCount(d) > filledCount(best) ? d : best));
      return { keep, extras: g.members.filter((d) => d !== keep) };
    });
}

/** The ids of every extra copy, to delete. */
export function doubledExtras(doubles: readonly DeviceDouble[]): string[] {
  return doubles.flatMap((d) => d.extras.map((x) => x.id));
}
