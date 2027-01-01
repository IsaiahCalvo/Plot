import { planLayersRender } from "./plan-layers-pdfjs.ts";
import { planLayersKey } from "../document/plan-layers.ts";
import { findViewport, viewportCrop, type PlotViewport } from "../document/viewports.ts";
import { isLayerHidden } from "../document/layers.ts";
import { deskFades, fadeOf, viewFades } from "../document/layer-fade.ts";
import { planMarksKey, underlayPdfData, viewShownUnderlay } from "../document/plan-marks.ts";
import { pdfMarksPdf } from "./desk-pdf-marks.ts";
import type { Sheet } from "../document/sheet.ts";
import type { Underlay } from "../document/underlay.ts";
import { underlayDisplayOf, underlayWeightOf } from "../document/underlay-display.ts";
import { thickenRaster } from "./underlay-tone.ts";
import { PX_PER_IN } from "./camera.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions, imageUnderlaySrc } from "./underlay-raster.ts";
import { shownPlacement } from "../document/underlay-clip.ts";

/** Crop plan (underlay-clip.ts): a view shows the plan cut to its boundary, as the main view and the PDF do. */
function clipCrop(crop: HTMLElement, underlay: Underlay | null, vp: PlotViewport): void {
  if (!underlay?.clip) {
    crop.style.clipPath = "";
    return;
  }
  const box = viewportCrop(vp);
  const s = shownPlacement(underlay);
  const at = (v: number, o: number): string => `${Math.round((v - o) * vp.k * PX_PER_IN * 100) / 100}px`;
  const [x0, y0, x1, y1] = [at(s.xIn, box.xIn), at(s.yIn, box.yIn), at(s.xIn + s.widthIn, box.xIn), at(s.yIn + s.heightIn, box.yIn)];
  crop.style.clipPath = `polygon(${x0} ${y0}, ${x1} ${y0}, ${x1} ${y1}, ${x0} ${y1})`;
}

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
const MAX_PIXELS = 8_000_000;
const cache = new Map<string, Promise<HTMLCanvasElement | null>>();
/** The canvas last put on screen for each render: a full paint drops it, and the next paint moves it back instead of copying it again. */
const shownCanvas = new Map<string, HTMLCanvasElement>();
/** What each view last showed, and the part of the plan it was: the stand-in while a pan, a resize or a new scale draws. */
const lastPicture = new Map<string, { readonly canvas: HTMLCanvasElement; readonly plan: string; readonly crop: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number } }>();

/** The plan itself, whatever part of it a view shows. */
function planOf(underlay: Underlay): string {
  const { source, placement: p } = underlay;
  return [source.page, source.bytesBase64.length, source.bytesBase64.slice(-64), p.xIn, p.yIn, p.widthIn, p.heightIn, planLayersKey(underlay)].join("|");
}

/** The picture already drawn, laid where its part of the plan sits in the view now. A heavy plan takes a second to draw, and the view stood blank for it. */
export function standInBox(was: { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number }, vp: PlotViewport): { left: number; top: number; width: number; height: number } {
  const now = viewportCrop(vp);
  const px = vp.k * PX_PER_IN;
  return { left: (was.xIn - now.xIn) * px, top: (was.yIn - now.yIn) * px, width: was.widthIn * px, height: was.heightIn * px };
}

function viewUnderlay(sheet: Sheet, vp: PlotViewport): { underlay: Underlay | null; marks: boolean } {
  return viewShownUnderlay(sheet, vp.hiddenLayerIds);
}

function keyOf(underlay: Underlay, vp: PlotViewport): string {
  const { crop, widthIn, heightIn } = boxOf(vp);
  const p = underlay.placement;
  const bytes = underlay.source.bytesBase64;
  return [bytes.length, bytes.slice(0, 64), bytes.slice(-64), underlay.source.page, p.xIn, p.yIn, p.widthIn, p.heightIn, crop.xIn, crop.yIn, widthIn, heightIn, vp.k, underlayWeightOf(underlay)].join("|") + planMarksKey(underlay) + planLayersKey(underlay);
}

async function renderCrop(underlay: Underlay, vp: PlotViewport): Promise<HTMLCanvasElement | null> {
  const k = vp.k;
  const { crop, widthIn, heightIn } = boxOf(vp);
  // Twice the frame's pixels, but no more than MAX_PIXELS: the main view's picture,
  // shown while another view is live, was 6196 x 4399 (27 million pixels, 250 ms to
  // fill and copy on the double-click into the view).
  const fit = Math.min(1, Math.sqrt(MAX_PIXELS / Math.max(1, widthIn * heightIn * (PX_PER_IN * RESOLUTION) ** 2)));
  const scalePx = PX_PER_IN * RESOLUTION * fit;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(widthIn * scalePx));
  canvas.height = Math.max(1, Math.round(heightIn * scalePx));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return null;
  // No white fill here: pdf.js fills the page white itself (beginDrawing). Ours ran
  // on the paint's own turn, 100 ms on a big view, before the render even started.
  const task = pdfjs.getDocument({ data: await underlayPdfData(underlay), disableAutoFetch: true, disableStream: true });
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
    await page.render({ canvasContext: context, canvas, viewport, ...pdfRenderOptions(), ...(await planLayersRender(pdf, underlay)) }).promise;
  } finally {
    await pdf.destroy();
  }
  // The plan's added line weight, as the live plan and the issued PDF draw it (underlay-tone.ts).
  const weight = underlayWeightOf(underlay);
  if (weight > 0) {
    const once = document.createElement("canvas");
    once.width = canvas.width;
    once.height = canvas.height;
    once.getContext("2d", { alpha: false })?.drawImage(canvas, 0, 0);
    thickenRaster(context, once, weight, scalePx * k);
  }
  return canvas;
}

/**
 * The customer's marks over a view's crop (KAL-671 leftover, KAL-685): the marks-only PDF (desk-pdf-marks.ts)
 * drawn on a clear canvas the size of the plan's own, at the same scale and offset. Its own canvas, so the
 * plan's tone never grays them: they keep their colors, as on the main view and in print. Null with no marks.
 */
async function renderMarksCrop(underlay: Underlay, vp: PlotViewport, size: { width: number; height: number }): Promise<HTMLCanvasElement | null> {
  const only = await pdfMarksPdf(underlay);
  if (!only) return null;
  const { crop, widthIn } = boxOf(vp);
  const scalePx = size.width / Math.max(1e-9, widthIn);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const pdf = await pdfjs.getDocument({ data: only, disableAutoFetch: true, disableStream: true }).promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: (underlay.placement.widthIn * vp.k * scalePx) / base.width,
      offsetX: (underlay.placement.xIn - crop.xIn) * vp.k * scalePx,
      offsetY: (underlay.placement.yIn - crop.yIn) * vp.k * scalePx,
    });
    await page.render({ canvasContext: context, canvas, viewport, background: "rgba(0,0,0,0)" }).promise;
  } finally {
    await pdf.destroy();
  }
  return canvas;
}

const marksCache = new Map<string, Promise<HTMLCanvasElement | null>>();

/**
 * The main view's picture, drawn ahead in idle time on a Sheet with added views:
 * the double-click into one shows it in place of the live plan, and drawing it
 * then left the main plan blank for half a second (control check 2026-10-22).
 */
let warmTimer = 0;
function warmMainPicture(sheet: Sheet): void {
  const main = findViewport(sheet, "main");
  const underlay = main ? viewUnderlay(sheet, main).underlay : null;
  if (!underlay || underlay.source.kind === "image" || !main || (sheet.enlargedPlans?.length ?? 0) === 0) return;
  const key = keyOf(underlay, main);
  if (cache.has(key)) return;
  window.clearTimeout(warmTimer);
  warmTimer = window.setTimeout(() => {
    const idle = (globalThis as { requestIdleCallback?: (run: () => void) => number }).requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 0));
    idle(() => {
      if (!cache.has(key)) cache.set(key, renderCrop(underlay, main).catch(() => null));
    });
  }, 800);
}

export async function paintEnlargedPlans(root: ParentNode, sheet: Sheet, extra: readonly PlotViewport[] = []): Promise<void> {
  warmMainPicture(sheet);
  const underlay = sheet.viewport.underlay;
  seedLiveDetail(root, sheet);
  for (const frame of root.querySelectorAll<HTMLElement>("[data-enlarged-plan], [data-viewport-picture]")) {
    const crop = frame.querySelector<HTMLElement>("[data-enlarged-crop]");
    const id = frame.dataset.enlargedPlan ?? frame.dataset.viewportPicture ?? "";
    // The key plan's view is worked out, not stored: the desk hands it in.
    const plan = findViewport(sheet, id) ?? extra.find((vp) => vp.id === id);
    if (!crop || !plan) continue;
    const seen = viewUnderlay(sheet, plan);
    const shown = underlay && seen.underlay && !isLayerHidden(sheet.layerStates, underlay.layerId) && !plan.hiddenLayerIds.includes(underlay.layerId) ? seen.underlay : null;
    clipCrop(crop, shown, plan);
    if (!shown) {
      crop.replaceChildren();
      continue;
    }
    // The plan's Layer opacity, or this view's own (Rayon's view overrides), as the live plan and print fade it.
    const fade = fadeOf(viewFades(deskFades(), plan.layerOpacity), shown.layerId);
    crop.style.opacity = fade < 1 ? String(fade) : "";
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
    const lastKey = `${sheet.id}|${id}`;
    const last = lastPicture.get(lastKey);
    if (!cache.has(key) && last && last.plan === planOf(shown) && (!last.canvas.isConnected || last.canvas.parentElement === crop)) {
      const at = standInBox(last.crop, plan);
      last.canvas.style.cssText = `left:${at.left}px;top:${at.top}px;width:${at.width}px;height:${at.height}px;opacity:${display.opacity}`;
      last.canvas.dataset.tone = display.tone;
      crop.replaceChildren(last.canvas);
    }
    const fresh = !cache.has(key) && crop.childElementCount === 0;
    if (fresh) frame.dataset.painting = "";
    if (!cache.has(key)) cache.set(key, renderCrop(shown, plan).catch(() => null));
    const source = await cache.get(key)!;
    delete frame.dataset.painting;
    if (!source || !crop.isConnected) {
      crop.replaceChildren();
      continue;
    }
    // Copying a big view's pixels took 95 ms on every desk paint (entering a view, leaving it).
    const kept = shownCanvas.get(key);
    const reuse = kept && (!kept.isConnected || kept.parentElement === crop) ? kept : null;
    const canvas = reuse ?? document.createElement("canvas");
    if (!reuse) {
      canvas.width = source.width;
      canvas.height = source.height;
      canvas.getContext("2d")?.drawImage(source, 0, 0);
      shownCanvas.set(key, canvas);
      if (shownCanvas.size > 24) shownCanvas.delete(shownCanvas.keys().next().value!);
    }
    canvas.className = "underlay-graphic";
    delete canvas.dataset.seed;
    canvas.dataset.tone = display.tone;
    const size = boxOf(plan);
    lastPicture.set(lastKey, { canvas, plan: planOf(shown), crop: size.crop });
    if (lastPicture.size > 24) lastPicture.delete(lastPicture.keys().next().value!);
    canvas.style.cssText = `left:0;top:0;width:${size.widthIn * PX_PER_IN}px;height:${size.heightIn * PX_PER_IN}px;opacity:${display.opacity}`;
    // The customer's marks over the plan, on their own clear canvas, when the Customer marks Layer is on.
    const marksKey = `${key}|customer`;
    if (seen.marks && !marksCache.has(marksKey)) {
      marksCache.set(marksKey, renderMarksCrop(shown, plan, { width: source.width, height: source.height }).catch(() => null));
      while (marksCache.size > 24) marksCache.delete(marksCache.keys().next().value!);
    }
    const marks = seen.marks ? await marksCache.get(marksKey)! : null;
    if (!crop.isConnected) continue;
    if (marks) {
      marks.className = "enlarged-marks";
      marks.style.cssText = `position:absolute;left:0;top:0;width:${size.widthIn * PX_PER_IN}px;height:${size.heightIn * PX_PER_IN}px;pointer-events:none`;
    }
    const want = marks ? [canvas, marks] : [canvas];
    if (crop.childElementCount !== want.length || want.some((node, index) => crop.children[index] !== node)) crop.replaceChildren(...want);
  }
}

/**
 * The double-click into an added view: its picture was drawn sharp at the view's
 * zoom, while the live plan under it is the one 96 px an inch bitmap, soft until
 * the sharp redraw lands 300 ms later (underlay-detail.ts). The picture goes in
 * as that redraw's stand-in, so the plan reads the same before and after the
 * switch; the redraw replaces it when it lands.
 */
function seedLiveDetail(root: ParentNode, sheet: Sheet): void {
  const hit = root.querySelector<HTMLElement>("[data-live-viewport]");
  const host = hit?.querySelector<HTMLElement>("[data-underlay-host]");
  const vp = hit ? findViewport(sheet, hit.dataset.liveViewport ?? "") : null;
  const underlay = vp ? viewUnderlay(sheet, vp).underlay : null;
  if (!host || !vp || underlay?.source.kind !== "pdf" || host.querySelector(".underlay-detail")) return;
  if (isLayerHidden(sheet.layerStates, underlay.layerId) || vp.hiddenLayerIds.includes(underlay.layerId)) return;
  const picture = shownCanvas.get(keyOf(underlay, vp));
  if (!picture || picture.isConnected) return;
  const base = host.querySelector<HTMLElement>('canvas[data-underlay="pdf"]');
  const crop = viewportCrop(vp);
  const display = underlayDisplayOf(underlay);
  picture.className = "underlay-graphic underlay-detail";
  picture.dataset.seed = "";
  picture.dataset.tone = display.tone;
  delete picture.dataset.baked;
  picture.style.cssText = `left:${crop.xIn * PX_PER_IN}px;top:${crop.yIn * PX_PER_IN}px;width:${crop.widthIn * PX_PER_IN}px;height:${crop.heightIn * PX_PER_IN}px;opacity:${base?.style.opacity || display.opacity}`;
  host.append(picture);
}
