import type { BomItem } from "../bom-items.ts";
import type { CableType } from "../cable-types.ts";
import { campusPreampClosets } from "./paging-owner-gear.ts";

/**
 * The NQ-P0100 matrix mixer pre-amp `paging music` buys under Other Items is a Nyquist network device: it brings the
 * Bluetooth music onto the network (Bogen NQ-P0100 spec sheet: one RJ45 Ethernet port, PoE). Labor already counts it
 * as a device to set up (estimate.ts addOnLabor), but no cable reached it, so the Cable Schedule and the CAT 6 row
 * counted only the amplifiers and the phone (blind test set 3, job 04 bug 2). Each one bought takes one CAT 6 run (A1,
 * Isaiah's cabling rules: CAT 6 is always A1) to the switch in the closet its line names, as each amplifier does.
 * Not an option line, and none when the job has no A1 Cable Type to buy.
 */
/** `closetId`: the closet itself, when Plot knows it (the campus pre-amp kept with its amplifiers); else `closet` names it. */
export type PreampRun = { readonly tag: string; readonly code: string; readonly closet: string; readonly closetId?: string };

type Host = { readonly bomItems?: readonly BomItem[]; readonly cableTypes: readonly CableType[] };

export const PREAMP_PART = /^NQ-P0100$/i;

export function preampRuns(host: Host): PreampRun[] {
  const a1 = host.cableTypes.find((type) => type.code.toUpperCase() === "A1");
  if (!a1 || a1.existing || a1.byOthers) return [];
  const out: PreampRun[] = [];
  for (const item of host.bomItems ?? []) {
    if (item.option || !PREAMP_PART.test(item.partNumber.trim())) continue;
    for (let n = 0; n < Math.max(0, item.qty); n += 1) out.push({ tag: `PRE-${String(out.length + 1).padStart(2, "0")}`, code: a1.code, closet: item.note.trim() });
  }
  // The pre-amp a building paged from another building's head end keeps with its amplifiers takes its CAT 6 too.
  for (const room of campusPreampClosets(host as never)) out.push({ tag: `PRE-${String(out.length + 1).padStart(2, "0")}`, code: a1.code, closet: room.closet.name, closetId: room.closet.id });
  return out;
}
