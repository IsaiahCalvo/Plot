/**
 * A speaker's tap as it is typed: "1", "1/2", "2.5 W", or the words the
 * schedule shows back, "5 W @ 70 V". Its own file so the schedule's check
 * (schedule.ts) and the paging sums (paging-zones.ts) read one rule.
 */

/** "1W" -> 1, "1/2W" -> 0.5, "5 W @ 70 V" -> 5; null for anything else. */
export function wattsText(text: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*(?:w|watts?)?\s*(?:@\s*(?:70|25)\s*v)?\s*$/i.exec(text);
  if (!m) return null;
  const w = m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1]);
  return Number.isFinite(w) && w > 0 ? w : null;
}

const FRACTIONS: Readonly<Record<string, string>> = { "0.5": "1/2", "0.25": "1/4", "0.125": "1/8" };

/** 0.5 -> "1/2", 0.25 -> "1/4", 0.125 -> "1/8", as Bogen's taps read; others plain. */
export const tapWords = (w: number): string => FRACTIONS[String(w)] ?? String(Math.round(w * 100) / 100);

/** Why a typed Tap can't be used, or null. Blank follows the speaker's Typical. */
export function tapProblem(value: string): string | null {
  if (value.trim() === "" || wattsText(value) !== null) return null;
  return "Type the tap in watts, like 1 or 1/2. Clear the cell to follow the speaker's Typical.";
}
