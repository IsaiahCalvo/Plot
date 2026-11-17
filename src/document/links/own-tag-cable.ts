import { FLOOR_IN_TAG } from "../floor-label.ts";

/**
 * Whether a Device's cables carry the Device's own tag, not its Type's label rule (KAL-692).
 *
 * EDC names a cable for the camera it feeds when the plan has its own tags: Bellmawr's set prints
 * "INT-1 / NEW CAT6" beside each camera, with no other cable tag, and INT-1 restarts in each school
 * (blind test 02, EDC design pp.1 to 4). Before this, INT-1's cable printed C-01-21 off its place in
 * Plot's count, and the same C-01-21 in each school.
 *
 * Plot's own tags keep the rule, so a job tagged C-1-01 still prints C-01-01:
 * - a tag in Plot's form, head, floor, number (C-1-01, SPK-P1-003), on any floor;
 * - a tag with area letters under the rule's own head (C-CH-07, St John's gap 2);
 * - a door's cables (CR-D-xx-yy), which are named for the door, not the reader (Schneider SE-011);
 * - a zone line (ZN) or a PIM run, which are named for the amplifier or the PIM;
 * - a cellular booster's coax (J codes), which runs in legs through taps and splitters: EDC's Black Horse Pike
 *   set tags its antennas DM-ANT-13 and PAN-ANT-13 yet prints their coax IN-01-xx (hub job 169 gap 11).
 */
const COAX = /^J\d+$/i;
const PLOT_FORM = new RegExp(`^[A-Za-z][A-Za-z0-9]*-(?:${FLOOR_IN_TAG})-\\d{1,4}$`);

export function cableFollowsTag(name: string, head: string, tail = "", cableCodes: readonly string[] = []): boolean {
  const tag = name.trim();
  if (cableCodes.some((code) => COAX.test(code.trim()))) return false;
  if (!tag || !head || /^(PIM|ZN)$/i.test(head) || /^D-/i.test(tail)) return false;
  if (PLOT_FORM.test(tag)) return false;
  const area = /^([A-Za-z]+)-[A-Za-z][A-Za-z0-9]*-\d+$/.exec(tag);
  return !(area && area[1]!.toUpperCase() === head.toUpperCase());
}

