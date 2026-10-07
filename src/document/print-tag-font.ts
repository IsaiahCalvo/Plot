import { boldWidthIn, regularWidthIn } from "./print-text.ts";

/**
 * The face a tag prints in. Measured on the rendered tags, Helvetica-Bold lays
 * down 6-18% more ink than Geist 500 and regular Helvetica 20-22% less, so bold.
 */
export const TAG_FONT: "F1" | "F2" = "F2";

/**
 * Device tags on screen are `.device-label`: Geist at weight 500, tabular
 * figures, `letter-spacing: 0.1px` on a 10 px face (0.01 em). The PDF cannot
 * carry Geist without embedding it, so a tag prints in Helvetica-Bold, the
 * standard face nearest a 500 weight, letter-spaced out to Geist's length.
 * The tag then runs exactly as long as on screen, which is also the
 * width the screen's side-picking (device-tags.ts `placeTags`) measures.
 *
 * Advances per 1000 em for ASCII 32 to 126, measured in Chrome from the app's
 * own src/assets/fonts/Geist-Variable.woff2 at weight 500 with tabular-nums.
 */
const GEIST_500_TABULAR = [
  243, 232, 366, 515, 658, 792, 650, 190, 306, 306, 432, 564, 218, 424, 218, 422,
  614, 614, 614, 614, 614, 614, 614, 614, 614, 614, 302, 302, 545, 648, 549, 575,
  929, 694, 688, 718, 686, 609, 595, 717, 694, 258, 607, 653, 584, 868, 723, 756,
  657, 749, 680, 658, 611, 694, 701, 945, 660, 660, 560, 375, 419, 375, 406, 564,
  263, 583, 595, 563, 610, 576, 364, 597, 591, 234, 275, 594, 290, 868, 574, 588,
  605, 598, 373, 540, 369, 586, 560, 829, 607, 554, 552, 411, 274, 411, 531,
];

/** `letter-spacing: 0.1px` on the 10 px tag, per 1000 em. */
export const TAG_LETTER_SPACING = 10;

/** The screen advance of one character of a tag, per 1000 em, spacing included. */
export function tagAdvance(ch: string): number {
  return (GEIST_500_TABULAR[ch.charCodeAt(0) - 32] ?? 600) + TAG_LETTER_SPACING;
}

/** A tag's length on screen, in inches, at `sizePt`. */
export function tagWidthIn(text: string, sizePt: number): number {
  let units = 0;
  for (const ch of text) {
    units += tagAdvance(ch);
  }
  return (units / 1000) * (sizePt / 72);
}

/**
 * The `Tc` letter spacing, in points, that makes a Helvetica-Bold run as long
 * as the Geist tag: the difference spread evenly over its letters.
 */
export function tagCharSpacingPt(text: string, sizePt: number): number {
  const count = [...text].length;
  if (count === 0) {
    return 0;
  }
  const printed = TAG_FONT === "F2" ? boldWidthIn(text, sizePt) : regularWidthIn(text, sizePt);
  return ((tagWidthIn(text, sizePt) - printed) * 72) / count;
}

/**
 * The face a split bubble's words print in: Schneider's Arial Narrow Regular,
 * as Plot already prints it on the Schedules (pdf-write.ts "ArialNarrow":
 * embedded Liberation Sans Narrow, its metric twin). The name and both codes share one size.
 * The bubble's white disc keeps them legible, so they need no halo.
 */
export const BUBBLE_FONT = "ArialNarrow" as const;
/** Arial Narrow runs 82% as wide as Arial; so does the Liberation Sans Narrow pdf-write.ts embeds for it. */
export const BUBBLE_WIDTH_SCALE = 0.82;

/** A bubble word's printed length in inches, at `sizePt`. The desk draws it to this length too. */
export function bubbleWordWidthIn(text: string, sizePt: number): number {
  return regularWidthIn(text, sizePt) * BUBBLE_WIDTH_SCALE;
}
