import { along } from "./range-geometry.ts";
import polygonClipping, { type Polygon } from "polygon-clipping";
import type { Device, Stencil } from "./device.ts";
import { isLayerHidden, layerColor, LAYER_DORI, LAYER_VIEW_CONES, type Layer, isDeviceHidden } from "./layers.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { doriAlphas } from "./view-cone.ts";
import { deviceViewCone } from "./view-cone-resolve.ts";
import { coneClipBox, coneColors } from "./view-cone-colors.ts";
import { flatConeFills } from "./view-cone-flat.ts";
import { matchLineCut } from "./view-cone-match-cut.ts";
import type { PlanTextBox } from "./plan-text.ts";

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

/** Pale enough that a room name under a cone still reads in print: at 0.2 the cones on a
 *  dense camera plan (Kent Place B01, Davion B01) buried the plan's words (print read, Nov 10). */
const FILL_ALPHA = 0.1;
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

export function drawViewCones(page: PdfPageBuilder, document: ConeDocument, sheet: Sheet, planText: readonly PlanTextBox[] = []): void {
  if (isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES)) return;
  const view = viewportBoxInches(sheet);
  const color = layerColor(LAYER_VIEW_CONES, document.layers);
  // One path per camera, as the desk draws it: a multi-head camera's overlapping fans fill once (nonzero),
  // never darker where two heads overlap (the YMCA CH53-E printed four dark wedge seams; floor walk, Nov 3).
  type Rings = { xIn: number; yIn: number }[][];
  const cones: { rings: Rings; alpha: number; color: string }[] = [];
  const bands: { rings: Rings; alpha: number; color: string }[] = [];
  // On this Sheet's side of its match lines (view-cone-match-cut.ts).
  const cut = matchLineCut(sheet, planText, document.devices);
  const kept = (rings: readonly (readonly { xIn: number; yIn: number }[])[]) => (cut ? cut(rings) : rings);
  const arrows: { x: number; y: number; dx: number; dy: number; length: number }[] = [];
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isDeviceHidden(sheet.layerStates, device)) continue;
    const cone = deviceViewCone(document, sheet, device);
    if (!cone) continue;
    if (cone.polygons.length === 1 && cone.angleDeg < 360) {
      const { dx, dy } = along(cone.headingDeg);
      const p = device.placement;
      const reach = Math.hypot(cone.tip.xIn - p.xIn, cone.tip.yIn - p.yIn);
      const length = Math.min(reach, Math.max(p.widthIn, p.heightIn) / 2 + 0.14);
      if (length > 0.1) arrows.push({ x: view.x + p.xIn, y: view.y + p.yIn, dx, dy, length });
    }
    const onPaper = (rings: readonly (readonly { xIn: number; yIn: number }[])[]) => outline(kept(rings).map((ring) => ring.map((pt) => ({ xIn: view.x + pt.xIn, yIn: view.y + pt.yIn }))));
    // With the DORI bands on, every zone prints at its purpose's own tone, as on the desk and in the Legend's key.
    const tones = cone.bands && cone.purpose ? doriAlphas(cone.purpose, cone.bands.map((band) => band.purpose)) : null;
    // By model, and by head on a multi-lens camera, as the desk colors them (view-cone-colors.ts).
    const colors = coneColors(document, device, cone.polygons.length);
    const oneColor = colors.every((item) => item === colors[0]);
    const alpha = tones?.cone ?? FILL_ALPHA;
    if (oneColor) cones.push({ rings: onPaper(cone.polygons), alpha, color: colors[0]! });
    else cone.polygons.forEach((ring, head) => cones.push({ rings: onPaper([ring]), alpha, color: colors[head]! }));
    const bandColor = oneColor ? colors[0]! : color;
    // Farthest first, so each nearer band's layer lies over the one before.
    [...(cone.bands ?? [])].reverse().forEach((band, index) => bands.push({ rings: onPaper(band.polygons), alpha: tones?.bands[index] ?? 0, color: bandColor }));
  }
  if (cones.length === 0) return;
  // At the Viewport frame, and at the plan picture's edge when there is one.
  const clip = coneClipBox(sheet);
  // The cones are their own PDF layer, View cones, as they are their own Layer here (pdf-layers.ts).
  page.inLayer(LAYER_VIEW_CONES, () => {
    page.save().rectIn(view.x + clip.x, view.y + clip.y, clip.w, clip.h, "W n");
    // One fill for the cones of a color, so a hall five cameras watch is no darker than a room one does (view-cone-flat.ts).
    // A union's holes are real holes: even-odd fills them right.
    for (const fill of flatConeFills(cones)) {
      page.save().fillAlpha(fill.alpha).fillRgb(fill.color).ringsIn(fill.rings.map((ring) => [...ring]), "f*");
      page.restore();
    }
    for (const cone of cones) {
      page.save().strokeRgb(tint(cone.color, EDGE_TINT)).lineWidthIn(0.009).ringsIn(cone.rings, "s");
      page.restore();
    }
    for (const { x, y, dx, dy, length } of arrows) {
      const tx = x + length * dx;
      const ty = y + length * dy;
      const bx = tx - 0.05 * dx;
      const by = ty - 0.05 * dy;
      page.strokeRgb("#202020").lineWidthIn(0.012)
        .lineIn(x, y, tx, ty)
        .lineIn(bx - 0.025 * dy, by + 0.025 * dx, tx, ty)
        .lineIn(tx, ty, bx + 0.025 * dy, by - 0.025 * dx);
    }
    page.restore();
  });
  if (bands.length === 0) return;
  // The DORI bands are their own PDF layer too, over the cones they split.
  page.inLayer(LAYER_DORI, () => {
    page.save().rectIn(view.x + clip.x, view.y + clip.y, clip.w, clip.h, "W n");
    for (const band of bands) {
      page.save().fillAlpha(band.alpha).fillRgb(band.color).ringsIn(band.rings, "f*");
      page.restore();
    }
    for (const band of bands) {
      page.save().strokeRgb(tint(band.color, EDGE_TINT)).lineWidthIn(0.004).ringsIn(band.rings, "s");
      page.restore();
    }
    page.restore();
  });
}
