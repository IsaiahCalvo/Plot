import type { PlanWord } from "./plan-places.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * The job's own tax lots, read off the plan's words (blind test 5 job 01, Red Bank Marine Park, round 7 bug 1). A site
 * plan names the lots its work covers, and labels each lot it draws:
 *
 * - Red Bank's bid plan (RB202, sheet 8 of 18) lists "BLOCK 9, LOTS, 5, 5.01, 5.02 & 5.04" in its title block, and labels
 *   the lots on its parcels layer "N/F BOROUGH OF RED BANK MARINE PARK BLOCK 9 LOT 5.01", "BLOCK 9 LOT 5.02 RIPARIAN
 *   GRANT", and the neighbors "N/F MONMOUTH BOAT CLUB UNION STREET BLOCK 9 LOT 2.01".
 * - The great lawn's lot is labeled "BLOCK 9 LOT 5.02" and holds no camera, so joining only the lots that hold cameras
 *   left it out, and the six pole cameras read 100% of a park missing its lawn.
 *
 * A plain rule, no guessing: a run of words that names one block and two lots or more ("BLOCK 9, LOTS 5, 5.01 & 5.04")
 * and stands on no lot is the job's list. A label that names one block and one lot ("BLOCK 9 LOT 5.02") marks the lot it
 * stands in. Only a label whose block and lot the list names marks one of the job's own lots.
 */

type P = ConePoint;

const NUM = String.raw`\d+(?:\.\d+)?`;
/** One block and its lots: "BLOCK 9, LOTS, 5, 5.01, 5.02 & 5.04", "BLOCK 9 LOT 5.02", "BLK. 12 LOTS 3 AND 4". */
const BLOCK_LOTS = new RegExp(String.raw`\b(?:BLOCK|BLK\.?)\s*(${NUM})\s*,?\s*LOTS?\s*,?\s*(${NUM}(?:\s*(?:,|&|AND)\s*${NUM})*)`, "i");

/** The block and lots one run of words names, as "9/5.02" keys; empty when it names none. */
export function blockLotKeys(text: string): string[] {
  const hit = BLOCK_LOTS.exec(text.replace(/\s+/g, " "));
  if (!hit) return [];
  const block = Number(hit[1]);
  return [...hit[2]!.matchAll(new RegExp(NUM, "g"))].map((one) => `${block}/${Number(one[0])}`);
}

/** The middle of a run of words. */
const middle = (word: PlanWord): P => ({ xIn: (word.x0 + word.x1) / 2, yIn: (word.y0 + word.y1) / 2 });

/**
 * The spots of the plan's lot labels that name one of the job's own lots, for joinLots' `siteMarks`. `onLot` says
 * whether a spot stands on a lot the plan draws: the job's list stands on none (a title block), a label stands on its lot.
 * Empty when the plan lists no lots of its own.
 */
export function jobLotMarks(words: readonly PlanWord[], onLot: (p: P) => boolean): P[] {
  const runs = words.map((word) => ({ word, keys: blockLotKeys(word.text) })).filter((one) => one.keys.length > 0);
  const listed = new Set(runs.filter((one) => one.keys.length > 1 && !onLot(middle(one.word))).flatMap((one) => one.keys));
  if (listed.size === 0) return [];
  return runs.filter((one) => one.keys.length === 1 && listed.has(one.keys[0]!)).map((one) => middle(one.word));
}
