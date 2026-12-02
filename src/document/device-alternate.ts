import type { Device } from "./device.ts";

/**
 * Add alternates: Devices a bid prices apart from the base bid, which the owner may buy or leave out. Engineers' bid
 * sets split them by number: RSA's Anchorage support-sites set prices Student Nutrition's eight interior cameras as an
 * add alternate (set 9 job 04, SN-E201: "base bid: no work required"), and the camera schedule and price split the
 * same way. A Device marked with an alternate stays on the plan and its schedules, and the Bill of Materials lists it
 * after the base bid under "Add Alternate 1" (set-schedules/bom.ts).
 */

/** The add alternate a Device is priced in, or null for the base bid. */
export function alternateOf(device: Pick<Device, "alternate">): number | null {
  const n = device.alternate;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 ? n : null;
}

/** "Add Alternate 1". */
export function alternateWords(n: number): string {
  return `Add Alternate ${n}`;
}

/** The alternate numbers the Devices use, lowest first. */
export function alternatesIn(devices: readonly Pick<Device, "alternate">[]): number[] {
  return [...new Set(devices.map(alternateOf).filter((n): n is number => n !== null))].sort((a, b) => a - b);
}

/** A saved alternate: a whole number of 1 or more, else none. */
export function parseAlternate(value: unknown): { alternate?: number } {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 99 ? { alternate: value } : {};
}

/** The Devices with the alternate set or cleared (null: the base bid). */
export function withAlternate(devices: readonly Device[], ids: readonly string[], alternate: number | null): readonly Device[] {
  const pick = new Set(ids);
  let changed = false;
  const next = devices.map((device) => {
    if (!pick.has(device.id) || alternateOf(device) === alternate) return device;
    changed = true;
    const { alternate: _was, ...rest } = device;
    return alternate === null ? (rest as Device) : { ...rest, alternate };
  });
  return changed ? next : devices;
}
