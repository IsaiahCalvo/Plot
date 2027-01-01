import type { Device } from "../device.ts";
import { deviceBuilding } from "../closet-homes.ts";
import { loopLegFeet, pagingZones, zoneLine } from "../systems/paging-zones.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * A 70 V zone is one line that loops from speaker to speaker (Bogen's design guide; every speaker Typical says "To
 * Next Speaker"), not a home run per speaker (Specialty Steel gap 3, Fort Lee gap 8: 18 home runs, 3,450 ft, where
 * EDC quoted about 800 ft). The first Device on the line runs home to its amplifier channel as before; each next one
 * runs from the one before it (zoneLine, loopLegFeet). A leg to another Sheet keeps that Device's own route.
 *
 * A zone on two floors or in two buildings brings one line into each, as the riser draws it (riser-model.ts): the
 * first Device there runs home too, on a tag of its own, so the Bill of Materials counts the runs the riser shows
 * (NWR7, blind test 05: a floor's first speaker read "from" a speaker a floor below, on the other run's tag).
 */

export type LoopLink = {
  /** The Device the line comes from. */
  readonly prev: Device;
  /** The amplifier channel the zone rides: "AMP-1-01, Ch 1"; "" when no amplifier lists the zone (the first run's home). */
  readonly feed: string;
  /** Feet with slack, or null when the two Devices are not on one scaled plan. */
  readonly feet: number | null;
  /** The zone's line voltage: 25 when every speaker on it is tapped at 25 V, else 70. */
  readonly volts: 70 | 25;
};

/**
 * One zone's line, cut where it enters another floor or building: each part is one home run and the Devices looped
 * off it. An Unplaced Device stays on the part before it.
 */
export function lineParts(host: SetScheduleHost, line: readonly Device[]): Device[][] {
  const parts = new Map<string, Device[]>();
  let last = "";
  for (const device of line) {
    const key = device.placement.kind === "placed" || !last ? `${deviceBuilding(host as never, device).trim().toLowerCase()}|${device.buildingFloor}` : last;
    last = key;
    parts.set(key, [...(parts.get(key) ?? []), device]);
  }
  return [...parts.values()];
}

/** Each looped Device after the first on its home run, by id: the Device its line comes from. */
export function loopLinks(host: SetScheduleHost): Map<string, LoopLink> {
  return loops(host).links;
}

/**
 * The Devices on a zone's second home run or a later one, by id, with that run's place on the zone (1 for the
 * second): their cable tag takes a letter, so two home runs never share one tag.
 */
export function loopRunNumbers(host: SetScheduleHost): Map<string, number> {
  return loops(host).later;
}

function loops(host: SetScheduleHost): { links: Map<string, LoopLink>; later: Map<string, number> } {
  const links = new Map<string, LoopLink>();
  const later = new Map<string, number>();
  for (const zone of pagingZones(host as unknown as Parameters<typeof pagingZones>[0])) {
    // A zone no amplifier channel feeds yet is still one line: its first Device runs home as before and the rest loop on
    // from it (blind test 8 job 01: 127 home runs, 22,202 ft, where the engineer's spec loops each zone, 10 W at most,
    // and labels one line a room at the rack). Its feed is that first run's own home (cable.ts looped).
    const feed = zone.amp ? `${zone.amp.device.name}, Ch ${zone.amp.channel}` : "";
    const volts = zone.lineVs.length === 1 && zone.lineVs[0] === 25 ? 25 : 70;
    lineParts(host, zoneLine(zone)).forEach((part, at) => {
      part.forEach((device, i) => {
        if (at > 0) later.set(device.id, at);
        if (i > 0) links.set(device.id, { prev: part[i - 1]!, feed, feet: loopLegFeet(host as never, part[i - 1]!, device), volts });
      });
    });
  }
  return { links, later };
}
