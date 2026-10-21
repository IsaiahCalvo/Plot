import { findViewport, viewportCrop, type PlotViewport } from "../document/viewports.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
import { PX_PER_IN } from "./camera.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions, imageUnderlaySrc } from "./underlay-raster.ts";

/** The view's crop and its pixel box: the unturned crop at the view's zoom (enlarged-plan-ui.ts viewBoxHtml). */
function boxOf(vp: PlotViewport): { crop: { xIn: number; yIn: number; widthIn: number; heightIn: number }; widthIn: number; heightIn: number } {
  const crop = viewportCrop(vp);
  return { crop, widthIn: crop.widthIn * vp.k, heightIn: crop.heightIn * vp.k };
}

/**
 * Paints the floor plan into each view's frame. A PDF plan is
 * rendered for the crop alone, at the frame's own pixel size, so a closet at
 * four times the plan reads sharp instead of a blurred blow-up. Renders are
 * kept by what they show, so a desk repaint does not run pdf.js again.
 */

const RESOLUTION = 2;
const cache = new Map<string, Promise<HTMLCanvasElement | null>>();

function keyOf(underlay: Underlay, vp: PlotViewport): string {
  const { crop, widthIn, heightIn } = boxOf(vp);
  const p = underlay.placement;
  const bytes = underlay.source.bytesBase64;
  return [bytes.length, bytes.slice(0, 64), bytes.slice(-64), underlay.source.page, p.xIn, p.yIn, p.widthIn, p.heightIn, crop.xIn, crop.yIn, widthIn, heightIn, vp.k].join("|");
}

async function renderCrop(underlay: Underlay, vp: PlotViewport): Promise<HTMLCanvasElement | null> {
  const k = vp.k;
  const { crop, widthIn, heightIn } = boxOf(vp);
  const scalePx = PX_PER_IN * RESOLUTION;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(widthIn * scalePx));
  canvas.height = Math.max(1, Math.round(heightIn * scalePx));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return null;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const task = pdfjs.getDocument({ data: decodeUnderlayBytes(underlay.source.bytesBase64).slice(), disableAutoFetch: true, disableStream: true });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(underlay.source.page);
    const base = page.getViewport({ scale: 1 });
    const placedWidthPx = underlay.placement.widthIn * k * scalePx;
    const viewport = page.getViewport({
      scale: placedWidthPx / base.width,
      offsetX: (underlay.placement.xIn - crop.xIn) * k * scalePx,
      offsetY: (underlay.placement.yIn - crop.yIn) * k * scalePx,
    });
    await page.render({ canvasContext: context, canvas, viewport, ...pdfRenderOptions() }).promise;
  } finally {
    await pdf.destroy();
  }
  return canvas;
}

export async function paintEnlargedPlans(root: ParentNode, sheet: Sheet, extra: readonly PlotViewport[] = []): Promise<void> {
  const underlay = sheet.viewport.underlay;
  for (const frame of root.querySelectorAll<HTMLElement>("[data-enlarged-plan], [data-viewport-picture]")) {
    const crop = frame.querySelector<HTMLElement>("[data-enlarged-crop]");
    const id = frame.dataset.enlargedPlan ?? frame.dataset.viewportPicture ?? "";
    // The key plan's view is worked out, not stored: the desk hands it in.
    const plan = findViewport(sheet, id) ?? extra.find((vp) => vp.id === id);
    if (!crop || !plan) continue;
    const shown = underlay && !isLayerHidden(sheet.layerStates, underlay.layerId) && !plan.hiddenLayerIds.includes(underlay.layerId) ? underlay : null;
    if (!shown) {
      crop.replaceChildren();
      continue;
    }
    const display = underlayDisplayOf(shown);
    if (shown.source.kind === "image") {
      const k = plan.k;
      const box = viewportCrop(plan);
      const img = document.createElement("img");
      img.className = "underlay-graphic";
      img.dataset.tone = display.tone;
      img.alt = "";
      img.draggable = false;
      img.style.cssText = `left:${(shown.placement.xIn - box.xIn) * k * PX_PER_IN}px;top:${(shown.placement.yIn - box.yIn) * k * PX_PER_IN}px;width:${shown.placement.widthIn * k * PX_PER_IN}px;height:${shown.placement.heightIn * k * PX_PER_IN}px;opacity:${display.opacity}`;
      img.src = imageUnderlaySrc(shown);
      crop.replaceChildren(img);
      continue;
    }
    const key = keyOf(shown, plan);
    // A new view stays hidden until its plan is drawn, so it comes in whole: it
    // used to show an empty frame for a few frames first (full job walk,
    // 2026-10-21). A view already showing keeps its picture until the new one is ready.
    const fresh = !cache.has(key) && crop.childElementCount === 0;
    if (fresh) frame.dataset.painting = "";
    if (!cache.has(key)) cache.set(key, renderCrop(shown, plan).catch(() => null));
    const source = await cache.get(key)!;
    delete frame.dataset.painting;
    if (!source || !crop.isConnected) {
      crop.replaceChildren();
      continue;
    }
    const canvas = document.createElement("canvas");
    canvas.className = "underlay-graphic";
    canvas.dataset.tone = display.tone;
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    const size = boxOf(plan);
    canvas.style.cssText = `left:0;top:0;width:${size.widthIn * PX_PER_IN}px;height:${size.heightIn * PX_PER_IN}px;opacity:${display.opacity}`;
    crop.replaceChildren(canvas);
  }
}
