import { enlargeFactor, enlargedCrop, type EnlargedPlan } from "../document/enlarged-plans.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
import { PX_PER_IN } from "./camera.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions, imageUnderlaySrc } from "./underlay-raster.ts";

/**
 * Paints the floor plan into each enlarged plan's frame. A PDF plan is
 * rendered for the crop alone, at the frame's own pixel size, so a closet at
 * four times the plan reads sharp instead of a blurred blow-up. Renders are
 * kept by what they show, so a desk repaint does not run pdf.js again.
 */

const RESOLUTION = 2;
const cache = new Map<string, Promise<HTMLCanvasElement | null>>();

function keyOf(underlay: Underlay, sheet: Sheet, plan: EnlargedPlan): string {
  const crop = enlargedCrop(sheet, plan);
  const p = underlay.placement;
  const bytes = underlay.source.bytesBase64;
  return [bytes.length, bytes.slice(0, 64), bytes.slice(-64), underlay.source.page, p.xIn, p.yIn, p.widthIn, p.heightIn, crop.xIn, crop.yIn, plan.widthIn, plan.heightIn, enlargeFactor(sheet, plan)].join("|");
}

async function renderCrop(underlay: Underlay, sheet: Sheet, plan: EnlargedPlan): Promise<HTMLCanvasElement | null> {
  const k = enlargeFactor(sheet, plan);
  const crop = enlargedCrop(sheet, plan);
  const scalePx = PX_PER_IN * RESOLUTION;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(plan.widthIn * scalePx));
  canvas.height = Math.max(1, Math.round(plan.heightIn * scalePx));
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

export async function paintEnlargedPlans(root: ParentNode, sheet: Sheet): Promise<void> {
  const underlay = sheet.viewport.underlay;
  const shown = underlay && !isLayerHidden(sheet.layerStates, underlay.layerId) ? underlay : null;
  for (const frame of root.querySelectorAll<HTMLElement>("[data-enlarged-plan]")) {
    const crop = frame.querySelector<HTMLElement>("[data-enlarged-crop]");
    const plan = sheet.enlargedPlans?.find((item) => item.id === frame.dataset.enlargedPlan);
    if (!crop || !plan) continue;
    crop.replaceChildren();
    if (!shown) continue;
    const display = underlayDisplayOf(shown);
    if (shown.source.kind === "image") {
      const k = enlargeFactor(sheet, plan);
      const box = enlargedCrop(sheet, plan);
      const img = document.createElement("img");
      img.className = "underlay-graphic";
      img.dataset.tone = display.tone;
      img.alt = "";
      img.draggable = false;
      img.style.cssText = `left:${(shown.placement.xIn - box.xIn) * k * PX_PER_IN}px;top:${(shown.placement.yIn - box.yIn) * k * PX_PER_IN}px;width:${shown.placement.widthIn * k * PX_PER_IN}px;height:${shown.placement.heightIn * k * PX_PER_IN}px;opacity:${display.opacity}`;
      img.src = imageUnderlaySrc(shown);
      crop.append(img);
      continue;
    }
    const key = keyOf(shown, sheet, plan);
    if (!cache.has(key)) cache.set(key, renderCrop(shown, sheet, plan).catch(() => null));
    const source = await cache.get(key)!;
    if (!source || !crop.isConnected) continue;
    const canvas = document.createElement("canvas");
    canvas.className = "underlay-graphic";
    canvas.dataset.tone = display.tone;
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    canvas.style.cssText = `left:0;top:0;width:${plan.widthIn * PX_PER_IN}px;height:${plan.heightIn * PX_PER_IN}px;opacity:${display.opacity}`;
    crop.append(canvas);
  }
}
