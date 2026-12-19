import type { Block } from "./device.ts";

/**
 * The library Typical a desk station takes by its Model when he names no Typical: an Aiphone IX-MV7-HB-L is K3 and a
 * Grandstream GSC3570 is K4 (KAL-612 fixes 129). Harrison Rec Center (blind test set 8 job 03) placed its
 * "IX-MV7-HB-L video master station" on the DS Block with no Typical, so the BOM read "Desk stations, no Typical yet",
 * no intercom detail printed and the station had no cable until typed by hand (gaps.md gap 5). A blank Model, or any
 * other (Verkada's iPad, the IX-MV7-W EDC buys as a row), keeps the Block's own default.
 */
const BY_MODEL: readonly [RegExp, string][] = [
  [/\bIX-?MV7-?HB-?L\b/i, "K3"],
  [/\bGSC-?3570\b/i, "K4"],
];

export function masterStationTwinCode(block: Pick<Block, "categoryId">, model: string | undefined): string | null {
  if (block.categoryId !== "desk-stations" || !model?.trim()) return null;
  return BY_MODEL.find(([pattern]) => pattern.test(model))?.[1] ?? null;
}
