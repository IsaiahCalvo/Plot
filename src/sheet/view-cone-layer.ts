import { isLayerHidden, isLayerLocked, layerColor, LAYER_VIEW_CONES } from "../document/layers.ts";
import type { PlotDocument } from "../document/model.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import type { ConePoint } from "../document/view-cone-geometry.ts";
import { deviceViewCone } from "../document/view-cone-resolve.ts";
import { handleSize, RING_PX, ROTATE_R_PX } from "./handles.ts";

/**
 * Camera view cones on the desk (docs/spec/v2/view-cones.md). Only when the
 * Sheet's View cones Layer is on: a pale fan under every camera with lens
 * data on a scaled plan, in the Layer's color, and one turn handle at the tip
 * of the picked camera's cone. The cones sit over the Underlay and under the
 * walls, Shapes and Devices; the handle sits over everything.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function ringPath(ring: readonly ConePoint[], px: number): string {
  return `M${ring.map((pt) => `${(pt.xIn * px).toFixed(2)} ${(pt.yIn * px).toFixed(2)}`).join("L")}Z`;
}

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
  let handle = "";
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isLayerHidden(sheet.layerStates, device.layerId)) continue;
    const cone = deviceViewCone(document, sheet, device);
    if (!cone) continue;
    const d = cone.polygons.map((ring) => ringPath(ring, px)).join("");
    const chosen = picked.has(device.id) && picked.size === 1;
    fans.push(`<path class="view-cone${chosen ? " is-picked" : ""}" data-cone-device="${esc(device.id)}" d="${d}" />`);
    const free = !isLayerLocked(sheet.layerStates, LAYER_VIEW_CONES) && !isLayerLocked(sheet.layerStates, device.layerId);
    if (chosen && free) {
      const zoom = input.zoom ?? 1;
      const r = handleSize(ROTATE_R_PX, zoom);
      const ring = handleSize(RING_PX, zoom);
      const ax = device.placement.xIn * px;
      const ay = device.placement.yIn * px;
      const tx = cone.tip.xIn * px;
      const ty = cone.tip.yIn * px;
      handle =
        `<line class="view-cone-aim" x1="${ax}" y1="${ay}" x2="${tx}" y2="${ty}" />` +
        `<circle class="handle handle-endpoint view-cone-handle" data-cone-handle="${esc(device.id)}" cx="${tx}" cy="${ty}" r="${r}" stroke-width="${ring}"><title>Drag to turn the camera. Shift snaps to 15°.</title></circle>`;
    }
  }
  if (fans.length === 0) return "";
  const style = `style="--cone:${esc(color)}"`;
  const cones = `<svg class="view-cone-layer" data-view-cone-layer ${box} ${style} aria-hidden="true">${fans.join("")}</svg>`;
  const grips = handle ? `<svg class="view-cone-handles" ${box} ${style}>${handle}</svg>` : "";
  return cones + grips;
}
