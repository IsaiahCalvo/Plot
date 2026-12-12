/**
 * Find and replace words (AutoCAD's FIND with Replace): where one string sits in
 * one text, by Match case and Whole word, and the text with it replaced. Pure.
 */

export type ReplaceOptions = {
  /** Only the same capitals match ("CAT6" does not find "cat6"). Absent: any case. */
  readonly matchCase?: boolean;
  /** Only a whole word matches ("TYP" does not find "TYPICAL"). Absent: anywhere in a word. */
  readonly wholeWord?: boolean;
};

export type TextSwap = { readonly text: string; readonly count: number };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The pattern for a find string, or null when there is nothing to find. */
export function findPattern(find: string, options: ReplaceOptions = {}): RegExp | null {
  if (typeof find !== "string" || find.length === 0) return null;
  const body = escapeRegExp(find);
  // A letter, digit or underscore on either side makes it part of a longer word.
  const word = options.wholeWord ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body;
  return new RegExp(word, `gu${options.matchCase ? "" : "i"}`);
}

/** The spans a guard pattern covers, such as a keynote's live page number `{sheet:riser}`. */
function guardedSpans(text: string, guard: RegExp | undefined): [number, number][] {
  if (!guard) return [];
  const flags = guard.flags.includes("g") ? guard.flags : `${guard.flags}g`;
  return [...text.matchAll(new RegExp(guard.source, flags))].map((m) => [m.index!, m.index! + m[0].length]);
}

/**
 * The text with every match replaced, and how many there were. The new words go in
 * as typed: a `$` in them is a dollar sign. A match that overlaps a `guard` span is
 * left alone, so a live page number or a Dimension's `<>` is never broken.
 */
export function swapText(text: string, find: string, replaceWith: string, options: ReplaceOptions = {}, guard?: RegExp): TextSwap {
  const pattern = findPattern(find, options);
  if (!pattern || typeof text !== "string" || text.length === 0) return { text, count: 0 };
  const spans = guardedSpans(text, guard);
  let count = 0;
  const next = text.replace(pattern, (match: string, ...rest: unknown[]) => {
    const at = rest.find((item) => typeof item === "number") as number;
    if (spans.some(([from, to]) => at < to && at + match.length > from)) return match;
    count += 1;
    return replaceWith;
  });
  return { text: count === 0 ? text : next, count };
}
