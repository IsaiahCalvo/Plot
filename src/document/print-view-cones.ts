import polygonClipping, { type Polygon } from "polygon-clipping";
import type { Device, Stencil } from "./device.ts";
import { isLayerHidden, layerColor, LAYER_DORI, LAYER_VIEW_CONES, type Layer } from "./layers.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { doriAlphas } from "./view-cone.ts";
import { deviceViewCone } from "./view-cone-resolve.ts";

/**
 * Camera view cones on the printed Sheet, the desk's `.view-cone` look: a
 * pale fill in the View cones Layer's color and a firm edge, cut off at the
 * Viewport frame so no cone runs over the border or the title block. Only when that
 * Layer is on for the Sheet, so a set issued before cones existed prints the
 * same as it did.
 */

type ConeDocument = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly layers?: readonly Layer[];
};

const FILL_ALPHA = 0.2;
/** The edge is the color mixed this far toward white: PDF strokes here carry no alpha. */
const EDGE_TINT = 0.15;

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
  type Rings = { xIn: number; yIn: number }[][];
  const cones: { rings: Rings; alpha: number }[] = [];
  const bands: { rings: Rings; alpha: number }[] = [];
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isLayerHidden(sheet.layerStates, device.layerId)) continue;
    const cone = deviceViewCone(document, sheet, device);
    if (!cone) continue;
    const onPaper = (rings: readonly (readonly { xIn: number; yIn: number }[])[]) => outline(rings.map((ring) => ring.map((pt) => ({ xIn: view.x + pt.xIn, yIn: view.y + pt.yIn }))));
    // With the DORI bands on, every zone prints at its purpose's own tone, as on the desk and in the Legend's key.
    const tones = cone.bands && cone.purpose ? doriAlphas(cone.purpose, cone.bands.map((band) => band.purpose)) : null;
    cones.push({ rings: onPaper(cone.polygons), alpha: tones?.cone ?? FILL_ALPHA });
    // Farthest first, so each nearer band's layer lies over the one before.
    [...(cone.bands ?? [])].reverse().forEach((band, index) => bands.push({ rings: onPaper(band.polygons), alpha: tones?.bands[index] ?? 0 }));
  }
  if (cones.length === 0) return;
  // The cones are their own PDF layer, View cones, as they are their own Layer here (pdf-layers.ts).
  page.inLayer(LAYER_VIEW_CONES, () => {
    page.save().rectIn(view.x, view.y, view.w, view.h, "W n");
    for (const cone of cones) {
      page.save().fillAlpha(cone.alpha).fillRgb(color).ringsIn(cone.rings, "f*");
      page.restore();
    }
    page.save().strokeRgb(tint(color, EDGE_TINT)).lineWidthIn(0.009);
    for (const cone of cones) page.ringsIn(cone.rings, "s");
    page.restore();
    page.restore();
  });
  if (bands.length === 0) return;
  // The DORI bands are their own PDF layer too, over the cones they split.
  page.inLayer(LAYER_DORI, () => {
    page.save().rectIn(view.x, view.y, view.w, view.h, "W n");
    for (const band of bands) {
      page.save().fillAlpha(band.alpha).fillRgb(color).ringsIn(band.rings, "f*");
      page.restore();
    }
    page.save().strokeRgb(tint(color, EDGE_TINT)).lineWidthIn(0.004);
    for (const band of bands) page.ringsIn(band.rings, "s");
    page.restore();
    page.restore();
  });
}
