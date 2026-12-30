import { bendAfterChange, bendFollowsBox, calloutBend } from "../vendor/survey-feel/calloutBend.js";
import type { Point } from "./geom.ts";
import type { CalloutGeom } from "./shapes.ts";

/**
 * Where a Callout's line bends (KAL-1069), by Survey's own rule: a short leg out of the middle of the
 * side that faces the tip, then one straight line. A bend that sits where the rule puts it follows the
 * box and the tip. One he dragged somewhere else, and every older Callout's, stays where it is.
 */

type Words = Pick<CalloutGeom, "origin" | "widthIn" | "heightIn">;
type Leader = { readonly tip: Point; readonly knee?: Point };

const PT_IN = 1 / 72;
const xy = (point: Point) => ({ x: point.xIn, y: point.yIn });
const boxOf = (words: Words) => ({ x: words.origin.xIn, y: words.origin.yIn, width: words.widthIn, height: words.heightIn });

/** While the box covers the tip there is no line, so the bend waits in the box's middle and comes back out with the tip. */
const middleOf = (words: Words): Point => ({ xIn: words.origin.xIn + words.widthIn / 2, yIn: words.origin.yIn + words.heightIn / 2 });

/** The bend of a new Callout, or nothing where the box covers the tip. */
export function calloutKneeFor(tip: Point, words: Words): { knee?: Point } {
  const bend = calloutBend(boxOf(words), xy(tip), PT_IN);
  return bend ? { knee: { xIn: bend.x, yIn: bend.y } } : {};
}

function kneeAfter(before: Words, was: Leader, after: Words, now: Leader): Point | undefined {
  const { knee } = was;
  if (!knee) return now.knee;
  const own = bendFollowsBox(boxOf(before), xy(was.tip), xy(knee), PT_IN);
  const middle = middleOf(before);
  const waits = !own && Math.hypot(middle.xIn - knee.xIn, middle.yIn - knee.yIn) < 1e-6 && !calloutBend(boxOf(before), xy(was.tip), PT_IN);
  if (!own && !waits) return now.knee;
  const next = calloutKneeFor(now.tip, after).knee;
  if (!next) return middleOf(after);
  if (waits) return next;
  const bend = bendAfterChange({ box: boxOf(before), tip: xy(was.tip), knee: xy(knee) }, { box: boxOf(after), tip: xy(now.tip) }, PT_IN);
  return { xIn: bend.x, yIn: bend.y };
}

function sameBox(a: Words, b: Words): boolean {
  return a.origin.xIn === b.origin.xIn && a.origin.yIn === b.origin.yIn && a.widthIn === b.widthIn && a.heightIn === b.heightIn;
}

/** `after`, with each bend that was the app's own in `before` worked out again for the new box and tip. */
export function calloutFollowing(before: CalloutGeom, after: CalloutGeom): CalloutGeom {
  const still = sameBox(before, after);
  const followed = <L extends Leader>(was: Leader | undefined, now: L): L => {
    if (!was?.knee || !now.knee || (still && was.tip.xIn === now.tip.xIn && was.tip.yIn === now.tip.yIn)) return now;
    const knee = kneeAfter(before, was, after, now);
    return knee && (knee.xIn !== now.knee.xIn || knee.yIn !== now.knee.yIn) ? { ...now, knee } : now;
  };
  const next = followed(before, after);
  if (!next.more?.length) return next;
  const more = next.more.map((leader, index) => followed(before.more?.[index], leader));
  return more.some((leader, index) => leader !== next.more![index]) ? { ...next, more } : next;
}
