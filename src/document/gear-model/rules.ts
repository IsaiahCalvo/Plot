/**
 * The one set of equipment rules Sections G (wall fields) and H (panel
 * layouts) both read, so a closet's wall and its panel sheets never disagree.
 * Model-linking owns the closets and cables; these rules turn what lands in
 * a closet into gear:
 *
 * - Verkada controllers by door count (EDC's ClickUp rule, Isaiah 2026-10-02):
 *   an AC12 for one door, an AC43 for two to four, two AC43s for five to
 *   eight, an AC62 for nine to sixteen, then an AC62 per sixteen and the rest
 *   by the same rule. Each TD53 intercom door is its own controller: an AC12.
 * - Mercury and AMAG boards by reader count, two readers a board.
 * - One lock power supply per eight dry locks (Altronix ACM8 has eight
 *   outputs; LifeSafety M8 has eight).
 * - Patch panels of 24 ports and switches of 48, from the drops.
 * - The smallest wall rack that fits with a quarter spare, else a floor rack
 *   (rack-fill.ts reads RACK_SPARE).
 */

export type VerkadaModel = "AC12" | "AC42" | "AC43" | "AC62";

export const AC62_DOORS = 16;
export const AC43_DOORS = 4;
/** The AC42 and AC43 both run four doors. */
export const AC42_DOORS = AC43_DOORS;

/**
 * Verkada controllers for `doors` doors, largest first, then one AC12 for each
 * of `intercoms` intercom doors (counted in `doors`). Zero doors: one AC43,
 * the box a bare ACP on the plan stands for.
 */
export function verkadaControllers(doors: number, intercoms = 0): VerkadaModel[] {
  if (doors <= 0) return ["AC43"];
  const own = Math.max(0, Math.min(intercoms, doors));
  const out: VerkadaModel[] = [];
  let left = doors - own;
  while (left > AC62_DOORS) { out.push("AC62"); left -= AC62_DOORS; }
  if (left > 2 * AC43_DOORS) out.push("AC62");
  else if (left > 1) for (let k = 0; k < Math.ceil(left / AC43_DOORS); k += 1) out.push("AC43");
  else if (left === 1) out.push("AC12");
  for (let k = 0; k < own; k += 1) out.push("AC12");
  return out;
}

/** Boards for `readers` readers, two a board, at least one. */
export function boardCount(readers: number, perBoard = 2): number {
  return Math.max(1, Math.ceil(readers / perBoard));
}

/** Lock power supplies for `dryLocks` locks on supplies of `outputs` outputs. */
export function lockSupplyCount(dryLocks: number, outputs = 8): number {
  return Math.ceil(dryLocks / outputs);
}

export const PORTS_PER_PANEL = 24;
export const PORTS_PER_SWITCH = 48;

/** Switches for `drops` drops: enough 48-port switches, never fewer than he placed. */
export function switchCount(drops: number, placed = 0): number {
  return Math.max(Math.ceil(drops / PORTS_PER_SWITCH), placed);
}

/** Spare rack units kept free: a quarter of what is used, two at least. */
export function rackSpare(used: number): number {
  return Math.max(2, Math.ceil(used / 4));
}
