import type { Device } from "../device.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { zoneLine } from "../systems/paging-zones.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * A cellular booster's coax trunk, split into its legs (Black Horse Pike, hub job 169 gap 2: one nearest-first chain
 * per closet ran out of one antenna and went on from end-of-run antennas, which have no THRU to go on from).
 *
 * The plain rule, as EDC draws a WilsonPro design (Leg-1 to Leg-4):
 * - Each end-of-run antenna (its Typical has no tap: M4, M6, M8) ends one leg, and nothing runs on from it.
 *   An antenna with no Typical says nothing, so it is taken as a tap antenna.
 * - Each tap antenna joins the leg of the end-of-run antenna nearest it on its own plan; one on a plan with no
 *   end-of-run antenna joins the leg with the fewest antennas.
 * - Each leg runs nearest first from the head end through its tap antennas, then ends on its end-of-run antenna.
 * - Legs take the head end's INSIDE ports in the end antennas' tag order. More legs than ports need a splitter.
 * - No end-of-run antenna at all: the antennas make one leg, nearest first, as before.
 */

const COAX = /^J2$/i;

function typicalOf(host: SetScheduleHost, device: Device): Typical | undefined {
  return device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
}

/** True when the Device's Typical has coax and no tap: the antenna a leg ends on. */
export function endsLeg(host: SetScheduleHost, device: Device): boolean {
  const wiring = typicalOf(host, device)?.wiring;
  const coax = (wiring?.cables ?? []).filter((cable) => COAX.test(cable.code));
  if (!wiring || coax.length === 0) return false;
  const tap = wiring.parts.some((part) => /\btap\b/i.test(`${part.label ?? ""} ${part.keyText ?? ""}`));
  const leaving = coax.filter((cable) => !cable.plugTo && !cable.inBox && !cable.inRack);
  return !tap && leaving.length < 2;
}

/** The head end's INSIDE ports: the coax its Typical sends out of the box (a 4330 has 4, a 1300 has 1). */
export function insidePorts(host: SetScheduleHost, head: Device, bubble: number): number {
  const wiring = typicalOf(host, head)?.wiring;
  const leaving = (wiring?.cables ?? []).filter((cable) => COAX.test(cable.code) && !cable.plugTo && !cable.inBox && !cable.inRack);
  return leaving.length || bubble || 1;
}

/** "INSIDE 2" for a leg on a head end with several ports; past the last port, the leg needs a splitter. */
export function portWords(leg: number, ports: number): string {
  if (leg >= ports) return `INSIDE, needs a splitter (${ports} INSIDE port${ports === 1 ? "" : "s"})`;
  return ports > 1 ? `INSIDE ${leg + 1}` : "INSIDE";
}

const byTag = (a: Device, b: Device): number => a.buildingFloor - b.buildingFloor || a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence || a.name.localeCompare(b.name);

function spot(device: Device): { sheetId: string; xIn: number; yIn: number } | null {
  const place = device.placement;
  return place.kind === "placed" ? place : null;
}

function nearest(devices: readonly Device[], head: Device | undefined): Device[] {
  return zoneLine({ speakers: devices.map((device) => ({ device })) as never, ...(head ? { amp: { device: head } } : {}) });
}

/** The legs of one closet's trunk, each in order from the head end out. */
export function coaxLegs(host: SetScheduleHost, head: Device | undefined, antennas: readonly Device[]): Device[][] {
  const ends = antennas.filter((device) => endsLeg(host, device)).sort(byTag);
  if (ends.length === 0) return antennas.length ? [nearest(antennas, head)] : [];
  const legs = ends.map((end) => ({ end, taps: [] as Device[] }));
  for (const tap of antennas.filter((device) => !ends.includes(device))) {
    const at = spot(tap);
    let best: (typeof legs)[number] | undefined;
    let gap = Infinity;
    for (const leg of legs) {
      const there = spot(leg.end);
      if (!at || !there || there.sheetId !== at.sheetId) continue;
      const d = Math.abs(at.xIn - there.xIn) + Math.abs(at.yIn - there.yIn);
      if (d < gap) [best, gap] = [leg, d];
    }
    (best ?? legs.reduce((a, b) => (b.taps.length < a.taps.length ? b : a))).taps.push(tap);
  }
  return legs.map((leg) => [...(leg.taps.length ? nearest(leg.taps, head) : []), leg.end]);
}
