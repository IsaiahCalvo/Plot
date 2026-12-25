import { MIN_ZOOM } from "../document/drawing-geometry.ts";
import { isLayerHidden, isLayerLocked, layerColor, LAYER_DORI, LAYER_VIEW_CONES, isDeviceHidden, isDeviceLocked } from "../document/layers.ts";
import { deskFade, fadeAttr, fadeCss } from "../document/layer-fade.ts";
import type { Device, PlotDocument } from "../document/model.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import type { ConePoint } from "../document/view-cone-geometry.ts";
import { flatConeFills, type ConeFill } from "../document/view-cone-flat.ts";
import { doriAlphas } from "../document/view-cone.ts";
import { deviceViewCone } from "../document/view-cone-resolve.ts";
import { coneClipBox, coneColors } from "../document/view-cone-colors.ts";
import { matchLineCut } from "../document/view-cone-match-cut.ts";
import { planTextNow } from "../document/plan-text-read.ts";
import { deviceRotateAt } from "./device-frame.ts";
import { gripPadSvg, GRIP_RING_PX, handleSize, ROTATE_R_PX } from "./handles.ts";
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
/** Minimum screen-pixel standoff so a zoomed-out cone handle never sits on top of the camera body. */
export const HANDLE_MIN_REACH_PX = 36;
/** On coarse/touch pointers, keep the cone handle past the 22 px device touch target + 22 px handle pad. */
export const HANDLE_MIN_REACH_COARSE_PX = 48;

/** From the rotate handle's middle to the turn handle's: the two dots and a gap a mouse can aim between. */
export const HANDLE_APART_PX = 24;

/**
 * Position of a cone or beam turn handle in layout px, plus the maximum screen-px
 * hit-pad radius that keeps the pad strictly clear of the device center.
 */
export function coneHandlePoint(
  apex: { x: number; y: number },
  tip: { x: number; y: number },
  zoom: number,
  coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches,
  rotate: { x: number; y: number } | null = null,
): { x: number; y: number; maxPadPx: number } {
  const dx = tip.x - apex.x;
  const dy = tip.y - apex.y;
  const far = Math.hypot(dx, dy);
  const safeZoom = Math.max(zoom, MIN_ZOOM);
  const minReachPx = coarse ? HANDLE_MIN_REACH_COARSE_PX : HANDLE_MIN_REACH_PX;
  const minUnits = handleSize(minReachPx, safeZoom);
  const maxUnits = handleSize(HANDLE_REACH_PX, safeZoom);
  const usual = far > 1e-9 ? Math.min(maxUnits, Math.max(far, minUnits)) : minUnits;
  const reach = clearOfRotate(usual, far > 1e-9 ? { x: dx / far, y: dy / far } : { x: 0, y: -1 }, apex, rotate, handleSize(HANDLE_APART_PX, safeZoom));
  const scale = far > 1e-9 ? reach / far : 0;
  const x = far > 1e-9 ? apex.x + dx * scale : apex.x;
  const y = far > 1e-9 ? apex.y + dy * scale : apex.y - minUnits;
  const reachScreenPx = reach * safeZoom;
  // Leave at least 16 screen px around the device center free for moving the device.
  const maxPadPx = Math.max(ROTATE_R_PX, reachScreenPx - 16);
  return { x, y, maxPadPx };
}

/** The reach that keeps the turn handle off the symbol's own rotate handle: past it, on the same line. */
function clearOfRotate(reach: number, aim: { x: number; y: number }, apex: { x: number; y: number }, rotate: { x: number; y: number } | null, apart: number): number {
  if (!rotate) return reach;
  const rx = rotate.x - apex.x;
  const ry = rotate.y - apex.y;
  if (Math.hypot(aim.x * reach - rx, aim.y * reach - ry) >= apart) return reach;
  const along = rx * aim.x + ry * aim.y;
  const off = Math.abs(rx * aim.y - ry * aim.x);
  return along + Math.sqrt(Math.max(0, apart * apart - off * off));
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function ringPath(ring: readonly ConePoint[], px: number): string {
  return `M${ring.map((pt) => `${(pt.xIn * px).toFixed(2)} ${(pt.yIn * px).toFixed(2)}`).join("L")}Z`;
}

/** The picked Device's rotate handle, in layout px. */
export function rotateAtPx(document: PlotDocument, sheet: Sheet, device: Device, zoom: number, px: number): { x: number; y: number } | null {
  const at = deviceRotateAt(document, sheet, device, zoom);
  return at && { x: at.xIn * px, y: at.yIn * px };
}

/** The cone fill on the desk and in print (print-view-cones.ts FILL_ALPHA, draw.css .view-cone). */
const CONE_FILL_ALPHA = 0.1;

export function viewConesOn(sheet: Sheet): boolean {
  return !isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES);
}

type ConeLayerInput = {
  document: PlotDocument;
  sheet: Sheet;
  pxPerIn: number;
  zoom?: number;
  /** Only these Devices' cones, or all but these: a drag's two layers (`carryViewCones`). */
  only?: ReadonlySet<string>;
  skip?: ReadonlySet<string>;
};

export function renderViewConeLayerHtml(input: ConeLayerInput): string {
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
  // On this Sheet's side of its match lines, as the Issue prints them (view-cone-match-cut.ts).
  const matchCut = matchLineCut(sheet, planTextNow(sheet) ?? [], document.devices);
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    if (isDeviceHidden(sheet.layerStates, device) || input.skip?.has(device.id) || (input.only && !input.only.has(device.id))) continue;
    const whole = deviceViewCone(document, sheet, device);
    if (!whole) continue;
    const cone = matchCut ? { ...whole, polygons: matchCut(whole.polygons), ...(whole.bands ? { bands: whole.bands.map((band) => ({ ...band, polygons: matchCut(band.polygons) })) } : {}) } : whole;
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
      const ring = handleSize(GRIP_RING_PX, zoom);
      const ax = device.placement.xIn * px;
      const ay = device.placement.yIn * px;
      // Stand off at least HANDLE_MIN_REACH_PX (48 on coarse) and at most HANDLE_REACH_PX
      // along the heading so the turn handle stays clear of the camera body at phone zoom
      // and within reach on a 40 ft cone.
      const pt = coneHandlePoint({ x: ax, y: ay }, { x: cone.tip.xIn * px, y: cone.tip.yIn * px }, zoom, undefined, rotateAtPx(document, sheet, device, zoom, px));
      handle =
        `<line class="view-cone-aim" x1="${ax}" y1="${ay}" x2="${pt.x}" y2="${pt.y}" />` +
        gripPadSvg(`data-cone-handle="${esc(device.id)}"`, pt.x, pt.y, ROTATE_R_PX * 2, zoom, pt.maxPadPx) +
        `<circle class="handle handle-endpoint view-cone-handle" data-cone-handle="${esc(device.id)}" cx="${pt.x}" cy="${pt.y}" r="${r}" stroke-width="${ring}"><title>Drag to turn the camera. Shift snaps to 15°.</title></circle>`;
    }
  }
  // The layer stays, empty, while the only cones on the Sheet are being dragged.
  if (fans.length === 0 && !input.skip) return "";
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
export function repaintViewCones(input: ConeLayerInput): void {
  const layer = document.querySelector("[data-view-cone-layer]");
  if (!layer) return;
  document.querySelectorAll("[data-cones-carried]").forEach((node) => node.remove());
  swapLayerHtml(layer, "view-cone-handles", renderViewConeLayerHtml(input));
  markSlotDirty("cones");
}

/** The picked camera's turn handle again at the zoom now, a screen size like every handle; the cones zoom with the paper. */
export function resizeConeHandle(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom: number }): void {
  const old = document.querySelector(".view-cone-handles");
  const id = old?.querySelector("[data-cone-handle]")?.getAttribute("data-cone-handle");
  if (!old || !id) return;
  const template = document.createElement("template");
  template.innerHTML = renderViewConeLayerHtml({ ...input, only: new Set([id]) });
  const now = template.content.querySelector(".view-cone-handles");
  if (now) old.replaceWith(now);
  markSlotDirty("cones");
}

/** Up to this many dragged cones are worked out each frame, cut at the walls where they are now; more slide as one. */
const LIVE_CONES = 8;
type Carried = HTMLElement & { __for?: { document: PlotDocument; key: string } };

/**
 * A Device drag's frame: the dragged cameras' cones, and a picked one's turn handle, go with them, so
 * the release moves nothing he did not already see. The other cones are painted once, at the first
 * frame: with 120 cameras on a Sheet, painting them all each frame took 50 ms. The release, or a zero
 * move, paints every cone in one layer again (`repaintViewCones`).
 */
export function carryViewCones(input: { document: PlotDocument; sheet: Sheet; pxPerIn: number; zoom: number; ids: ReadonlySet<string>; dxIn: number; dyIn: number; moved: PlotDocument; copy?: boolean; still?: boolean }): void {
  const { document: home, sheet, pxPerIn, zoom, ids, dxIn, dyIn } = input;
  // A corner drag about the middle moves nothing, yet its handle still stands off the growing symbol.
  if (!dxIn && !dyIn && !input.still) return repaintViewCones({ document: home, sheet, pxPerIn, zoom });
  const key = `${input.copy ? "copy " : ""}${[...ids].join(" ")}`;
  let carried = document.querySelector<Carried>("[data-cones-carried]");
  const slide = ids.size > LIVE_CONES;
  if (!carried || carried.__for?.document !== home || carried.__for.key !== key) {
    // A copy leaves the originals home, their cones with them and unpicked.
    repaintViewCones(input.copy ? { document: { ...home, selection: { kind: "none" } }, sheet, pxPerIn, zoom } : { document: home, sheet, pxPerIn, zoom, skip: ids });
    const layer = document.querySelector("[data-view-cone-layer]");
    if (!layer) return;
    carried = document.createElement("div") as Carried;
    carried.className = "view-cones-carried";
    carried.dataset.conesCarried = "";
    carried.__for = { document: home, key };
    layer.after(carried);
    if (slide) carried.innerHTML = renderViewConeLayerHtml({ document: home, sheet, pxPerIn, zoom, only: ids });
  }
  if (slide) carried.style.translate = `${dxIn * pxPerIn}px ${dyIn * pxPerIn}px`;
  else carried.innerHTML = renderViewConeLayerHtml({ document: input.moved, sheet, pxPerIn, zoom, only: ids });
}

/**
 * New layer HTML in its slot, where the old layer stood, never inside the next slot. The old turn
 * handle goes with the old layer: left behind, a turn drew a trail of handles round the camera.
 */
export function swapLayerHtml(layer: Element, handlesClass: string, html: string): void {
  const next = layer.nextElementSibling;
  const template = document.createElement("template");
  template.innerHTML = html;
  layer.before(template.content);
  layer.remove();
  if (next?.classList.contains(handlesClass)) next.remove();
}
