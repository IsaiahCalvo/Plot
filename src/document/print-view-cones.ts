import polygonClipping, { type Polygon } from "polygon-clipping";
import type { Device, Stencil } from "./device.ts";
import { isLayerHidden, layerColor, LAYER_DORI, LAYER_VIEW_CONES, type Layer } from "./layers.ts";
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
/** Each DORI band's own layer of fill, as the desk's `.view-cone-band`. */
const BAND_ALPHA = 0.13;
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

/** A multi-head camera's fans as one shape: its outline only, with no seams where two heads overlap. */
function outline(rings: { xIn: number; yIn: number }[][]): { xIn: number; yIn: number }[][] {
  if (rings.length < 2) return rings;
  try {
    const polys = rings.map((ring): Polygon => [ring.map((pt): [number, number] => [pt.xIn, pt.yIn])]);
    const merged = polygonClipping.union(polys[0]!, ...polys.slice(1));
    return merged.flatMap((poly) => poly.map((ring) => ring.map(([xIn, yIn]) => ({ xIn, yIn }))));
  } catch {
    return rings;
  }
}

export function drawViewCones(page: PdfPageBuilder, document: ConeDocument, sheet: Sheet): void {
  if (isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES)) return;
  const view = viewportBoxInches(sheet);
  const color = layerColor(LAYER_VIEW_CONES, document.layers);
  // One path per camera, as the desk draws it: a multi-head camera's overlapping fans fill once (nonzero),
  // never darker where two heads overlap (the YMCA CH53-E printed four dark wedge seams; floor walk, Nov 3).
  const cones: { xIn: number; yIn: number }[][][] = [];
  const bands: { xIn: number; yIn: number }[][][] = [];
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isLayerHidden(sheet.layerStates, device.layerId)) continue;
    const cone = deviceViewCone(document, sheet, device);
    if (!cone) continue;
    const onPaper = (rings: readonly (readonly { xIn: number; yIn: number }[])[]) => outline(rings.map((ring) => ring.map((pt) => ({ xIn: view.x + pt.xIn, yIn: view.y + pt.yIn }))));
    cones.push(onPaper(cone.polygons));
    for (const band of cone.bands ?? []) bands.push(onPaper(band.polygons));
  }
  if (cones.length === 0) return;
  // The cones are their own PDF layer, View cones, as they are their own Layer here (pdf-layers.ts).
  page.inLayer(LAYER_VIEW_CONES, () => {
    page.save().fillAlpha(FILL_ALPHA).fillRgb(color);
    for (const rings of cones) page.ringsIn(rings, "f*");
    page.restore();
    page.save().strokeRgb(tint(color, EDGE_TINT)).lineWidthIn(0.006);
    for (const rings of cones) page.ringsIn(rings, "s");
    page.restore();
  });
  if (bands.length === 0) return;
  // The DORI bands are their own PDF layer too, over the cones they split.
  page.inLayer(LAYER_DORI, () => {
    page.save().fillAlpha(BAND_ALPHA).fillRgb(color);
    for (const rings of bands) page.ringsIn(rings, "f*");
    page.restore();
    page.save().strokeRgb(tint(color, EDGE_TINT)).lineWidthIn(0.004);
    for (const rings of bands) page.ringsIn(rings, "s");
    page.restore();
  });
}
