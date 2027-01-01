import type { PlotDocument } from "../document/model.ts";
import { pageScaleOf, scaleOfLabel } from "../document/scale.ts";
import type { Sheet } from "../document/sheet.ts";
import { printedPerCanvas } from "../shell/real-size.ts";
import { PX_PER_IN } from "./camera.ts";

/**
 * What the View card's Page grid and Paper need to know about a Page (view-looks.css): the canvas px in one
 * printed point, and the printed points in one real foot when the Page has a Drawing Scale. Written on the
 * Page's own slot, so the styles do the rest and no zoom, slider or switch has to paint a Page again.
 */
export function printedPointPx(printPaper: PlotDocument["printPaper"]): number {
  return (PX_PER_IN * printedPerCanvas(printPaper)) / 72;
}

/** Printed points in one real foot, or null with no Drawing Scale. */
export function pointsPerFoot(sheet: Pick<Sheet, "viewport" | "notToScale">, printPaper: PlotDocument["printPaper"]): number | null {
  if (sheet.notToScale) return null;
  const underlay = sheet.viewport.underlay;
  const measured = underlay ? pageScaleOf(underlay)?.paperInPerWorldIn : undefined;
  const typed = sheet.viewport.drawingScale?.trim();
  const ratio = measured && measured > 0 && Number.isFinite(measured) ? measured : typed ? scaleOfLabel(typed) : null;
  return ratio ? (ratio * 12 * 72) / printedPerCanvas(printPaper) : null;
}

/** The Page grid's step in printed points: a drawing size by the Page's own Drawing Scale, else the paper size (Survey's 2 to 720). */
export function gridStepPt(sheet: Pick<Sheet, "viewport" | "notToScale">, printPaper: PlotDocument["printPaper"], base: number, feet: number | null): number {
  const foot = feet === null ? null : pointsPerFoot(sheet, printPaper);
  return foot && feet ? Math.min(720, Math.max(2, foot * feet)) : base;
}

const round = (value: number): number => Math.round(value * 10000) / 10000;

/** For the end of a `.paper-slot`'s style. */
export function pageLookStyle(document: PlotDocument, sheet: Sheet): string {
  const foot = pointsPerFoot(sheet, document.printPaper);
  return `;--paper-pt:${round(printedPointPx(document.printPaper))}${foot ? `;--foot-pt:${round(foot)}` : ""}`;
}
