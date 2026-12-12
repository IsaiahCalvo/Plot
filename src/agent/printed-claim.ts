import { printedCanvasScale, scaleOffPrinted } from "../document/printed-check.ts";
import { printedScaleLabel } from "../document/printed-scale.ts";
import { pageScaleOf, physicalScaleOfLabel } from "../document/scale.ts";
import type { Sheet } from "../document/sheet.ts";
import { ArgsError } from "./args.ts";

/**
 * The scale a plan's PDF says it is, as `sheet plan --printed` or the page's own note set it. A task that gave the
 * wrong scale left the plan claiming 1/16" after a true measure at 3/32", and Issue kept saying "Set the scale again"
 * with no way out short of placing the plan again (blind test set 7 job 03 gap 10, T102 and T105A print 3/32").
 * `sheet scale --printed 3/32"` fixes the claim; `--printed none` drops it.
 */

/** The value --printed names: physical inches a real inch, or null for none. */
export function printedClaimArg(label: string): number | null {
  if (/^none$/i.test(label.trim())) return null;
  const value = physicalScaleOfLabel(label.replace(/[”″]/g, '"').replace(/[’′]/g, "'"));
  if (value === null) throw new ArgsError(`--printed takes the scale the plan really is, like 3/32" = 1'-0" or 1" = 20'-0", or none. "${label}" is not one.`);
  return value;
}

/** Standard scales on an architect's or engineer's sheet, physical inches a real inch. */
const STANDARD_PHYSICAL = [
  ...[1 / 32, 1 / 16, 3 / 32, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2, 3 / 4, 1, 1.5, 3].map((inch) => inch / 12),
  ...[10, 20, 30, 40, 50, 60, 80, 100, 200].map((feet) => 1 / (feet * 12)),
];

/**
 * When the Drawing Scale set on a Sheet is off what its plan says, the scale the measure makes the plan, in the
 * plan's own words: a standard scale when within 4% of one. Null when the two agree or the plan says none.
 */
export function measuredPrinted(sheet: Pick<Sheet, "viewport">): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || !scaleOffPrinted(sheet)) return null;
  const scale = pageScaleOf(underlay);
  const canvas = printedCanvasScale(underlay);
  if (!scale || !canvas || !underlay.source.printed) return null;
  const physical = underlay.source.printed * (scale.paperInPerWorldIn / canvas);
  const near = STANDARD_PHYSICAL.find((one) => Math.abs(physical / one - 1) <= 0.04);
  return printedScaleLabel(near ?? physical);
}

/** The reply's words when a measure leaves the plan's own note behind. */
export function printedClaimHint(number: string, sheet: Pick<Sheet, "viewport">): string | null {
  const measured = measuredPrinted(sheet);
  const says = sheet.viewport.underlay?.source.printed;
  if (!measured || !says) return null;
  const quoted = measured.replace(/"/g, '\\"');
  return `${number}'s plan says ${printedScaleLabel(says)}, but your line makes it ${measured}, so Issue warns on it. If the length you gave is right, the plan's note is wrong: run plot sheet scale <job> ${number} --printed "${quoted}". If not, set the scale again.`;
}
