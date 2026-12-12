import { cableTypeByCode, type CableType } from "./cable-types.ts";

/**
 * A heavier cable on a single-point module's data loop: the same number of conductors in a wire as thick or thicker
 * than the loop cable its Typical draws, so it lands on the same loop terminals and the loop goes on through it.
 *
 * NAPCO gives each BSLC run's length by its wire size and tells you to use heavier wire for a longer run (tech FAQ 460,
 * "Burglary SLC": 22 AWG 750 ft, 18 AWG 2,000 ft, 16 or 14 AWG 3,000 ft at 42 devices); Bosch does the same for a B299's
 * POPIT loops (B299 installation guide 3.4: 1,800 ft on 22 AWG, 4,600 ft on 18 AWG). Plot's run-length note says "Set
 * heavier cable on those runs' modules". Blind test set 10 job 04 round 4: E2 (18/2) on the 21 contacts of a 1,195 ft
 * run took each one off the loop as its own home run, and Issue failed "E2 cable is not in Typical I47's wiring" 51
 * times; D1 (18/4) on the 22/4 (D4) detectors did the same.
 */
export function heavierLoopCable(types: readonly CableType[], code: string, loopCode: string): boolean {
  if (!code.trim() || !loopCode.trim()) return false;
  if (code.trim().toUpperCase() === loopCode.trim().toUpperCase()) return true;
  const mine = wireOf(cableTypeByCode(types, code));
  const loop = wireOf(cableTypeByCode(types, loopCode));
  return !!mine && !!loop && mine.conductors === loop.conductors && mine.awg <= loop.awg;
}

/** "22AWG – 1P" is two 22 AWG conductors, "18AWG – 4C" four 18 AWG; null when the words give no size or count. */
function wireOf(type: CableType | undefined): { awg: number; conductors: number } | null {
  if (!type) return null;
  const words = type.description;
  const awg = /(\d{2})\s*AWG/i.exec(words);
  const count = /(\d+)\s*([PC])\b/i.exec(words.replace(/\d{2}\s*AWG/gi, ""));
  if (!awg || !count) return null;
  return { awg: Number(awg[1]), conductors: Number(count[1]) * (count[2]!.toUpperCase() === "P" ? 2 : 1) };
}
