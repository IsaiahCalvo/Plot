import type { Device, Stencil } from "./device.ts";
import { isLayerHidden, layerColor, LAYER_VIEW_CONES, type Layer } from "./layers.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { deviceViewCone } from "./view-cone-resolve.ts";

/**
 * Camera view cones on the printed Sheet, the desk's `.view-cone` look: a
 * pale fill in the View cones Layer's color and a thin edge. Only when that
 * Layer is on for the Sheet, so a set issued before cones existed prints the
 * same as it did.
 */

type ConeDocument = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly layers?: readonly Layer[];
};

const FILL_ALPHA = 0.16;
/** The edge is the color mixed this far toward white: PDF strokes here carry no alpha. */
const EDGE_TINT = 0.45;

function tint(hex: string, toWhite: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (c: number): number => Math.round(c + (255 - c) * toWhite);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export function drawViewCones(page: PdfPageBuilder, document: ConeDocument, sheet: Sheet): void {
  if (isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES)) return;
  const view = viewportBoxInches(sheet);
  const color = layerColor(LAYER_VIEW_CONES, document.layers);
  const rings: { xIn: number; yIn: number }[][] = [];
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isLayerHidden(sheet.layerStates, device.layerId)) continue;
    const cone = deviceViewCone(document, sheet, device);
    if (!cone) continue;
    for (const ring of cone.polygons) rings.push(ring.map((pt) => ({ xIn: view.x + pt.xIn, yIn: view.y + pt.yIn })));
  }
  if (rings.length === 0) return;
  // The cones are their own PDF layer, View cones, as they are their own Layer here (pdf-layers.ts).
  page.inLayer(LAYER_VIEW_CONES, () => {
    page.save().fillAlpha(FILL_ALPHA).fillRgb(color);
    for (const ring of rings) page.ringsIn([ring], "f*");
    page.restore();
    page.save().strokeRgb(tint(color, EDGE_TINT)).lineWidthIn(0.006);
    for (const ring of rings) page.ringsIn([ring], "s");
    page.restore();
  });
}
