import type { Device, Stencil } from "./device.ts";
import { isLayerHidden, layerColor, LAYER_COVERAGE, type Layer, isDeviceHidden } from "./layers.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { deviceCoverageShape } from "./range-resolve.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";

/**
 * Coverage on the printed Sheet, the desk's `.range-shape` look: a pale fill
 * in the Coverage Layer's color and a thin edge. Only when that Layer is on
 * for the Sheet, so a set printed before coverage existed prints the same.
 */

type RangeDocument = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly layers?: readonly Layer[];
};

const FILL_ALPHA = 0.12;
const EDGE_TINT = 0.4;

function tint(hex: string, toWhite: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (c: number): number => Math.round(c + (255 - c) * toWhite);
  return `#${((mix((n >> 16) & 255) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255)).toString(16).padStart(6, "0")}`;
}

/** The rings that print on this Sheet, in page inches. Empty while the Coverage Layer is off. */
export function printedRangeRings(document: RangeDocument, sheet: Sheet): { xIn: number; yIn: number }[][] {
  if (isLayerHidden(sheet.layerStates, LAYER_COVERAGE)) return [];
  const view = viewportBoxInches(sheet);
  const rings: { xIn: number; yIn: number }[][] = [];
  for (const device of document.devices) {
    if (isDeviceHidden(sheet.layerStates, device)) continue;
    const shape = deviceCoverageShape(document, sheet, device);
    if (shape) rings.push(shape.polygon.map((pt) => ({ xIn: view.x + pt.xIn, yIn: view.y + pt.yIn })));
  }
  return rings;
}

export function drawRanges(page: PdfPageBuilder, document: RangeDocument, sheet: Sheet): void {
  const rings = printedRangeRings(document, sheet);
  if (rings.length === 0) return;
  const color = layerColor(LAYER_COVERAGE, document.layers);
  // Coverage is its own PDF layer, as it is its own Layer here (pdf-layers.ts).
  page.inLayer(LAYER_COVERAGE, () => {
    page.save().fillAlpha(FILL_ALPHA).fillRgb(color);
    for (const ring of rings) page.ringsIn([ring], "f*");
    page.restore();
    page.save().strokeRgb(tint(color, EDGE_TINT)).lineWidthIn(0.006);
    for (const ring of rings) page.ringsIn([ring], "s");
    page.restore();
  });
}
