import { isLayerHidden, isLayerLocked, layerColor, LAYER_COVERAGE, isDeviceHidden, isDeviceLocked } from "../document/layers.ts";
import { deskFade, fadeCss } from "../document/layer-fade.ts";
import type { PlotDocument } from "../document/model.ts";
import type { RangePoint } from "../document/range-geometry.ts";
import { coverageGapsOn, coverageGapText } from "../document/range-checks.ts";
import { deviceCoverageShape } from "../document/range-resolve.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { markSlotDirty } from "../shell/paint-slots.ts";
import { gripPadSvg, handleSize, RING_PX, ROTATE_R_PX } from "./handles.ts";
import { HANDLE_REACH_PX } from "./view-cone-layer.ts";

/**
 * Coverage on the desk (docs/ui/build-v4/TOOLS-2.md), only while the Sheet's
 * Coverage Layer is on: a pale circle round each gateway, a narrow wedge from
 * each radio, in the Layer's color. A wireless lock past every gateway's reach
 * gets a red ring. A picked radio gets the cone's turn handle. It sits in the
 * plan group beside the view cones, so Viewport mode's plan camera moves it.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function ringPath(ring: readonly RangePoint[], px: number): string {
  return `M${ring.map((pt) => `${(pt.xIn * px).toFixed(2)} ${(pt.yIn * px).toFixed(2)}`).join("L")}Z`;
}

export function coverageOn(sheet: Sheet): boolean {
  return !isLayerHidden(sheet.layerStates, LAYER_COVERAGE);
}

export function renderRangeLayerHtml(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom?: number }): string {
  const { document, sheet, pxPerIn: px } = input;
  if (!coverageOn(sheet)) return "";
  const view = viewportBoxInches(sheet);
  const box = `viewBox="0 0 ${view.w * px} ${view.h * px}"`;
  const color = layerColor(LAYER_COVERAGE, document.layers);
  const picked = new Set(selectedDeviceIds(document.selection));
  const zoom = input.zoom ?? 1;
  const shapes: string[] = [];
  let handle = "";
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isDeviceHidden(sheet.layerStates, device)) continue;
    const shape = deviceCoverageShape(document, sheet, device);
    if (!shape) continue;
    const chosen = picked.has(device.id) && picked.size === 1;
    const kind = shape.coverage.kind;
    shapes.push(`<path class="range-shape is-${kind}${chosen ? " is-picked" : ""}" data-range-device="${esc(device.id)}" d="${ringPath(shape.polygon, px)}" />`);
    const free = !isLayerLocked(sheet.layerStates, LAYER_COVERAGE) && !isDeviceLocked(sheet.layerStates, device);
    if (chosen && free && kind === "beam") {
      const ax = shape.apex.xIn * px;
      const ay = shape.apex.yIn * px;
      const far = Math.hypot(shape.tip.xIn * px - ax, shape.tip.yIn * px - ay);
      const near = Math.min(1, handleSize(HANDLE_REACH_PX, zoom) / Math.max(far, 1e-9));
      const tx = ax + (shape.tip.xIn * px - ax) * near;
      const ty = ay + (shape.tip.yIn * px - ay) * near;
      handle =
        `<line class="view-cone-aim" x1="${ax}" y1="${ay}" x2="${tx}" y2="${ty}" />` +
        gripPadSvg(`data-range-handle="${esc(device.id)}"`, tx, ty, ROTATE_R_PX * 2, zoom) +
        `<circle class="handle handle-endpoint view-cone-handle" data-range-handle="${esc(device.id)}" cx="${tx}" cy="${ty}" r="${handleSize(ROTATE_R_PX, zoom)}" stroke-width="${handleSize(RING_PX, zoom)}"><title>Drag to turn the radio. Shift snaps to 15°.</title></circle>`;
    }
  }
  const marks = lockMarks(document, sheet, px, zoom);
  if (shapes.length === 0 && !marks) return "";
  const style = `style="--range:${esc(color)}"`;
  const fills = `<svg class="range-layer" data-range-layer ${box} style="--range:${esc(color)}${fadeCss(deskFade(LAYER_COVERAGE))}" aria-hidden="true">${shapes.join("")}${marks}</svg>`;
  const grips = handle ? `<svg class="range-handles" ${box} ${style}>${handle}</svg>` : "";
  return fills + grips;
}

/** A red ring on each lock no gateway reaches, with the checker's sentence on hover. */
function lockMarks(document: PlotDocument, sheet: Sheet, px: number, zoom: number): string {
  const out: string[] = [];
  const r = handleSize(16, zoom);
  for (const gap of coverageGapsOn(document, sheet)) {
    if (gap.kind !== "lockOut" && gap.kind !== "lockOutdoors") continue;
    const lock = document.devices.find((device) => device.name === gap.lock && device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
    if (!lock || lock.placement.kind !== "placed") continue;
    const tip = coverageGapText(gap);
    out.push(`<circle class="range-miss" data-range-miss="${esc(lock.id)}" cx="${lock.placement.xIn * px}" cy="${lock.placement.yIn * px}" r="${r}"><title>${esc(tip)}</title></circle>`);
  }
  return out.join("");
}

/** Repaint only the coverage during a turn, like repaintViewCones. */
export function repaintRanges(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom: number }): void {
  const layer = document.querySelector("[data-range-layer]");
  const host = layer?.parentElement;
  if (!layer || !host) return;
  const template = document.createElement("template");
  template.innerHTML = renderRangeLayerHtml(input);
  layer.before(template.content);
  host.querySelectorAll(".range-layer, .range-handles").forEach((node) => {
    if (node === layer || node === layer.nextElementSibling) node.remove();
  });
  markSlotDirty("coverage");
}
