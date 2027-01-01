import type { Device } from "../device.ts";
import { homeClosetOf, type HomeClosetDoc } from "../links/closets.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import type { Typical } from "../typicals.ts";

/**
 * Paging amplifiers that ride in a cabinet already bought (bughunt 19). The
 * V17 head end's 10U cabinet draws "Space for a Second Amplifier", and so
 * does each V18 amplifier's own 10U cabinet. In one closet the amplifiers
 * (V18) fill the head end's spare space first, then pair up two to a
 * cabinet, so the Bill of Materials buys only the cabinets they fill. In a closet with a head end's cabinet, the
 * amplifiers past its spare space hang on the backboard on Bogen's own wall mounts, with no second cabinet (EDC's OWNCS
 * Nyquist PA Option A, p.1: "Wall-mount all five amps on the adjoining backboard with maker heat/ventilation gaps. Keep
 * SYSCTRL in the SR25UB cabinet", "(3) Supplied NQ Wall Mounts"; blind test set 2 job 08).
 * Amplifiers with no closet each keep their own cabinet, unless the head end
 * has no closet either: then they ride in its cabinet (Schroth School, hub job
 * 99: the head end was on no plan). A head end whose own amplifier the AMP
 * Devices replace holds two of them, its amplifier's space and the spare.
 */

/** A Typical that puts its amplifier in the school's existing rack (Linwood, hub job 112 gap 6): no cabinet for it. */
export function inExistingRack(typical: Pick<Typical, "title" | "subtitle"> | null | undefined): boolean {
  return !!typical && /\bexisting\b[^.]*\brack\b/i.test(`${typical.title} ${typical.subtitle}`);
}

/** The 10U cabinet both V17 and V18 list. */
export const PAGING_CABINET = "MA-EWR-10-17SD";

/** Amplifiers a V17 cabinet and a V18 cabinet each hold (the amplifier it ships for, plus the space for one more). */
const SPARE_IN_HEAD = 1;
const PER_AMP_CABINET = 2;

type Host = { readonly devices: readonly Device[] };

/** How many V18 cabinets the job need not buy. */
export function sharedAmpCabinets(host: Host, devices: readonly Device[], typicalOf: (device: Device) => Typical | null, ampUnused: (device: Device) => boolean = () => false, ownersRack: (device: Device) => boolean = () => false): number {
  const code = (device: Device): string => {
    const typical = typicalOf(device);
    return typical ? libraryCodeOf(typical) : "";
  };
  const closetOf = (device: Device): string | null => homeClosetOf(host as unknown as HomeClosetDoc, device)?.closet.id ?? null;
  const amps = new Map<string, number>();
  const heads = new Map<string, number>();
  const loose: Device[] = [];
  for (const device of devices) {
    const which = code(device);
    if (which !== "V17" && which !== "V18") continue;
    // In the existing rack: it buys no cabinet, so it shares none (Rumson, hub job 145 gap 1).
    // So does one in a closet whose rack is the owner's (blind test set 2, job 05; paging-owner-gear.ts).
    if (inExistingRack(typicalOf(device)) || ownersRack(device)) continue;
    const closet = closetOf(device) ?? "";
    if (which === "V17") heads.set(closet, (heads.get(closet) ?? 0) + SPARE_IN_HEAD + (ampUnused(device) ? 1 : 0));
    else if (closet) amps.set(closet, (amps.get(closet) ?? 0) + 1);
    else loose.push(device);
  }
  // Amplifiers on no closet ride a head end on no closet; with none, each keeps its own cabinet.
  if (heads.has("") && loose.length > 0) amps.set("", loose.length);
  let saved = 0;
  for (const [closet, count] of amps) {
    const ride = Math.min(count, heads.get(closet) ?? 0);
    const onBackboard = closet !== "" && (heads.get(closet) ?? 0) > 0;
    const own = onBackboard ? 0 : closet ? Math.ceil((count - ride) / PER_AMP_CABINET) : count - ride;
    saved += count - own;
  }
  return saved;
}
