import { MAX_TAG_PT, MIN_TAG_PT } from "./device.ts";
import { CANVAS_TO_11X17 } from "./paper-tokens.ts";

/**
 * The Tags size as it prints (2026-10-04, made by Claude, Isaiah may
 * overrule). Plot keeps the Tags size in canvas points, which print 1:1 on
 * Arch D and at 11/24 on 11x17, so the right panel's Tags field shows and
 * takes the size the letters print on the set's paper: 6.2 pt on 11x17 for
 * the 13.5 canvas points a new job holds, Schneider's tag. The limits follow:
 * 3.1 to 11 pt on 11x17, 6.75 to 24 pt on Arch D.
 */

type Paper = { readonly printPaper?: "ansiB" };

/** Printed points per canvas point on the set's paper. */
export function tagPrintFactor(document: Paper): number {
  // Arch D prints twice 11x17 (S27).
  return document.printPaper === "ansiB" ? CANVAS_TO_11X17 : CANVAS_TO_11X17 * 2;
}

/** The paper's name, as the Project panel says it. */
export function tagPaperName(document: Paper): string {
  return document.printPaper === "ansiB" ? "11x17" : "Arch D";
}

/** The size tags print at on the set's paper, for a size in canvas points. */
export function printedTagPt(document: Paper, canvasPt: number): number {
  return canvasPt * tagPrintFactor(document);
}

/** Canvas points for a size typed as printed on the set's paper. */
export function canvasTagPt(document: Paper, printedPt: number): number {
  return printedPt / tagPrintFactor(document);
}

/** The smallest and largest printed size the Tags field takes on the set's paper, to 0.01 pt. */
export function printedTagRange(document: Paper): { min: number; max: number } {
  const f = tagPrintFactor(document);
  return { min: Math.ceil(MIN_TAG_PT * f * 100 - 1e-6) / 100, max: Math.floor(MAX_TAG_PT * f * 100 + 1e-6) / 100 };
}
