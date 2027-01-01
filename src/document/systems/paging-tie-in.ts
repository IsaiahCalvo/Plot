import { deviceField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { systemHead } from "../closet-homes.ts";
import type { SystemHost } from "./host.ts";
import { isAmplifier, isCommandSpeaker, isIpSpeaker, isPagingSpeaker, isStationSpeaker } from "./paging-zones.ts";

/**
 * A speaker-only add-on (KAL-695): new speakers that tie into the owner's existing paging, with no zone, amplifier,
 * head end, riser or cable of EDC's drawn. NWR7 (blind test 05, SO 118541): EDC's Layouts pp.1 to 4 and Elements
 * list show 24 LENSSPKR2 speakers and nothing else. Hazlet (ClickUp rebuild 24): "paging additions on each school's
 * existing PA (no new head ends) ... the new speakers tie into existing loops". Elmwood Park (132) and Watchung (19)
 * name their zones, so they keep the zone rules.
 *
 * A speaker ties in when it is new, names no Zone, is not on the network or a classroom station, and the job brings
 * no amplifier or paging head end of its own and names no Zone on any speaker. Add a new AMP or PA, or type a Zone on
 * any speaker, and the zone rules come back for all of them (a speaker left out of a zoned job is a slip, not an add-on).
 */

/** Pathway words on a tie-in speaker's cable row. */
export const TIE_IN_PATHWAY = "Tie into the existing paging line: field measure";
/** Where a tie-in speaker's cable ends, in the Termination Location and To cells. */
export const TIE_IN_CLOSET = "Existing paging line";
export const TIE_IN_TO = "Nearest existing speaker, field verify";

type Host = Pick<SystemHost, "stencil" | "devices" | "typicals" | "cableTypes">;

const cache = new WeakMap<readonly Device[], { typicals: unknown; ownHead: boolean }>();

/** True when the job brings a new amplifier or paging head end of its own, or names a Zone on a new speaker. */
export function jobHasOwnPagingHead(host: Host): boolean {
  const known = cache.get(host.devices);
  if (known && known.typicals === host.typicals) return known.ownHead;
  const ownHead = host.devices.some((d) => isWork(d) && (systemHead(host, d) === "amp" || systemHead(host, d) === "pa" || isAmplifier(host, d)))
    || host.devices.some((d) => isWork(d) && deviceField(d, "zone").trim() !== "" && isPagingSpeaker(host as unknown as SystemHost, d));
  cache.set(host.devices, { typicals: host.typicals, ownHead });
  return ownHead;
}

/** True when this speaker ties into the owner's existing paging (see above). */
export function tiesIntoExistingPaging(host: Host, device: Device): boolean {
  if (!isWork(device) || deviceField(device, "zone").trim()) return false;
  const system = host as unknown as SystemHost;
  if (!isPagingSpeaker(system, device) || isIpSpeaker(system, device) || isStationSpeaker(host, device) || isCommandSpeaker(system, device)) return false;
  return !jobHasOwnPagingHead(host);
}

/** The tie-in speakers of a job, in job order. */
export function tieInSpeakers(host: Host): Device[] {
  if (jobHasOwnPagingHead(host)) return [];
  return host.devices.filter((d) => tiesIntoExistingPaging(host, d));
}

/** The job check's hint for a speaker-only add-on: a note, never a fault, so a forgotten head end still shows. */
export function tieInHint(host: Host): string | null {
  const speakers = tieInSpeakers(host);
  if (!speakers.length) return null;
  const many = speakers.length > 1;
  return `${speakers.length} new ${many ? "speakers tie" : "speaker ties"} into the owner's existing paging, so Plot asks for no zone, amplifier or home run. If this job brings its own head end, add a PA or AMP and type each speaker's Zone.`;
}
