import { roomNumberOf } from "./camera-must-see.ts";
import type { PlanWord } from "./plan-places.ts";

/**
 * Plan words that read like a room's name but name no room here: a note about another floor ("1st FL. MAIN / CORRIDOR /
 * ABOVE") and a callout's title ("LINK / CORRIDOR / TO GYM BLDG" over its WB/A814 bubble, "MAIN / CORRIDOR" beside its
 * W1/A301 bubble). KAL-612 set 7 fixes 121, job 02 (Yonkers School 35, B01 and B02): camera coverage read all three as
 * corridors, 20 to 29 ft long, and asked for a dome in each. A plan prints each line of such a note as a word of its own,
 * so Plot reads the lines stacked right over and under the name.
 */

/** Words that put the place on another floor or past this plan: a note, not a room. */
const ELSEWHERE = /\b(?:above|below|beyond|overhead|under)\b/i;
/** A floor named in a note: "1st FL.", "2ND FLOOR". */
const A_FLOOR = /\b\d+(?:st|nd|rd|th)\s*(?:fl\b|fl\.|flr\b|floor\b)/i;
/** A line that goes on with where it leads: a callout's title ("TO GYM BLDG"), never a room's name or number. */
const LEADS_ON = /^(?:to|from|at|toward|towards|between|beyond|into)\b/i;
/** A drawing number in a callout bubble: A301, A-301, A3.01. */
const SHEET_REF = /^[a-z]{1,2}-?(?:\d{3}|\d{1,2}\.\d{1,2})$/i;
/** The detail or view mark over a bubble's drawing number: 13, W1, WB, A. */
const BUBBLE_MARK = /^[a-z0-9]{1,3}$/i;
/** How far a callout bubble may stand from a name and still be its callout, in the name's text heights. */
const BUBBLE_HEIGHTS = 4;

const mid = (word: PlanWord) => ({ x: (word.x0 + word.x1) / 2, y: (word.y0 + word.y1) / 2 });

/** The line stacked right over (`side` -1) or under (+1) a word: centered on it, with less than a line's gap between. */
function stacked(word: PlanWord, words: readonly PlanWord[], side: -1 | 1): PlanWord | null {
  const high = word.y1 - word.y0;
  const center = mid(word).x;
  return (
    words.find((one) => {
      if (one === word || one.turned) return false;
      const gap = side === 1 ? one.y0 - word.y1 : word.y0 - one.y1;
      return gap >= -high * 0.3 && gap <= high * 0.8 && Math.abs(mid(one).x - center) <= Math.max(one.x1 - one.x0, word.x1 - word.x0) / 2;
    }) ?? null
  );
}

/** Each callout bubble on the plan: a drawing number with its view mark stacked right over it. */
function bubbles(words: readonly PlanWord[]): PlanWord[] {
  return words.filter((word) => SHEET_REF.test(word.text.trim()) && BUBBLE_MARK.test(stacked(word, words, -1)?.text.trim() ?? ""));
}

/**
 * The words among `names` that are a note or a callout's title, not a room's name: a line stacked over or under it (or
 * the name itself) puts the place on another floor; a line under it leads on ("TO GYM BLDG"); or a callout bubble stands
 * within 4 of its text heights of it or its stacked lines while no room number is printed under it.
 */
export function notRoomNames(names: readonly PlanWord[], words: readonly PlanWord[]): Set<PlanWord> {
  const marks = bubbles(words);
  const out = new Set<PlanWord>();
  for (const name of names) {
    const over = stacked(name, words, -1);
    const under = stacked(name, words, 1);
    const lines = [over, name, under].filter((one): one is PlanWord => !!one);
    if (lines.some((one) => ELSEWHERE.test(one.text) || A_FLOOR.test(one.text)) || (under && LEADS_ON.test(under.text.trim()))) {
      out.add(name);
      continue;
    }
    if (roomNumberOf(name, words)) continue;
    const reach = BUBBLE_HEIGHTS * (name.y1 - name.y0);
    if (marks.some((mark) => lines.some((one) => Math.hypot(mid(mark).x - mid(one).x, mid(mark).y - mid(one).y) <= reach))) out.add(name);
  }
  return out;
}
