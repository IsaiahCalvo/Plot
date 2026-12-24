import { setWeightPaper } from "../document/line-weight.ts";
import { CANVAS_TO_11X17 } from "../document/paper-tokens.ts";
import type { PlotDocument } from "../document/model.ts";

/** Survey's 100% shows one printed point as one px, 72 px to the inch. Plot's canvas has 96 px to the inch. */
const PX_PER_POINT = 96 / 72;

/**
 * 100% is the printed page at 72 px to the inch, as in Survey (KAL-1001, D53). Plot
 * draws every Page on a 36 x 24 canvas. Arch D prints it as it is; 11x17 prints it at 11/24, so a Page that
 * filled the window read 31% beside 68% for the same PDF in Survey. Only the words change: the camera's own
 * zoom stays px per canvas px.
 */
let perCanvas = 1;

export function printedPerCanvas(printPaper: PlotDocument["printPaper"]): number {
  return printPaper === "ansiB" ? 1 / CANVAS_TO_11X17 : 1;
}

/** The job's print paper, told by every paint. Line thickness reads in the same printed points. */
export function setRealSize(printPaper: PlotDocument["printPaper"]): void {
  perCanvas = printedPerCanvas(printPaper);
  setWeightPaper(perCanvas);
}

/** The camera's zoom as the share of real size he reads (1 is 100%). */
export function realZoom(cameraZoom: number): number {
  return cameraZoom * perCanvas * PX_PER_POINT;
}

/** The camera's zoom for a share of real size. */
export function cameraZoomFor(real: number): number {
  return real / (perCanvas * PX_PER_POINT);
}
