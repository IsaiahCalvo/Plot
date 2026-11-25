import { isLayerHidden, isLayerLocked, layerColor, LAYER_DORI, LAYER_VIEW_CONES, isDeviceHidden, isDeviceLocked } from "../document/layers.ts";
import { deskFade, fadeAttr, fadeCss } from "../document/layer-fade.ts";
import type { PlotDocument } from "../document/model.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import type { ConePoint } from "../document/view-cone-geometry.ts";
import { flatConeFills, type ConeFill } from "../document/view-cone-flat.ts";
import { doriAlphas } from "../document/view-cone.ts";
import { deviceViewCone } from "../document/view-cone-resolve.ts";
import { coneClipBox, coneColors } from "../document/view-cone-colors.ts";
import { gripPadSvg, handleSize, RING_PX, ROTATE_R_PX } from "./handles.ts";
import { markSlotDirty } from "../shell/paint-slots.ts";

/**
 * Camera view cones on the desk (docs/spec/v2/view-cones.md). Only when the
 * Sheet's View cones Layer is on: a pale fan under every camera with lens
 * data on a scaled plan, in the Layer's color, and one turn handle at the tip
 * of the picked camera's cone. The cones sit over the Underlay and under the
 * walls, Shapes and Devices; the handle sits over everything.
 */

/** The turn handle never sits further than this from the camera, in screen pixels. */
export const HANDLE_REACH_PX = 96;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function ringPath(ring: readonly ConePoint[], px: number): string {
  return `M${ring.map((pt) => `${(pt.xIn * px).toFixed(2)} ${(pt.yIn * px).toFixed(2)}`).join("L")}Z`;
}

/** The cone fill on the desk and in print (print-view-cones.ts FILL_ALPHA, draw.css .view-cone). */
const CONE_FILL_ALPHA = 0.1;

export function viewConesOn(sheet: Sheet): boolean {
  return !isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES);
}

export function renderViewConeLayerHtml(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom?: number }): string {
  const { document, sheet, pxPerIn: px } = input;
  if (!viewConesOn(sheet)) return "";
  const view = viewportBoxInches(sheet);
  const box = `viewBox="0 0 ${view.w * px} ${view.h * px}"`;
  const color = layerColor(LAYER_VIEW_CONES, document.layers);
  const picked = new Set(selectedDeviceIds(document.selection));
  const fans: string[] = [];
  // Cones of one color fill once, as the Issue prints them (view-cone-flat.ts): their own paths then carry the edge only.
  const flat: ConeFill[] = [];
  let handle = "";
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isDeviceHidden(sheet.layerStates, device)) continue;
    const cone = deviceViewCone(document, sheet, device);
    if (!cone) continue;
    // By model, and by head on a multi-lens camera, as System Surveyor's surveys color them (view-cone-colors.ts).
    const colors = coneColors(document, device, cone.polygons.length);
    const oneColor = colors.every((item) => item === colors[0]);
    const chosen = picked.has(device.id) && picked.size === 1;
    // With the DORI bands on, every zone reads at its purpose's own tone (view-cone.ts DORI_TONE), the Legend's key.
    const tones = cone.bands && cone.purpose ? doriAlphas(cone.purpose, cone.bands.map((band) => band.purpose)) : null;
    const tone = tones && !chosen ? `;fill-opacity:${tones.cone}` : "";
    // The picked cone keeps its own, stronger fill; the rest share one fill a color.
    const shared = !chosen;
    const fan = (colorOf: string, d: string): string => `<path class="view-cone${chosen ? " is-picked" : ""}" data-cone-device="${esc(device.id)}" style="--cone:${esc(colorOf)}${shared ? ";fill-opacity:0" : tone}" d="${d}" />`;
    const alpha = tones?.cone ?? CONE_FILL_ALPHA;
    // One color: one path, so overlapping heads fill once. Head colors: a path a head.
    if (oneColor) {
      fans.push(fan(colors[0]!, cone.polygons.map((ring) => ringPath(ring, px)).join("")));
      if (shared) flat.push({ rings: cone.polygons, alpha, color: colors[0]! });
    } else
      cone.polygons.forEach((ring, head) => {
        fans.push(fan(colors[head]!, ringPath(ring, px)));
        if (shared) flat.push({ rings: [ring], alpha, color: colors[head]! });
      });
    // DORI bands (IEC 62676-4), farthest first so each nearer, stricter band lies on top and reads a step darker.
    [...(cone.bands ?? [])].reverse().forEach((band, index) => {
      fans.push(`<path class="view-cone-band" data-cone-band="${band.purpose}" style="--cone:${esc(oneColor ? colors[0]! : color)};fill-opacity:${(tones?.bands[index] ?? 0.13).toFixed(3)}"${fadeAttr(deskFade(LAYER_DORI))} d="${band.polygons.map((ring) => ringPath(ring, px)).join("")}"><title>${esc(band.label)}: to ${Math.round(band.reachM * 3.28084)} ft</title></path>`);
    });
    const free = !isLayerLocked(sheet.layerStates, LAYER_VIEW_CONES) && !isDeviceLocked(sheet.layerStates, device);
    if (chosen && free) {
      const zoom = input.zoom ?? 1;
      const r = handleSize(ROTATE_R_PX, zoom);
      const ring = handleSize(RING_PX, zoom);
      const ax = device.placement.xIn * px;
      const ay = device.placement.yIn * px;
      // At the tip, or HANDLE_REACH_PX out along the heading when the tip is
      // farther: a 40 ft cone's tip is often off the screen, and a turn only
      // needs the direction.
      const far = Math.hypot(cone.tip.xIn * px - ax, cone.tip.yIn * px - ay);
      const near = Math.min(1, handleSize(HANDLE_REACH_PX, zoom) / Math.max(far, 1e-9));
      const tx = ax + (cone.tip.xIn * px - ax) * near;
      const ty = ay + (cone.tip.yIn * px - ay) * near;
      handle =
        `<line class="view-cone-aim" x1="${ax}" y1="${ay}" x2="${tx}" y2="${ty}" />` +
        gripPadSvg(`data-cone-handle="${esc(device.id)}"`, tx, ty, ROTATE_R_PX * 2, zoom) +
        `<circle class="handle handle-endpoint view-cone-handle" data-cone-handle="${esc(device.id)}" cx="${tx}" cy="${ty}" r="${r}" stroke-width="${ring}"><title>Drag to turn the camera. Shift snaps to 15°.</title></circle>`;
    }
  }
  if (fans.length === 0) return "";
  const style = `style="--cone:${esc(color)}"`;
  // Cut at the plan picture's edge too, as the Issue prints them: a nested svg is its own clip.
  const clip = coneClipBox(sheet);
  const cut = `x="${clip.x * px}" y="${clip.y * px}" width="${clip.w * px}" height="${clip.h * px}" viewBox="${clip.x * px} ${clip.y * px} ${clip.w * px} ${clip.h * px}"`;
  const fills = flatConeFills(flat)
    .map((fill) => `<path class="view-cone-fill" fill-rule="evenodd" style="--cone:${esc(fill.color)};fill-opacity:${fill.alpha}" d="${fill.rings.map((ring) => ringPath(ring, px)).join("")}" />`)
    .join("");
  // The View cones Layer's opacity on the cones alone, as print-view-cones.ts prints them; the handle stays solid.
  const cones = `<svg class="view-cone-layer" data-view-cone-layer ${box} style="--cone:${esc(color)}${fadeCss(deskFade(LAYER_VIEW_CONES))}" aria-hidden="true"><svg ${cut} overflow="hidden">${fills}${fans.join("")}</svg></svg>`;
  const grips = handle ? `<svg class="view-cone-handles" ${box} ${style}>${handle}</svg>` : "";
  return cones + grips;
}

/**
 * Repaint only the cones during a turn. A full paint would end the drag's
 * one undo step (main.ts `render` closes the field session), so the frames
 * swap these two layers in place and the release paints the rest.
 */
export function repaintViewCones(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom: number }): void {
  const layer = document.querySelector("[data-view-cone-layer]");
  const host = layer?.parentElement;
  if (!layer || !host) return;
  const template = document.createElement("template");
  template.innerHTML = renderViewConeLayerHtml(input);
  // In the cones slot, where the old layer stood, never inside the next slot.
  layer.before(template.content);
  host.querySelectorAll(".view-cone-layer, .view-cone-handles").forEach((node) => {
    if (node === layer || node === layer.nextElementSibling) node.remove();
  });
  markSlotDirty("cones");
}
