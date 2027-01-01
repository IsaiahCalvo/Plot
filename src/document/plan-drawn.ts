import { shortPrint } from "./mark-parts.ts";
import type { PlotDocument } from "./model.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import type { UnderlaySource } from "./underlay.ts";
import { sheetViewports } from "./viewports.ts";

const files = new WeakMap<UnderlaySource, string>();
/** The plan's own file, read once however often the job goes out. */
function filePrint(source: UnderlaySource): string {
  let print = files.get(source);
  if (!print) files.set(source, (print = shortPrint(source.bytesBase64)));
  return print;
}

/**
 * What is drawn on a Sheet's plan, in a few letters. A crew's own version of the drawing stays on top in Survey while this
 * is as it was (KAL-1055): the title block and "Sheet N of M" print on the page too, and change whenever a Sheet is added.
 * `printed`: the shapes the page prints. Marks and Devices go beside the page, so they don't count.
 */
export function planDrawn(document: PlotDocument, sheet: Sheet, printed: readonly Shape[]): string {
  const { underlay, drawingScale } = sheet.viewport;
  const plan = underlay && { ...underlay, trace: undefined, source: [filePrint(underlay.source), underlay.source.page] };
  const markers = sheet.markers.map(({ id: _id, ...marker }) => marker);
  // The app moves a box of notes nobody placed out of the way of the Devices: that is no change to the drawing.
  const notes = sheet.notes && !sheet.notes.placed ? { ...sheet.notes, xIn: undefined, yIn: undefined, heightIn: undefined } : sheet.notes;
  const used = new Set([underlay?.layerId, sheet.notes?.layerId, ...[...printed, ...markers, ...(sheet.pathways ?? [])].map((one) => one.layerId)]);
  return shortPrint([
    plan, drawingScale, sheetViewports(sheet), sheet.views, printed, markers, notes, sheet.pathways, sheet.north, sheet.template.paper,
    document.layers.filter(({ id }) => used.has(id)).map(({ id, color, noPrint, opacity }) => [id, color, noPrint, opacity]),
    sheet.layerStates.filter(({ layerId, hidden }) => hidden && used.has(layerId)).map(({ layerId }) => layerId).sort(),
  ]);
}
