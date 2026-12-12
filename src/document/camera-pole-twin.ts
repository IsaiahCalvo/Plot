import type { Block } from "./device.ts";
import type { Typical } from "./typicals.ts";

/**
 * A Verkada camera whose Location names a pole takes EDC's pole Typical for it, not the wall or pendant Typical its
 * Block draws: a pole mount (ACC-MNT-POLE-1) and the pole box with its surge protector. Carteret Chrome Park (blind
 * test 3 job 01): every one of EDC's 18 cameras hangs on a light pole, and the Verkada Calculator 3.7 Bill of
 * Materials buys 18 ACC-MNT-POLE-1, 4 ACC-MNT-SJBOX-1 for the 4 CB62-TE, 11 ACC-MNT-HPEND-1 for the 11 CH63-E, 1
 * ACC-MNT-YPEND-1 for the CY63-E and ACC-MNT-XLARM-1 for the arms; round 3 placed a CB62-TE at "Pole 1" and Plot gave
 * it Q7, the exterior wall. The dome on a pole (N12) is the owner's ruling of 2026-10-02 (Hillsdale).
 *
 * The Block's own library Typical, by library id, and the library code of its pole twin.
 */
export const POLE_TWINS: Readonly<Record<string, { readonly ownId: string; readonly poleCode: string }>> = {
  "block-vk-cb62": { ownId: "lib-camera-vk-q5", poleCode: "Q16" },
  "block-vk-cb62te": { ownId: "lib-camera-vk-q7", poleCode: "Q17" },
  "block-vk-ch63": { ownId: "lib-camera-vk-r5", poleCode: "R17" },
  "block-vk-cy63": { ownId: "lib-camera-vk-r6", poleCode: "R21" },
  "block-vk-cp63": { ownId: "lib-camera-vk-s2", poleCode: "S1" },
  "block-vk-cd63e": { ownId: "lib-camera-vk-n18", poleCode: "N12" },
};

/** A Location that names a pole: "Pole 3", "Light pole by the gate", "Pole 6, Union St utility pole". */
export const POLE_LOCATION = /\bpoles?\b/i;

/**
 * The library code a new camera of this Block takes for its Location: its pole twin when the Location names a pole
 * and the Block still draws its own Typical. Null otherwise: a Location with no pole keeps the Block's Typical.
 */
export function poleTwinCode(typicals: readonly Typical[], block: Pick<Block, "id" | "defaultTypicalId">, location: string): string | null {
  const twin = POLE_TWINS[block.id];
  if (!twin || !POLE_LOCATION.test(location)) return null;
  const id = block.defaultTypicalId;
  const own = id === twin.ownId || typicals.some((t) => t.id === id && t.library?.id === twin.ownId);
  return own ? twin.poleCode : null;
}
