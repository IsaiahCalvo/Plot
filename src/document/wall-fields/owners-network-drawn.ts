import { closetSettingOf } from "../closet-network.ts";
import type { GearKind } from "./catalog.ts";
import type { WallFieldHost } from "./closets.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * What a new wall layout draws in a closet on the owner's network (KAL-612 fixes 96, blind test set 6 job 02 gap 7).
 *
 * Plot sizes a rack, switch, patch panels, PDU and UPS for every closet, so the BOM and the Patching Schedule know
 * where each drop lands. When the closet's network is by others and every one of those boxes is by others, the wall
 * layout and the rack elevation leave them off: the wall shows only what the contractor hangs.
 *
 * Evidence:
 * - Schneider, Project Galaxy Package 1 SEC-G01-P1 and SEC-G02-P1 (closets C1W.TR and C1E.TR, network by others):
 *   fire-rated plywood, the unified enclosures, the 4 in. wiring trough, 2 in. EMT and the fire alarm tie-in. No rack,
 *   switch, patch panel, UPS or recorder, though the closets hold the owner's network.
 * - EDC, Avon (ClickUp rebuild 05, gap log "rack, switch and PDU print by others though the originals name none of
 *   them") and Manchester phase 3 (rebuild 32 gap 17: by-others rack, PDU, UPS and cable manager hidden by hand).
 *
 * Only a closet he set to the owner's network (`closet wall <job> MDF --network others`). A closet left on Plot's
 * default riser words ("SW (By Others)") keeps its rack drawn, by others, as before: Plot does not know who
 * furnishes it, and the merged Section G numbering tests pin those pages (owner's call, rule-evidence-audit.md).
 *
 * Kept as before: a rack he picked (`closet wall --rack 18`, or a hand change on the rack frame), the owner's existing
 * rack (`--rack existing`, where the gear by others still needs room listed), an existing wall (its own column), and a
 * rack that holds anything the contractor furnishes (an EDC patch panel or recorder: the elevation shows where it goes).
 */

/** The network boxes Plot pictures for the owner's network. Gear a Device's Typical draws, or a box he added, stays. */
const NETWORK_KINDS: ReadonlySet<GearKind> = new Set<GearKind>(["rack", "patchPanel", "networkSwitch", "cableManager", "fiberEnclosure", "pdu", "ups", "nvr"]);

const ownersBox = (g: GearItem): boolean => g.byOthers && NETWORK_KINDS.has(g.kind) && !g.inTypical && !g.added;

/** True when the closet's network gear is all the owner's and the wall layout leaves it off. */
export function ownersNetworkOffWall(host: WallFieldHost, gear: ClosetGear): boolean {
  const setting = gear.closet.setting ?? { key: gear.closet.key };
  if (closetSettingOf(host, gear.closet.key)?.network !== "others" || setting.wall === "existing" || gear.closet.enclosure) return false;
  if ((setting.rack ?? "auto") !== "auto" && setting.rack !== "none") return false;
  const rack = gear.rack;
  if (rack) {
    if (rack.frame.hand?.length || !ownersBox(rack.frame)) return false;
    if (!rack.items.every(ownersBox)) return false;
  }
  return Boolean(rack) || gear.wall.some(ownersBox);
}

/** The closet's gear as its wall layout draws it: the owner's network boxes left off (see above). */
export function drawnClosetGear(host: WallFieldHost, gear: ClosetGear): ClosetGear {
  if (!ownersNetworkOffWall(host, gear)) return gear;
  return { ...gear, rack: null, wall: gear.wall.filter((g) => !ownersBox(g)) };
}
