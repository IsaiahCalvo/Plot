import type { NamedRing } from "./camera-gaps.ts";

/**
 * Buildings and parking lots the plan's own words name (blind test 5 job 01, Red Bank Marine Park, round 4: the bid plan
 * reads "MASONRY BUILDING" beside the electrical cabinet and "HMA PARKING LOT" in both lots, yet `camera coverage` put
 * domes only on areas outlined by hand, and job check's UPS hint said nothing indoors was near the box). EDC's Red Bank
 * layout (RB MARINE PARK Layout 7/30/2025, p.1) hangs four domes on that building, which holds its IDF, and rings the
 * lots with domes. A word's box stands in for the building or lot: Plot knows no outline, so a dome goes on the side of
 * the box that faces its gap, and the words say to check the spot on the plan.
 */

/** A run of the plan's words, its box in Viewport inches. */
/** A run of the plan's words, its box in Viewport inches. `turned`: printed on a slant or upright (its box still runs flat). */
export type PlanWord = { readonly text: string; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly turned?: boolean };

const BUILDING = /\b(?:BUILDING|BLDG|COMFORT STATION|REST ?ROOMS?|BATH ?ROOMS?|BATH ?HOUSE|TOILETS?|PAVILION|CONCESSIONS?|BOAT ?HOUSE|FIELD ?HOUSE|GARAGE)\b/i;
const LOT = /\b(?:PARKING (?:LOT|AREA)|CAR PARK)\b/i;
/**
 * A light pole the plan marks: the whole run of words is "LP", "LP BASE", "LIGHT POLE" or the like, existing or new.
 * A bollard light, a spotlight or a flag pole is no place for a camera, and a word with a number in it (a low point's
 * grade, "LP 12.35") is no pole. Red Bank's bid plan marks each park light "LP" (blind test 5 job 01, round 6 gap 1).
 */
const LIGHT_POLE = /^(?:(?:EX(?:ISTING|\.)?|PROP(?:OSED|\.)?|NEW)\s+)?(?:LP|L\.P\.|LIGHT\s*POLE|POLE\s+LIGHT|LT\.?\s*POLE)(?:\s+BASE)?(?:\s*\(TYP\.?\))?$/i;
/** A sign, a note, a tax lot ("BLOCK 9 LOT 5") or a long note names no place to hang a camera. */
const NOT_A_PLACE = /^\s*(?:SIGN|NOTE)\b|\bNO PARKING\b|\bBLOCK\s+\d/i;
const LONGEST = 40;

export type PlanPlaceKind = "building" | "lot" | "pole";

/** "building", "lot" or "pole" (a light pole) when a run of words names one, else null. */
export function planPlaceKind(text: string): PlanPlaceKind | null {
  const words = text.replace(/\s+/g, " ").trim();
  if (!words || words.length > LONGEST || NOT_A_PLACE.test(words)) return null;
  if (LIGHT_POLE.test(words)) return "pole";
  if (BUILDING.test(words)) return "building";
  return LOT.test(words) ? "lot" : null;
}

/** The buildings and lots the plan names, each its words' box as a ring. `kinds` keeps only some; light poles on request. */
export function planPlaces(words: readonly PlanWord[], kinds: readonly PlanPlaceKind[] = ["building", "lot"]): NamedRing[] {
  return words.flatMap((word) => {
    const kind = planPlaceKind(word.text);
    if (!kind || !kinds.includes(kind) || !(word.x1 > word.x0) || !(word.y1 > word.y0)) return [];
    const ring = [{ xIn: word.x0, yIn: word.y0 }, { xIn: word.x1, yIn: word.y0 }, { xIn: word.x1, yIn: word.y1 }, { xIn: word.x0, yIn: word.y1 }];
    return [{ name: word.text.replace(/\s+/g, " ").trim(), ring, fromPlan: kind }];
  });
}

/** Short words a plan writes in capitals that read as plain words, not as an abbreviation such as HMA or CMU. */
const SHORT_WORDS = new Set(["A", "AN", "AND", "AT", "BY", "CAR", "NEW", "OF", "OLD", "ON", "THE", "TO", "LOT", "BOX", "BUS", "MAN", "SEA", "WAY", "EAST", "WEST"]);

/**
 * A place in the plan's own words as the app writes it into its own sentence: "MASONRY BUILDING" reads "the masonry
 * building", "HMA PARKING LOT" "the HMA parking lot" (Red Bank Marine Park, blind test 5 round 5, bug 1: G02 and the BOM
 * printed "In MASONRY BUILDING"; docs/ui/writing-rules.md asks for plain sentence case). Only words in all capitals
 * change: a word of four letters or more with a vowel, or a short plain word, goes to lower case, and the rest (an
 * abbreviation, a word with a digit) stays as the plan writes it. Words already in mixed case are the plan's own and stay.
 */
export function planWordsInSentence(text: string): string {
  const words = text.replace(/\s+/g, " ").trim();
  if (!words || /[a-z]/.test(words) || !/[A-Z]/.test(words)) return words;
  const low = words
    .split(" ")
    .map((word) => {
      const letters = word.replace(/[^A-Z]/g, "");
      if (/\d/.test(word) || letters.length === 0) return word;
      const plain = SHORT_WORDS.has(letters) || (letters.length >= 4 && /[AEIOUY]/.test(letters));
      return plain ? word.toLowerCase() : word;
    })
    .join(" ");
  return /^(?:the|a|an)\s/.test(low) ? low : `the ${low}`;
}
