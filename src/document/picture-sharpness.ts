import { isLayerHidden } from "./layers.ts";
import type { Sheet } from "./sheet.ts";

/**
 * A picture plan stretched past its pixels prints soft: a 1,200 pixel
 * screenshot spread over 30 inches of paper is 40 pixels to the inch, and
 * every room name on it blurs. Open PDF Studio warns before it prints a page
 * whose pictures are too coarse; Plot warns at Issue. A plan PDF is drawn
 * in lines and never blurs, so only a PNG or JPEG plan is checked.
 */

/** Below this many pixels per inch of printed paper a plan's small words smear. Scanners and Bluebeam's own default sit at 150 and up. */
export const SHARP_PPI = 100;

/** How many pixels of the picture land on each inch of the full-size Page, when that is too few. */
export function blurryPlan(sheet: Sheet): { readonly ppi: number } | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image" || underlay.source.unit !== "px") return null;
  if (isLayerHidden(sheet.layerStates, underlay.layerId)) return null;
  const widthIn = underlay.placement.widthIn;
  if (!(widthIn > 0) || !(underlay.source.width > 0)) return null;
  const ppi = underlay.source.width / widthIn;
  return ppi < SHARP_PPI ? { ppi: Math.round(ppi) } : null;
}

export function blurryPlanText(number: string, ppi: number): string {
  return `The picture plan on ${number} has about ${ppi} pixels to the inch on the printed Page, so it prints blurry. Place a sharper copy of the plan (a PDF, or a scan at 150 dpi or more), or place it smaller.`;
}
