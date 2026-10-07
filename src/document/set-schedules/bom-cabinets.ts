import type { Device } from "../device.ts";
import { homeClosetOf, type HomeClosetDoc } from "../links/closets.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import type { Typical } from "../typicals.ts";

/**
 * Paging amplifiers that ride in a cabinet already bought (bughunt 19). The
 * V17 head end's 10U cabinet draws "Space for a Second Amplifier", and so
 * does each V18 amplifier's own 10U cabinet. In one closet the amplifiers
 * (V18) fill the head end's spare space first, then pair up two to a
 * cabinet, so the Bill of Materials buys only the cabinets they fill.
 * Amplifiers with no closet each keep their own cabinet.
 */

/** The 10U cabinet both V17 and V18 list. */
export const PAGING_CABINET = "MA-EWR-10-17SD";

/** Amplifiers a V17 cabinet and a V18 cabinet each hold (the amplifier it ships for, plus the space for one more). */
const SPARE_IN_HEAD = 1;
const PER_AMP_CABINET = 2;

type Host = { readonly devices: readonly Device[] };

/** How many V18 cabinets the job need not buy. */
export function sharedAmpCabinets(host: Host, devices: readonly Device[], typicalOf: (device: Device) => Typical | null): number {
  const code = (device: Device): string => {
    const typical = typicalOf(device);
    return typical ? libraryCodeOf(typical) : "";
  };
  const closetOf = (device: Device): string | null => homeClosetOf(host as unknown as HomeClosetDoc, device)?.closet.id ?? null;
  const amps = new Map<string, number>();
  const heads = new Set<string>();
  for (const device of devices) {
    const which = code(device);
    if (which !== "V17" && which !== "V18") continue;
    const closet = closetOf(device);
    if (!closet) continue;
    if (which === "V17") heads.add(closet);
    else amps.set(closet, (amps.get(closet) ?? 0) + 1);
  }
  let saved = 0;
  for (const [closet, count] of amps) {
    const ride = Math.min(count, heads.has(closet) ? SPARE_IN_HEAD : 0);
    const own = Math.ceil((count - ride) / PER_AMP_CABINET);
    saved += count - own;
  }
  return saved;
}
