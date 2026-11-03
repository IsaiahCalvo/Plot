import type { Device } from "../device.ts";
import { loopLegFeet, pagingZones, zoneLine } from "../systems/paging-zones.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * A 70 V zone is one line that loops from speaker to speaker (Bogen's design guide; every speaker Typical says "To
 * Next Speaker"), not a home run per speaker (Specialty Steel gap 3, Fort Lee gap 8: 18 home runs, 3,450 ft, where
 * EDC quoted about 800 ft). The first Device on the line runs home to its amplifier channel as before; each next one
 * runs from the one before it (zoneLine, loopLegFeet). A leg to another Sheet keeps that Device's own route.
 */

export type LoopLink = {
  /** The Device the line comes from. */
  readonly prev: Device;
  /** The amplifier channel the zone rides: "AMP-1-01, Ch 1". */
  readonly feed: string;
  /** Feet with slack, or null when the two Devices are not on one scaled plan. */
  readonly feet: number | null;
};

/** Each looped Device after the first, by id: the Device its line comes from. */
export function loopLinks(host: SetScheduleHost): Map<string, LoopLink> {
  const out = new Map<string, LoopLink>();
  for (const zone of pagingZones(host as unknown as Parameters<typeof pagingZones>[0])) {
    if (!zone.amp) continue;
    const feed = `${zone.amp.device.name}, Ch ${zone.amp.channel}`;
    const line = zoneLine(zone);
    line.slice(1).forEach((device, i) => out.set(device.id, { prev: line[i]!, feed, feet: loopLegFeet(host as never, line[i]!, device) }));
  }
  return out;
}
