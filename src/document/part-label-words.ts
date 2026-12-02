/**
 * A swapped part's name in the words around it. A Typical's heading, its operation paragraph and its notes name the
 * drawn part by its label ("Wired Motion Sensor on a Bosch Point"); a swap to another kind of part (a glass break from
 * M6, a barrier gate operator typed with --part-name) left the old name in all of them (blind test set 9, jobs 01 to 03).
 */

const esc = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whether a swap from label `was` to `now` renames the part in its words: the labels differ, and neither holds the
 * other ("Camera" to "Dome Camera" names the same thing, and swapping it would print "Dome Dome Camera").
 */
export function labelChanges(was: string, now: string): boolean {
  const a = was.trim().toLowerCase();
  const b = now.trim().toLowerCase();
  return !!a && !!b && a !== b && !a.includes(b) && !b.includes(a);
}

/** `text` with the whole phrase `was` (any case) as `now`. The same text when nothing names it. */
export function relabelWords(text: string, was: string, now: string): string {
  if (!labelChanges(was, now)) return text;
  return text.replace(new RegExp(`(^|[^A-Za-z0-9])${esc(was.trim())}(?![A-Za-z0-9])`, "gi"), (_all, lead: string) => `${lead}${now.trim()}`);
}

/** Words of the old label the new one lacks ("motion", "sensor" from Motion Sensor to Glass Break Detector). */
export function droppedLabelWords(was: string, now: string): string[] {
  if (!labelChanges(was, now)) return [];
  const words = (text: string): string[] => text.toLowerCase().split(/[^a-z]+/).filter((word) => word.length >= 4);
  const kept = new Set(words(now));
  return [...new Set(words(was))].filter((word) => !kept.has(word));
}

/** Whether `text` holds one of `words` as a whole word (any case, a plural too). */
export function namesAnyWord(text: string, words: readonly string[]): boolean {
  return words.some((word) => new RegExp(`(^|[^A-Za-z])${esc(word)}s?(?![A-Za-z])`, "i").test(text));
}

/** "Slide Gate Operator" as two name lines, the way the drawing stacks a part's name: ["Slide Gate", "Operator"]. */
export function nameLinesOf(label: string): string[] {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return words;
  let best = 1;
  for (let at = 1; at < words.length; at += 1) {
    const gap = (cut: number): number => Math.abs(words.slice(0, cut).join(" ").length - words.slice(cut).join(" ").length);
    if (gap(at) < gap(best)) best = at;
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}
