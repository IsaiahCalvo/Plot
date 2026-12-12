import { planScaleOf } from "./pathways.ts";
import { ARCH_D_FROM_11X17 } from "./print-paper.ts";
import { printedScaleOn, scaleLabelOnPaper } from "./scale.ts";
import { allSheets, drawingNumber, isInSet, type PlotLike, type Sheet } from "./sheet.ts";

/**
 * A floor plan that prints too small to read on the set's paper (KAL-612 fixes 136, blind test set 8 jobs 01 and 02:
 * the engineers' 1/8" plans went on at 3/64" on 11x17, and nothing said Arch D prints them twice as big).
 *
 * The readable limit is 1/16" = 1'-0" on the paper the set prints on. Evidence:
 * - SE-011 (Rock Center Hotel, the Schneider set Plot copies) prints every floor plan, SEC-B01 to B25, at 1/16" on 11x17;
 *   Columbia Site O prints its floors at 1/16" on 11x17 too.
 * - The engineers' bid sets in set 8 print floor plans at 1/8" (Fox Lane E5.01 to E5.03, Washington Irving TY110 to
 *   TY114) and at the least 3/32" (Fox Lane E9.02) on 42 x 30 sheets: 1/16" and 3/64" at half size.
 * - Schneider's Galaxy sets print at 3/64" on 11x17 (Fitout Package 2 p6 to p11, core and shell p6 to p53): the split, an owner's call in
 *   docs/research/rule-evidence-audit.md. So this is a hint, never a fault.
 * Only plans at an architect's scale (x" = 1'-0") count: a site plan at 1" = 40'-0" is meant to be small.
 */
export const READABLE_PLAN_SCALE = 1 / 16 / 12;

export type SmallPlan = { readonly sheet: string; readonly prints: string; readonly onArchD?: string };

/** The plan's printed scale on the paper, paper inches per real inch; null when it has no architect's scale. */
function printedArchScale(sheet: Sheet, paper: "half" | "arch-d"): number | null {
  if (sheet.kind !== "plan" || !isInSet(sheet) || sheet.notToScale || sheet.elevation) return null;
  const scale = planScaleOf(sheet);
  if (!scale) return null;
  if (!/" = 1'-0"$/.test(scaleLabelOnPaper(scale, paper))) return null;
  return printedScaleOn(scale, paper);
}

/** Every plan in the set that prints under 1/16" = 1'-0" on the set's paper, with its scale there and on Arch D. */
export function smallPlans(document: PlotLike & { readonly printPaper?: "ansiB" }, only?: readonly string[]): SmallPlan[] {
  return smallOnes(document, only).map(({ plan }) => plan);
}

// A hair under the limit still reads 1/16" (a measured scale lands a little off a standard one).
const reads = (printed: number) => printed >= READABLE_PLAN_SCALE * 0.97;

function smallOnes(document: PlotLike & { readonly printPaper?: "ansiB" }, only?: readonly string[]): { plan: SmallPlan; readsOnArchD: boolean }[] {
  const paper = document.printPaper === "ansiB" ? "half" : "arch-d";
  return allSheets(document).flatMap((sheet) => {
    if (only && !only.includes(sheet.id)) return [];
    const printed = printedArchScale(sheet, paper);
    if (printed === null || reads(printed)) return [];
    const scale = planScaleOf(sheet)!;
    const plan = { sheet: drawingNumber(sheet.id), prints: scaleLabelOnPaper(scale, paper), ...(paper === "half" ? { onArchD: scaleLabelOnPaper(scale, "arch-d") } : {}) };
    return [{ plan, readsOnArchD: reads(printedScaleOn(scale, "arch-d")) }];
  });
}

/** The hint's words: what prints small, and the step that prints it bigger. Null when every plan reads. */
export function smallPlanHint(document: PlotLike & { readonly printPaper?: "ansiB" }, job: string, only?: readonly string[]): { readonly sheets: SmallPlan[]; readonly hint: string } | null {
  const found = smallOnes(document, only);
  if (found.length === 0) return null;
  const sheets = found.map(({ plan }) => plan);
  const first = sheets[0]!;
  const names = sheets.length === 1 ? first.sheet : `${sheets.length} plans (${sheets.map((one) => one.sheet).join(", ")})`;
  const verb = sheets.length === 1 ? "prints" : "print";
  const at = sheets.every((one) => one.prints === first.prints) ? ` at ${first.prints}` : "";
  const quoted = /\s/.test(job) ? `"${job}"` : job;
  if (first.onArchD !== undefined) {
    const bigger = sheets.every((one) => one.onArchD === first.onArchD) ? `, at ${first.onArchD}` : "";
    const stillSmall = found.some((one) => !one.readsOnArchD);
    const crop = stillSmall ? " A plan still under 1/16\" there reads best cut into two Sheets with plot sheet plan --crop." : "";
    return { sheets, hint: `${names} ${verb}${at} on 11x17, under the 1/16" = 1'-0" a floor plan needs to read. Arch D prints the same page ${ARCH_D_FROM_11X17 === 2 ? "twice as big" : `${ARCH_D_FROM_11X17} times as big`}${bigger}: plot job issue ${quoted} --paper arch-d.${crop}` };
  }
  return { sheets, hint: `${names} ${verb}${at} on Arch D, under the 1/16" = 1'-0" a floor plan needs to read. Cut each into two Sheets with plot sheet plan --crop, so each part prints bigger.` };
}
