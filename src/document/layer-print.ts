import { isLayerHidden, noPrintLayerIds, setLayerStateOn, type Layer } from "./layers.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Don't print (AutoCAD's No Plot), at the one door every page goes out by:
 * the Sheet as it prints has each Don't print Layer hidden, so every drawer
 * that already leaves a hidden Layer out (Devices, Shapes, the floor plan,
 * Pathways, the added views) leaves it out too. The desk never sees this copy.
 */
export function sheetAsPrinted(sheet: Sheet, layers: readonly Layer[] | undefined): Sheet {
  const off = noPrintLayerIds(layers);
  if (off.length === 0) return sheet;
  return { ...sheet, layerStates: off.reduce((states, id) => setLayerStateOn(states, id, { hidden: true }), sheet.layerStates) };
}

/** True when the Layer reaches the paper: shown on the Sheet and not marked Don't print. */
export function printsLayer(sheet: Pick<Sheet, "layerStates">, layers: readonly Layer[] | undefined, layerId: string): boolean {
  if (layers?.some((layer) => layer.id === layerId && layer.noPrint === true)) return false;
  return !isLayerHidden(sheet.layerStates, layerId);
}
