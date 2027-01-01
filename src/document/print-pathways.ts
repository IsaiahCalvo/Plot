import type { RunLeave } from "./pathway-scene.ts";
import type { Device } from "./device.ts";
import type { Point } from "./geom.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { HALO_COLOR } from "./halo.ts";
import type { Layer } from "./layers.ts";
import { HOME_RUN_HALO_IN, pathwayScene, type PathwayDrawing } from "./pathway-scene.ts";
import { underlayDisplayOf } from "./underlay-display.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/** Pathways and their labels on paper: dark gray, under the black Devices. */
export const PATHWAY_PRINT_COLOR = "#444444";
/**
 * Schneider's floor plans carry no pathways, so on paper a route stays
 * quiet, yet it has to read: every stroke at this share of the desk's weight,
 * a home run at 1.08 pt on the canvas (0.5 pt on the 11x17 print), just under
 * the 1.15 pt bubble ring. The share was 0.35, which printed a home run at
 * 0.23 pt on 11x17: a hairline, the faintest mark on the plan (Manchester HS
 * B01, fourth look pass).
 */
export const PATHWAY_PRINT_SHARE = 0.75;
/** A home run on a photo prints at the desk's full weight on its white edge: at the quiet share it reads as paint on the lot. */
const printWeight = (weightIn: number, drawing: { readonly haloIn?: number }): number => (drawing.haloIn ? weightIn : weightIn * PATHWAY_PRINT_SHARE);
/**
 * A home run over a line plan shown in Color (an architect's CAD sheet, not faded to Underlay Gray) read as one
 * more of the architect's lines: both dark gray hairlines, square to the walls (Roosevelt B04, look pass 19, the
 * one thing the checker put between that Sheet and beating SE-011). There it prints in the closet tag's navy, at
 * one and a half times the desk's weight (about 1 pt on 11x17), on a thin white edge. Faded plans and photos
 * keep the quiet gray above. Made by Claude; Isaiah may overrule.
 */
export const HOME_RUN_APART_COLOR = "#16324f";
export const HOME_RUN_APART_SHARE = 1.5;

/** Whether this Sheet's plan prints as line work in its own darks, where a quiet gray route is lost. */
export function homeRunsStandApart(sheet: Sheet): boolean {
  const underlay = sheet.viewport.underlay;
  return Boolean(underlay) && underlayDisplayOf(underlay).tone === "color";
}

/** A route's words print no smaller than this. */
export const PATHWAY_LABEL_MIN_PT = 7;

/**
 * Cable pathways on the issued PDF, from the same scene the desk paints
 * (pathway-scene.ts), in black with regular black labels, as an issued CAD
 * set prints them; the desk keeps the Pathways Layer's color. They print
 * over the plan and under the Devices, as the desk stacks them. The caller
 * has already clipped to the Viewport.
 */
export function drawPathways(page: PdfPageBuilder, document: { readonly layers?: readonly Layer[]; readonly devices: readonly Device[] }, sheet: Sheet, leaving: ReadonlyMap<string, RunLeave> = new Map(), planText: readonly PlanTextBox[] = [], carried: ReadonlyMap<string, string> = new Map()): void {
  const quiet = pathwayScene(sheet, document.devices, leaving, planText, carried);
  if (quiet.length === 0) return;
  const kindOf = new Map((sheet.pathways ?? []).map((pathway) => [pathway.id, pathway.kind]));
  const apart = homeRunsStandApart(sheet);
  const stands = (drawing: { readonly id: string }): boolean => apart && kindOf.get(drawing.id) === "homeRun";
  // A photo's home runs carry their white edge already; a Color line plan's get one here, at their heavier weight.
  const scene: PathwayDrawing[] = quiet.map((drawing) =>
    stands(drawing) && !drawing.haloIn ? { ...drawing, strokes: drawing.strokes.map((stroke) => ({ ...stroke, weightIn: stroke.weightIn * HOME_RUN_APART_SHARE })), haloIn: HOME_RUN_HALO_IN } : drawing,
  );
  const view = viewportBoxInches(sheet);
  const shift = (p: Point): Point => ({ xIn: view.x + p.xIn, yIn: view.y + p.yIn });
  const color = PATHWAY_PRINT_COLOR;
  // Each route is drawn on its own Layer, so a reader can switch Pathways off (pdf-layers.ts).
  const layerOf = new Map((sheet.pathways ?? []).map((pathway) => [pathway.id, pathway.layerId]));
  const onLayer = (drawing: { readonly id: string }, paint: () => void): void => {
    page.part("pathway", drawing.id, () => page.inLayer(layerOf.get(drawing.id), paint));
  };
  page.save().strokeRgb(color).fillRgb(color);
  page.raw("0 J 1 j");
  // A home run on a photo prints on a white edge first, so it reads over dark roofs and lots (UI audit 17).
  for (const drawing of scene) {
    const haloIn = drawing.haloIn;
    if (!haloIn) continue;
    onLayer(drawing, () => {
      page.save().strokeRgb(HALO_COLOR).raw("1 J");
      for (const stroke of drawing.strokes) {
        const [first, ...rest] = stroke.points.map(shift);
        if (!first || rest.length === 0) continue;
        page.lineWidthIn(printWeight(stroke.weightIn, drawing) + 2 * haloIn).dashIn([]);
        page.pathIn(first, rest.map((to) => ({ kind: "L" as const, to })), "S");
      }
      page.lineWidthIn(2 * haloIn);
      for (const fill of drawing.fills) page.ringsIn([fill.map(shift)], "s");
      page.restore();
    });
  }
  for (const drawing of scene) {
    onLayer(drawing, () => {
      const ink = stands(drawing) ? HOME_RUN_APART_COLOR : color;
      page.strokeRgb(ink).fillRgb(ink);
      for (const stroke of drawing.strokes) {
        const [first, ...rest] = stroke.points.map(shift);
        if (!first || rest.length === 0) continue;
        page.lineWidthIn(printWeight(stroke.weightIn, drawing)).dashIn(stroke.dash);
        page.pathIn(first, rest.map((to) => ({ kind: "L" as const, to })), "S");
      }
      page.dashIn([]);
      for (const fill of drawing.fills) page.ringsIn([fill.map(shift)], "f*");
    });
  }
  for (const drawing of scene) {
    onLayer(drawing, () => {
      for (const label of drawing.labels) {
        const at = shift(label);
        page.haloTextIn({ xIn: at.xIn, yIn: at.yIn, text: label.text, sizePt: Math.max(PATHWAY_LABEL_MIN_PT, label.sizePt), font: "F1", color: stands(drawing) ? HOME_RUN_APART_COLOR : color, halo: HALO_COLOR });
      }
    });
  }
  page.restore();
}
