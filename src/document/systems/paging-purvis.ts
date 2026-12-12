import type { Device } from "../device.ts";
import { deviceField } from "../device.ts";
import { isWork } from "../device-status.ts";
import { homeClosetOf } from "../links/closets.ts";
import type { SystemHost } from "./host.ts";
import { isArxmBeacon, isDormRemote, isPurvisHead } from "./paging-purvis-head.ts";
import { ampZones, pagingZones, zoneKey, type Zone } from "./paging-zones.ts";

/**
 * What a Purvis head end buys, counted by what lands on it (KAL-612 fixes 178 item 2; blind test set 11 job 03 gap 6:
 * one ARXM and one DRG whatever the job, where 27 zones need 4 ARXM and 22 dorm remotes 3 DRG). Sources:
 * - purvis.com "FSAS equipment": the ARXM "adds audio zones and dry contact relays", a 4 or 8 zone and an 8 or 16 relay
 *   model, "more modules can be added"; the DRG is the path from the SCU to the dorm remotes.
 * - Purvis's bills of material: ARXM "8 Zone/8 Relay" 315-442000-131-8/8 (Reno airport station, Washoe County 2024: 2
 *   of them) and "12 Zone/8 Relay" -12/8 (Truckee Meadows, Washoe County 2021); DRG "8 port" 315-400001-131-8 and
 *   "16-port" -16 (Reno: 10 dorm remotes on one 16-port); "Amplifier, 1 Ch 250w" 315-070304-131, one a station.
 * - Plot's V48 draws the 8/8 ARXM and the 8-port DRG, and its note 1 says to add an ARXM for each 8 zones and size the
 *   amplifiers by zone watts at 80% of 250 W, Bogen's and every 70 V maker's load rule (paging-amp-sizing.ts).
 * One ARXM output a zone and one relay a zone's beacon lights; one DRG port a dorm remote.
 */

export const PURVIS_ARXM_ZONES = 8;
export const PURVIS_ARXM_RELAYS = 8;
export const PURVIS_DRG_PORTS = 8;
export const PURVIS_AMP_WATTS = 250;
const LOAD = 0.8;

export type PurvisCounts = {
  readonly head: Device;
  /** The zones its ARXM outputs feed: the zones it lists, else every 70 V zone no other amplifier feeds. */
  readonly zones: readonly Zone[];
  readonly zoneNames: readonly string[];
  /** Zones with beacon lights on an ARXM relay. */
  readonly relays: number;
  readonly dormRemotes: readonly Device[];
  readonly watts: number;
  readonly arxm: number;
  readonly drg: number;
  readonly amps: number;
};

const closetId = (host: SystemHost, device: Device): string => homeClosetOf(host as never, device)?.closet.id ?? "";

/** The job's Purvis head ends, new work only. */
export function purvisHeads(host: SystemHost): Device[] {
  return host.devices.filter((device) => isWork(device) && isPurvisHead(host, device));
}

/** The Purvis head end a Device lands on: the one in its own closet, else the job's first. */
export function purvisHeadFor(host: SystemHost, device: Device, heads = purvisHeads(host)): Device | undefined {
  if (heads.length < 2) return heads[0];
  const mine = closetId(host, device);
  return heads.find((head) => mine && closetId(host, head) === mine) ?? heads[0];
}

const lineZone = (zone: Zone): boolean => zone.speakers.some((one) => !one.ip && !one.station && !one.onLine);

export function purvisCounts(host: SystemHost, head: Device): PurvisCounts {
  const heads = purvisHeads(host);
  const mine = (device: Device) => purvisHeadFor(host, device, heads)?.id === head.id;
  const all = pagingZones(host);
  const listed = ampZones(head).length > 0;
  const zones = all.filter((zone) => (listed ? zone.amp?.device.id === head.id : !zone.amp && lineZone(zone) && zone.speakers.some((one) => mine(one.device))));
  const zoneNames = listed ? ampZones(head) : zones.map((zone) => [zone.number, zone.name].filter(Boolean).join(" "));
  const beacons = host.devices.filter((device) => isWork(device) && isArxmBeacon(host, device) && mine(device));
  // One relay a zone's beacon lights (V48 note 1); a beacon with no zone takes a relay of its own.
  const relays = new Set(beacons.map((device) => zoneKey(deviceField(device, "zone").trim()) || `#${device.id}`)).size;
  const dormRemotes = host.devices.filter((device) => isWork(device) && isDormRemote(host, device) && mine(device));
  const watts = Math.round(zones.reduce((sum, zone) => sum + zone.watts, 0) * 10) / 10;
  return {
    head, zones, zoneNames, relays, dormRemotes, watts,
    arxm: Math.max(1, Math.ceil(Math.max(zoneNames.length, relays) / PURVIS_ARXM_ZONES)),
    drg: Math.max(1, Math.ceil(dormRemotes.length / PURVIS_DRG_PORTS)),
    amps: Math.max(1, Math.ceil(watts / (LOAD * PURVIS_AMP_WATTS))),
  };
}

/** Which Purvis head-end part a parts row is, by its Purvis number stem, or null. */
export function purvisHeadPart(words: string): "arxm" | "drg" | "amp" | null {
  if (/\b315-442000\b|\bARXM\b/i.test(words)) return "arxm";
  if (/\b315-400001\b|\bDorm Remote Gateway\b/i.test(words)) return "drg";
  if (/\b315-070304\b/i.test(words)) return "amp";
  return null;
}

/** How many of a Purvis head end's part the job buys for this head, or null when the row is no counted part. */
export function purvisPartQty(host: SystemHost, head: Device, words: string): number | null {
  const part = purvisHeadPart(words);
  if (!part || !isPurvisHead(host, head)) return null;
  const counts = purvisCounts(host, head);
  return part === "arxm" ? counts.arxm : part === "drg" ? counts.drg : counts.amps;
}

/** The sentence closet amps and job check give for a Purvis head end's counts. */
export function purvisCountWords(counts: PurvisCounts): string {
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  return `${counts.head.name} is a Purvis station alerting head end: its ARXM zone outputs feed the zones from Purvis's 250 W amplifiers, so it needs no Bogen amplifier. For ${n(counts.zoneNames.length, "zone")} (${counts.watts} W), ${n(counts.relays, "beacon relay")} and ${n(counts.dormRemotes.length, "dorm remote")}, it takes ${n(counts.arxm, "ARXM module")} (8 zones and 8 relays each), ${n(counts.drg, "DRG")} (8 ports each) and ${n(counts.amps, "250 W amplifier")} (loaded to 80% at most). The parts list buys them.`;
}

/** One of a Purvis head end's 250 W amplifiers: the zones its one output feeds through the ARXM, their watts and line voltages. */
export type PurvisAmp = { readonly zones: readonly Zone[]; readonly watts: number; readonly volts: readonly (25 | 70)[] };

/** A zone's line voltage: its speakers' taps, 70 V when they name none (closet amps reads it so). */
const zoneVolts = (zone: Zone): (25 | 70)[] => (zone.lineVs.length ? [...new Set(zone.lineVs)].sort((a, b) => a - b) : [70]);

/**
 * The amplifiers a Purvis head end buys (purvisCounts), with the zones each feeds: in zone order, each loaded to 80% of
 * 250 W before the next takes over. Purvis's bills buy "Amplifier, 1 Channel, 25/70v, 250W" (315-070304-131): one
 * output, not a channel a zone, which the ARXM switches onto each zone (KAL-612 fixes 181, blind test set 11 job 03 bug
 * 3: the Amplifier Schedule listed it as 27 channels of 250 W each).
 */
export function purvisAmps(host: SystemHost, head: Device): PurvisAmp[] {
  const counts = purvisCounts(host, head);
  const groups: Zone[][] = Array.from({ length: counts.amps }, () => []);
  let at = 0, used = 0;
  for (const zone of counts.zones) {
    if (used + zone.watts > LOAD * PURVIS_AMP_WATTS && at < counts.amps - 1 && groups[at]!.length > 0) { at += 1; used = 0; }
    used += zone.watts;
    groups[at]!.push(zone);
  }
  return groups.map((zones) => ({
    zones,
    watts: Math.round(zones.reduce((sum, zone) => sum + zone.watts, 0) * 10) / 10,
    volts: [...new Set(zones.flatMap(zoneVolts))].sort((a, b) => a - b),
  }));
}

/**
 * One amplifier output runs one line voltage. Bogen's GA6A manual: "Do not use both the 25V and 70V terminals at the
 * same time. Use only one type of speaker (25V or 70V) for all speakers." Purvis's amplifier and ARXM are both "25/70v",
 * one output each (Washoe County bills, 2021 and 2024). The words job check and the Amplifier Schedule give when 25 V
 * and 70 V zones share one Purvis amplifier, or null.
 */
export function purvisVoltageWarning(head: Device, amp: PurvisAmp, which = ""): string | null {
  if (amp.volts.length < 2) return null;
  const low = amp.zones.filter((zone) => zoneVolts(zone).includes(25)).length;
  const high = amp.zones.filter((zone) => zoneVolts(zone).includes(70)).length;
  const n = (count: number) => `${count} ${count === 1 ? "zone" : "zones"}`;
  return `${head.name}'s Purvis amplifier${which} feeds ${n(low)} at 25 V and ${n(high)} at 70 V, but one amplifier output runs one line voltage. Set every speaker on it to one voltage, or feed the 25 V zones from a second amplifier and ARXM.`;
}
