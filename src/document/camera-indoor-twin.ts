import type { Block } from "./device.ts";
import type { Typical } from "./typicals.ts";
import { inOutWord } from "./set-schedules/camera.ts";

/**
 * An outdoor-rated camera hung inside takes its maker's indoor mount, not the outdoor wall mount its Block draws
 * (KAL-695). Del Campo Foods (blind test 03): EDC's Scope puts CAM-01 to CAM-08, all WV-S25500-V3LN domes, "inside
 * warehouse" on wood trusses, and its i-PRO calculator buys WV-QJB501-W base brackets and no surge protector; Plot
 * drew N9, the exterior wall with a Ditek surge protector and no bracket.
 *
 * The Block's own library Typical, by library id, and the library code of its indoor twin.
 */
export const INDOOR_TWINS: Readonly<Record<string, { readonly outdoorId: string; readonly indoorCode: string }>> = {
  "block-ip-s25500": { outdoorId: "lib-camera-ip-n9", indoorCode: "N41" },
  // KAL-738: the outdoor fisheyes draw under an exterior soffit; hung inside, they take R1's inside ceiling.
  "block-ip-s4576la": { outdoorId: "lib-camera-ip-p10", indoorCode: "P11" },
  "block-ip-s4576": { outdoorId: "lib-camera-ip-p4", indoorCode: "P12" },
  // Blind test 2, job 04 bug 1: the S4556L fisheyes in a store's rooms take the interior recessed ceiling.
  "block-ip-s4556": { outdoorId: "lib-camera-ip-p2", indoorCode: "P13" },
  "block-ip-s4556la": { outdoorId: "lib-camera-ip-p7", indoorCode: "P14" },
};

/**
 * The library code a new camera of this Block takes for its Location: its indoor twin when the Location names a room
 * or says inside (and no weather word), and the Block still draws its own outdoor Typical. Null otherwise: a blank
 * Location keeps the Block's Typical, as KAL-677's In/Out rule reads it.
 */
export function indoorTwinCode(typicals: readonly Typical[], block: Pick<Block, "id" | "defaultTypicalId">, location: string): string | null {
  const twin = INDOOR_TWINS[block.id];
  if (!twin || !location.trim() || inOutWord(location, true) !== "Indoor") return null;
  const id = block.defaultTypicalId;
  const own = id === twin.outdoorId || typicals.some((t) => t.id === id && t.library?.id === twin.outdoorId);
  return own ? twin.indoorCode : null;
}
