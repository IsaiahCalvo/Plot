import { planLayersRender } from "./plan-layers-pdfjs.ts";
import type { Underlay } from "../document/model.ts";
import { underlayPdfData } from "../document/plan-marks.ts";
import { underlayDisplayOf, underlayLevelsOf, underlayWeightOf, type UnderlayTone } from "../document/underlay-display.ts";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions } from "./underlay-raster.ts";
import { uniformLines } from "../shell/view-store.ts";
import { wrapUniformStroke } from "../vendor/survey-feel/uniformStroke.js";
import { keepRawRaster, paintTone, paintToneInSlices } from "./underlay-tone.ts";
import { liveViewportTurn, paintedScale, screenDeltaToPlan } from "./viewport-camera.ts";

/**
 * Zoomed in on a PDF plan, the one bitmap drawn at 96 px an inch goes soft.
 * Once a zoom or pan rests, the part of the plan on screen is drawn again at
 * the zoom step it needs (2x, 4x, 8x) and laid over the bitmap; while a
 * gesture runs, both simply scale with the paper, so no frame waits on pdf.js
 * (critique 5, finding 3 and regression 16). The last few steps are kept, so
 * zooming back to one redraws nothing. Zoomed out, the same is done at the smaller pixels the
 * zoom shows, so thin lines are not lost to the browser's shrinking.
 */

type Detail = { key: string; band: number; x: number; y: number; w: number; h: number; tone: UnderlayTone; levels: number; weight: number; canvas: HTMLCanvasElement };

const kept: Detail[] = [];
const KEEP = 4;
/** Device px in one detail bitmap, at most: about 32 MB. */
const MAX_PX = 8_000_000;
let doc: { key: string; pdf: Promise<Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>> } | null = null;
let serial = 0;
/** The pdf.js draw under way, if any. */
let drawing: { cancel(): void } | null = null;

/**
 * The camera moved again: a sharp draw under way stops at once. Before, it ran
 * to its end beside the gesture, 15 ms of pdf.js in each frame and then the
 * tone over every pixel in one go, and its picture was thrown away anyway
 * (Davion's ground floor: 100 to 140 ms of work 180 ms after each pause in a pan).
 */
export function holdUnderlayDetail(): void {
  if (!drawing) return;
  serial += 1;
  drawing.cancel();
  drawing = null;
}

function pdfFor(key: string, underlay: Underlay) {
  if (doc?.key !== key) {
    void doc?.pdf.then((pdf) => pdf.destroy()).catch(() => undefined);
    doc = { key, pdf: underlayPdfData(underlay).then((data) => pdfjs.getDocument({ data, disableAutoFetch: true, disableStream: true }).promise) };
  }
  return doc.pdf;
}

function place(canvas: HTMLCanvasElement, base: HTMLElement, d: Detail): void {
  canvas.className = "underlay-graphic underlay-detail";
  canvas.dataset.baked = d.tone;
  canvas.style.left = `${(Number.parseFloat(base.style.left) || 0) + d.x}px`;
  canvas.style.top = `${(Number.parseFloat(base.style.top) || 0) + d.y}px`;
  canvas.style.width = `${d.w}px`;
  canvas.style.height = `${d.h}px`;
  canvas.style.opacity = base.style.opacity;
}

/** Take every detail off the plan (a hidden or replaced Underlay, or zoomed back out). */
export function clearUnderlayDetail(host: ParentNode = document): void {
  serial += 1;
  host.querySelectorAll(".underlay-detail").forEach((node) => node.remove());
}

/** After a zoom or pan rests: draw the plan on screen sharply, or take the detail away. */
export function refreshUnderlayDetail(desk: HTMLElement, underlay: Underlay | null | undefined): void {
  const base = desk.querySelector<HTMLCanvasElement>('canvas[data-underlay="pdf"]');
  const host = base?.parentElement;
  // Not drawn yet (still the 300 x 150 blank canvas): the next rest does it.
  if (base && !base.dataset.baked) return;
  if (!underlay || underlay.source.kind !== "pdf" || !base || !host || !base.isConnected || base.width === 0) {
    clearUnderlayDetail(desk);
    return;
  }
  const cssW = Number.parseFloat(base.style.width) || base.width;
  const cssH = Number.parseFloat(base.style.height) || base.height;
  const box = base.getBoundingClientRect();
  // The Viewport clips the plan: only its part of the desk shows.
  const deskBox = desk.getBoundingClientRect();
  const clip = base.closest("[data-viewport]")?.getBoundingClientRect() ?? deskBox;
  const view = { left: Math.max(deskBox.left, clip.left), top: Math.max(deskBox.top, clip.top), right: Math.min(deskBox.right, clip.right), bottom: Math.min(deskBox.bottom, clip.bottom) };
  // Device px on screen per bitmap px now (a turned view paints a wider box).
  const need = ((paintedScale(base) || box.width / cssW) * cssW / base.width) * (window.devicePixelRatio || 1);
  // Zoomed out past three quarters, the browser shrinks the 96 px bitmap and a faded plan's thin lines
  // fade to nothing (CPC B04, B05): the plan on screen is drawn again at the pixels it shows, as a PDF
  // viewer draws it, so every line keeps at least one pixel (floor walk, Nov 3).
  const band = need < 0.75 ? Math.max(1 / 16, Math.round(need * 16) / 16) : need <= 1.25 ? 1 : Math.min(8, 2 ** Math.ceil(Math.log2(need)));
  // What shows, in the bitmap's CSS px, with a margin so a short pan stays sharp.
  const { left, top, right, bottom } = shownPart(box, view, cssW, cssH, liveViewportTurn());
  // The added view's own picture, put in when it went live (enlarged-plan-paint.ts): while it
  // covers what shows at the pixels the zoom needs, it stays. Drawing again moved the plan a
  // pixel a second after the double-click.
  const seed = host.querySelector<HTMLCanvasElement>(".underlay-detail[data-seed]");
  if (seed) {
    const sx = (Number.parseFloat(seed.style.left) || 0) - (Number.parseFloat(base.style.left) || 0);
    const sy = (Number.parseFloat(seed.style.top) || 0) - (Number.parseFloat(base.style.top) || 0);
    const sw = Number.parseFloat(seed.style.width) || 1;
    const sh = Number.parseFloat(seed.style.height) || 1;
    const sharp = seed.width / sw >= (need * base.width) / cssW / 1.25;
    if (sharp && sx <= left + 0.5 && sy <= top + 0.5 && sx + sw >= right - 0.5 && sy + sh >= bottom - 0.5) return;
  }
  if (band === 1) {
    clearUnderlayDetail(host);
    return;
  }
  if (right <= left || bottom <= top) return;
  const padX = (right - left) * 0.25;
  const padY = (bottom - top) * 0.25;
  const scale = (base.width / cssW) * band;
  let x = Math.max(0, Math.floor(left - padX));
  let y = Math.max(0, Math.floor(top - padY));
  let w = Math.min(cssW, Math.ceil(right + padX)) - x;
  let h = Math.min(cssH, Math.ceil(bottom + padY)) - y;
  // Too many pixels: keep the middle of what shows.
  const over = Math.sqrt((w * h * scale * scale) / MAX_PX);
  if (over > 1) {
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    w = Math.floor(w / over);
    h = Math.floor(h / over);
    x = Math.max(0, Math.floor(cx - w / 2));
    y = Math.max(0, Math.floor(cy - h / 2));
  }
  const key = base.dataset.underlayKey ?? "";
  const tone = underlayDisplayOf(underlay).tone;
  const levels = underlayLevelsOf(underlayDisplayOf(underlay));
  const weight = underlayWeightOf(underlay);
  // A kept detail holds its own raster, so a new tone or new levels repaint it in place.
  const covers = (d: Detail): boolean => d.key === key && d.band === band && d.x <= left && d.y <= top && d.x + d.w >= right && d.y + d.h >= bottom;
  const shown = [...host.querySelectorAll<HTMLCanvasElement>(".underlay-detail")];
  const hit = kept.find(covers);
  if (hit) {
    paintTone(hit.canvas, tone, levels, weight);
    hit.tone = tone;
    hit.levels = levels;
    hit.weight = weight;
    shown.filter((node) => node !== hit.canvas).forEach((node) => node.remove());
    place(hit.canvas, base, hit);
    if (hit.canvas.parentElement !== host) host.append(hit.canvas);
    return;
  }
  const mine = ++serial;
  void drawDetail(underlay, key, { key, band, x, y, w, h, tone, levels, weight, canvas: document.createElement("canvas") }, scale, cssW, () => mine === serial).then((detail) => {
    if (!detail || mine !== serial || !base.isConnected) return;
    kept.unshift(detail);
    kept.splice(KEEP);
    host.querySelectorAll(".underlay-detail").forEach((node) => node.remove());
    place(detail.canvas, base, detail);
    host.append(detail.canvas);
  });
}

async function drawDetail(underlay: Underlay, key: string, d: Detail, scale: number, cssW: number, wanted: () => boolean): Promise<Detail | null> {
  try {
    const pdf = await pdfFor(key, underlay);
    const page = await pdf.getPage(underlay.source.page);
    const unit = page.getViewport({ scale: 1 });
    // The page's width spans the bitmap's CSS width, so detail px per PDF unit is:
    const perUnit = (scale * cssW) / unit.width;
    const viewport = page.getViewport({ scale: perUnit, offsetX: -d.x * scale, offsetY: -d.y * scale });
    // Drawn untoned on its own canvas and kept, so the tone and the levels repaint without pdf.js (underlay-tone.ts).
    const raw = document.createElement("canvas");
    raw.width = Math.max(1, Math.round(d.w * scale));
    raw.height = Math.max(1, Math.round(d.h * scale));
    // Its pixels are read back for the tone, so it is drawn in memory: read from the graphics
    // card, the whole draw waited inside one `getImageData` and no frame could come between.
    const context = raw.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!context || !wanted()) return null;
    if (uniformLines.get()) wrapUniformStroke(context);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, raw.width, raw.height);
    const layers = await planLayersRender(pdf, underlay);
    if (!wanted()) return null;
    const task = page.render({ canvasContext: context, canvas: raw, viewport, ...pdfRenderOptions(), ...layers });
    drawing = task;
    try {
      await task.promise;
    } finally {
      if (drawing === task) drawing = null;
    }
    if (!wanted()) return null;
    keepRawRaster(d.canvas, raw, (scale * cssW) / Math.max(0.01, underlay.placement.widthIn));
    if (!(await paintToneInSlices(d.canvas, d.tone, d.levels, d.weight, wanted))) return null;
    return d;
  } catch {
    return null;
  }
}

/**
 * The part of the bitmap the desk shows, in its CSS px. In a turned view the
 * bitmap's client box is the box around the turned page, so each desk corner
 * is taken back through the turn about the page's middle.
 */
function shownPart(box: DOMRect, view: { left: number; top: number; right: number; bottom: number }, cssW: number, cssH: number, turnDeg: number): { left: number; top: number; right: number; bottom: number } {
  if (!turnDeg) {
    const per = box.width / cssW;
    return {
      left: Math.max(0, (Math.max(view.left, box.left) - box.left) / per),
      top: Math.max(0, (Math.max(view.top, box.top) - box.top) / per),
      right: Math.min(cssW, (Math.min(view.right, box.right) - box.left) / per),
      bottom: Math.min(cssH, (Math.min(view.bottom, box.bottom) - box.top) / per),
    };
  }
  const a = (turnDeg * Math.PI) / 180;
  const per = box.width / (cssW * Math.abs(Math.cos(a)) + cssH * Math.abs(Math.sin(a)));
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const corners = [
    [view.left, view.top],
    [view.right, view.top],
    [view.right, view.bottom],
    [view.left, view.bottom],
  ].map(([x, y]) => {
    const back = screenDeltaToPlan(x! - cx, y! - cy, turnDeg);
    return { u: cssW / 2 + back.dx / per, v: cssH / 2 + back.dy / per };
  });
  return {
    left: Math.max(0, Math.min(...corners.map((c) => c.u))),
    top: Math.max(0, Math.min(...corners.map((c) => c.v))),
    right: Math.min(cssW, Math.max(...corners.map((c) => c.u))),
    bottom: Math.min(cssH, Math.max(...corners.map((c) => c.v))),
  };
}
