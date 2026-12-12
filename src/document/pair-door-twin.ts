import type { Block } from "./device.ts";
import type { Typical } from "./typicals.ts";

/**
 * A Verkada reader or intercom door dropped on a pair of doors with crash bars takes the strike pair Typical: one
 * 24 VDC HES 9500 on the mullion for each leaf, on one lock supply output, both leaves released together, one motion
 * REX (library A44 for an AD34 on a controller, A45 for a TD53 that is the door's own controller). EDC's Norwood
 * modular building does every entrance this way (design REV A 11-13-2026, notes 2 to 5; scope In Scope 1 to 4).
 *
 * Only when the Block still draws its Verkada default (A6 for a reader, A9 for an intercom) and nothing was typed for
 * --typical. A32 (one strike, the bars' RX switches, Meadowbrook ES) stays for a job that types it: the two jobs split
 * on the REX and on the second strike (docs/research/rule-evidence-audit.md, owner's call).
 */
const TWINS: Readonly<Record<string, { readonly from: string; readonly code: string }>> = {
  "block-cr": { from: "lib-door-a6", code: "A44" },
  "block-ic": { from: "lib-door-a9", code: "A45" },
};

const PAIR = /\b(pair of doors|double doors?|pair doors?|two leaves|both leaves|double-door|pairs?)\b/i;
const CRASH_BAR = /\b(crash ?bars?|panic (bars?|hardware|devices?)|rim exit|exit devices?|push ?bars?)\b/i;

/** The words that say a pair of doors with crash bars: its Leaves field 2, or its description, hardware or Location. */
export function saysCrashBarPair(words: { readonly leaves?: string; readonly text: string }): boolean {
  const pair = words.leaves?.trim() === "2" || PAIR.test(words.text);
  return pair && CRASH_BAR.test(words.text);
}

export function pairDoorTwinCode(typicals: readonly Typical[], block: Pick<Block, "id" | "defaultTypicalId">, words: { readonly leaves?: string; readonly text: string }): string | null {
  const twin = TWINS[block.id];
  if (!twin || !saysCrashBarPair(words)) return null;
  const id = block.defaultTypicalId;
  const own = id === twin.from || typicals.some((t) => t.id === id && t.library?.id === twin.from);
  return own ? twin.code : null;
}
