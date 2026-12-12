import { isExistingCable } from "./cable-types.ts";
import type { Device } from "./device.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import { bubbleCable, type SetScheduleHost } from "./set-schedules/table.ts";

/**
 * How much of a Device's cable is already in the walls (Mt Holly, KAL-699 gaps 2, 12 and 13): "all" for a takeover
 * door, which keeps the old panel's wiring and lands it on the new one, or a Device whose every cable is a Cable Type
 * marked existing (its own A1X from `device reuse-cable`); "none" when it has no reused cable; null when it has no
 * cable at all.
 */
export function wiringReuse(host: SetScheduleHost, device: Device): "all" | "some" | "none" | null {
  if (readerSwapOnly(device)) return "all";
  const spec = bubbleCable(host, device);
  if (spec.kind !== "list" || spec.items.length === 0) return null;
  const old = spec.items.filter((item) => isExistingCable(host.cableTypes.find((type) => type.id === item.cableTypeId))).length;
  return old === spec.items.length ? "all" : old > 0 ? "some" : "none";
}

/** How much of the cable on these Devices is reused, taken together; null when none of them has cable. */
export function plansReuse(host: SetScheduleHost, devices: readonly Device[]): "all" | "some" | "none" | null {
  const each = devices.map((device) => wiringReuse(host, device)).filter((one) => one !== null);
  if (each.length === 0) return null;
  if (each.every((one) => one === "all")) return "all";
  return each.some((one) => one !== "none") ? "some" : "none";
}
