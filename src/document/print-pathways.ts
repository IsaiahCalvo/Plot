import type { Device } from "./device.ts";
import type { Point } from "./geom.ts";
import { HALO_COLOR } from "./halo.ts";
import type { Layer } from "./layers.ts";
import { pathwayScene } from "./pathway-scene.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/** Pathways and their labels on paper. */
export const PATHWAY_PRINT_COLOR = "#000000";

/**
 * Cable pathways on the issued PDF, from the same scene the desk paints
 * (pathway-scene.ts), in black with regular black labels, as an issued CAD
 * set prints them; the desk keeps the Pathways Layer's color. They print
 * over the plan and under the Devices, as the desk stacks them. The caller
 * has already clipped to the Viewport.
 */
export function drawPathways(page: PdfPageBuilder, document: { readonly layers?: readonly Layer[]; readonly devices: readonly Device[] }, sheet: Sheet): void {
  const scene = pathwayScene(sheet, document.devices);
  if (scene.length === 0) return;
  const view = viewportBoxInches(sheet);
  const shift = (p: Point): Point => ({ xIn: view.x + p.xIn, yIn: view.y + p.yIn });
  const color = PATHWAY_PRINT_COLOR;
  page.save().strokeRgb(color).fillRgb(color);
  page.raw("0 J 1 j");
  for (const drawing of scene) {
    for (const stroke of drawing.strokes) {
      const [first, ...rest] = stroke.points.map(shift);
      if (!first || rest.length === 0) continue;
      page.lineWidthIn(stroke.weightIn).dashIn(stroke.dash);
      page.pathIn(first, rest.map((to) => ({ kind: "L" as const, to })), "S");
    }
    page.dashIn([]);
    for (const fill of drawing.fills) page.ringsIn([fill.map(shift)], "f*");
  }
  for (const drawing of scene) {
    for (const label of drawing.labels) {
      const at = shift(label);
      page.haloTextIn({ xIn: at.xIn, yIn: at.yIn, text: label.text, sizePt: label.sizePt, font: "F1", color, halo: HALO_COLOR });
    }
  }
  page.restore();
}
