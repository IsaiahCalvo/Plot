import { shapePaintBox } from "../document/frame-hold.ts";
import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { PlotDocument, Underlay } from "../document/model.ts";
import { markBusy, markHard } from "../document/notes-spot.ts";
import { shownUnderlay } from "../document/plan-marks.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { underlayDisplayOf, underlayLevelsOf, underlayWeightOf } from "../document/underlay-display.ts";
import { viewObstacles } from "../document/view-spot.ts";
import { PX_PER_IN } from "./camera.ts";
import { notesMeasured, notesSpotOn, type SettledNotesSpot } from "./notes-settle.ts";
import { markPlanPicture, notesGrid } from "./notes-spot.ts";

/**
 * The notes of the Pages nobody has opened. The desk moves an untouched list to
 * blank paper only on the Page it shows (notes-settle.ts), so a set printed or
 * exported before every Page was looked at had its other lists in the corner
 * they started in, over Blocks and the plan (KAL-1016). Every way out asks here
 * first. The plan is drawn as the desk draws it and read with the same sums, so
 * the paper and the Page he opens later agree. The command line has its own
 * reader (agent/notes-settle-cli.ts).
 */

type Picture = { readonly key: string; readonly source: CanvasImageSource };

/** Pages already looked at here, as they stood, so a second export doesn't draw their plans again. */
const looked = new WeakSet<Sheet>();

/** The notes of every Page in this job are where they belong. */
export function rememberNotesSettled(document: PlotDocument): void {
  for (const sheet of allSheets(document)) looked.add(sheet);
}

/** Untouched lists the desk has not placed yet. */
export function unsettledNotes(document: PlotDocument): Sheet[] {
  return allSheets(document).filter((sheet) => {
    const frame = sheet.notes;
    if (!frame || frame.placed !== false || looked.has(sheet) || notesMeasured(sheet)) return false;
    return !isLayerHidden(sheet.layerStates, frame.layerId) && !isLayerLocked(sheet.layerStates, frame.layerId);
  });
}

/** The plan as the desk paints it, before its opacity. */
async function pictureOf(underlay: Underlay): Promise<CanvasImageSource> {
  const { imageUnderlaySrc, rasterPdfUnderlay } = await import("./underlay-raster.ts");
  if (underlay.source.kind === "image") {
    const image = new Image();
    image.src = imageUnderlaySrc(underlay);
    await image.decode();
    return image;
  }
  const canvas = window.document.createElement("canvas");
  const display = underlayDisplayOf(underlay);
  await rasterPdfUnderlay({
    underlay,
    canvas,
    widthPx: Math.max(1, Math.round(underlay.placement.widthIn * PX_PER_IN)),
    heightPx: Math.max(1, Math.round(underlay.placement.heightIn * PX_PER_IN)),
    tone: display.tone,
    levels: underlayLevelsOf(display),
    weightPt: underlayWeightOf(underlay),
  });
  return canvas;
}

/** Each unopened Page whose untouched notes move, and where to. A plan Plot can't draw leaves its notes alone. */
export async function notesSpotsForSet(document: PlotDocument): Promise<{ sheetId: string; spot: SettledNotesSpot }[]> {
  const out: { sheetId: string; spot: SettledNotesSpot }[] = [];
  // Several Pages often show parts of one plan: its picture is kept for the next.
  let last = null as Picture | null;
  for (const sheet of unsettledNotes(document)) {
    const grid = notesGrid(sheet);
    const held = sheet.viewport.underlay;
    if (held && !isLayerHidden(sheet.layerStates, held.layerId)) {
      const underlay = shownUnderlay(sheet) ?? held;
      const { source, placement } = underlay;
      const key = JSON.stringify([source.fileName, source.page, source.bytesBase64.length, source.bytesBase64.slice(-64), placement.widthIn, placement.heightIn, { ...underlay, source: null, placement: null, clip: null }]);
      try {
        if (last?.key !== key) last = { key, source: await pictureOf(underlay) };
        markPlanPicture(grid, sheet, underlay, last.source, underlayDisplayOf(underlay).opacity);
      } catch {
        last = null;
        continue;
      }
    }
    const view = viewportBoxInches(sheet);
    for (const shape of sheet.shapes) {
      if (isLayerHidden(sheet.layerStates, shape.layerId)) continue;
      const box = shapePaintBox(shape);
      markBusy(grid, { ...box, xIn: view.x + box.xIn, yIn: view.y + box.yIn });
    }
    for (const { box, amount, hard } of viewObstacles(document, { ...sheet, notes: null })) {
      if (hard) markHard(grid, box);
      else if (amount >= 1) markBusy(grid, box, amount);
    }
    const spot = notesSpotOn(grid, sheet, sheet.notes!);
    if (spot) out.push({ sheetId: sheet.id, spot });
  }
  return out;
}
