import { deviceField, type Device } from "./device.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import type { Typical } from "./typicals.ts";

/**
 * How many leaves a door Device has: 2 when its Leaves field says so (a pair on a single-door Typical, Whippany
 * Actuation, ClickUp job 95 gap 2), or when its Typical draws a pair (the wiring's opening "pair", as A15, A32, B7
 * and B8 do: Davion's double doors, Meadowbrook ES hub job 167 gap 4, Linden PAL hub job 97, Guardian Moonachie hub
 * job 137 gap 3); else 1. A Typical row marked one per leaf buys this many times its count.
 */
export function deviceLeaves(device: Pick<Device, "fields">, typical: Typical | undefined): number {
  if (deviceField(device, "leaves") === "2") return 2;
  const context = typical ? (typicalWiring(typical)?.context as { opening?: string } | undefined) : undefined;
  return context?.opening === "pair" ? 2 : 1;
}

/** The door contact (door position switch) row words. */
const CONTACT_ROW = /\b(door contact|door position)\b/i;
/** A row of door hardware a pair Typical puts on each leaf: a lock, strike, exit device or power transfer. */
const LOCK_ROW = /\b(lock|strike|maglock|exit device|power transfer)\b/i;

/** True when the Device's own Leaves field makes a pair of a Typical that draws one door and marks no row per leaf. */
function pairOnSingleDoor(device: Pick<Device, "fields">, typical: Typical | undefined): boolean {
  if (!typical || deviceField(device, "leaves") !== "2" || typical.parts.some((row) => row.perLeaf)) return false;
  return (typicalWiring(typical)?.context as { opening?: string } | undefined)?.opening !== "pair";
}

/**
 * How many of a Typical row a Device buys per row count: its leaves for a row marked one per leaf, and on a pair typed
 * on a single-door Typical that marks no row per leaf, its door contact once per leaf. The engineer's pairs put a contact
 * on each leaf (blind test set 10 job 02, G001 detail 2) and the lock and power transfer on one ("Other than main entry,
 * all new electrified hardware shall be on one leaf"), so Plot buys one of each of those (an owner's call in
 * docs/research/rule-evidence-audit.md, KAL-612 fixes 163). `--leaves 2` had bought nothing twice.
 */
export function rowLeaves(row: { readonly perLeaf?: boolean; readonly description: string }, device: Pick<Device, "fields">, typical: Typical | undefined): number {
  if (row.perLeaf) return deviceLeaves(device, typical);
  return pairOnSingleDoor(device, typical) && CONTACT_ROW.test(row.description) ? 2 : 1;
}

/**
 * The reply's words for a pair typed on a single-door Typical (`--leaves 2`): what Plot buys twice, or that it can't.
 * None when the Typical marks rows per leaf or draws a pair itself.
 */
export function pairLeavesHint(device: Pick<Device, "fields" | "name">, typical: Typical | undefined): string | null {
  if (!pairOnSingleDoor(device, typical)) return null;
  const code = `${typical!.family}${typical!.number}`;
  if (typical!.parts.some((row) => CONTACT_ROW.test(row.description) && !row.byOthers)) {
    // An alarm door contact has no lock: its pair is two contacts in series on one zone (KAL-612 fixes 167 item 6; the
    // reply named a lock, a power transfer, B9 and A63 on I47, blind test set 10 job 04 round 2 gap 6). Ptarmigan E401
    // note 9: "door contacts installed on double doors shall be daisy chained together".
    if (typical!.kind === "alarm" || !typical!.parts.some((row) => LOCK_ROW.test(row.description))) {
      return `${device.name} is a pair of doors on ${code}, which draws one door. Plot buys a door contact for each leaf and wires the two in series on one zone, so the pair is one point.`;
    }
    return `${device.name} is a pair of doors on ${code}, which draws one door. Plot buys a door contact for each leaf, and one lock and power transfer on the active leaf. For a lock on each leaf, pick a pair Typical, like B9, or A63 with a door station.`;
  }
  return `Plot can't make ${device.name} a pair on ${code}: no row of ${code} goes on each leaf. Pick a pair Typical, like B9, or mark each row that goes on each leaf with typical edit --patch (perLeaf true).`;
}
