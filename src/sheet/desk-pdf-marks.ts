import { isLoadFailure } from "../shell/load-failure.ts";
import type { Sheet, Underlay } from "../document/model.ts";
import { isLayerHidden, LAYER_CUSTOMER_MARKS } from "../document/layers.ts";
import { deskFade, fadeCss } from "../document/layer-fade.ts";
import { planLayersOff } from "../document/plan-layers.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { PX_PER_IN } from "./camera.ts";
import { underlayHostClip } from "./underlay-host-clip.ts";

/**
 * The customer's marks on the desk (KAL-671): what someone drew on the plan's PDF in a viewer, over the plan, in
 * their own colors, on the Customer marks Layer. pdf.js draws them from a PDF that holds only the marks
 * (pdf-marks.ts), the same pictures the issued set prints, onto a clear canvas once per plan file and page.
 * The picture is kept as a blob URL, so the slot's HTML stays a short string and every paint after the first
 * shows it at once. It follows the plan's place and crop, and hides with the plan.
 */

/** The longest side of the marks picture, in pixels: sharp at fit and a few steps of zoom, light to keep. */
const MARKS_PX = 4096;

/** Per plan file and page: the picture's URL, null when the page has no marks, or the draw still running. */
const MAX_DRAWN = 16;
const drawn = new Map<string, string | null | Promise<void>>();

function isMarksUrlInUse(url: string): boolean {
  if (typeof document === "undefined") return false;
  for (const root of [document, ...paneRoots]) {
    if (root !== document && !(root as ShadowRoot).host.isConnected) {
      paneRoots.delete(root as ShadowRoot);
      continue;
    }
    const imgs = root.querySelectorAll<HTMLImageElement>("img.pdf-marks");
    for (const img of imgs) {
      if (img.src === url) return true;
    }
  }
  return false;
}

function setDrawnEntry(key: string, value: string | null | Promise<void>): void {
  const previous = drawn.get(key);
  if (typeof previous === "string" && previous !== value && previous.startsWith("blob:") && !isMarksUrlInUse(previous)) {
    URL.revokeObjectURL(previous);
  }
  drawn.delete(key);
  drawn.set(key, value);
  for (const [oldKey, oldValue] of drawn) {
    if (drawn.size <= MAX_DRAWN) break;
    if (oldKey === key) continue;
    if (typeof oldValue === "string" && oldValue.startsWith("blob:")) {
      if (isMarksUrlInUse(oldValue)) continue;
      URL.revokeObjectURL(oldValue);
    }
    drawn.delete(oldKey);
  }
}

/** The plan file and page as a short word safe in an attribute: a hash of its page, size, tail and name. */
function keyOf(underlay: Underlay): string {
  const b64 = underlay.source.bytesBase64;
  const text = `${underlay.source.page}|${b64.length}|${b64.slice(-64)}|${underlay.source.fileName}|${planLayersOff(underlay).join("|")}`;
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return `m${hash.toString(36)}${b64.length.toString(36)}`;
}

/** Per plan file and page: the one-page PDF that holds only the marks (pdf-marks.ts), null when there are none. */
const marksPdf = new Map<string, Promise<Uint8Array | null>>();

/**
 * The marks alone as a PDF the plan page's size, made once per plan file and page. The enlarged views draw it
 * over their crop of the plan, as the issued set does (KAL-685). A fresh copy each call: pdf.js takes it.
 */
export async function pdfMarksPdf(underlay: Underlay): Promise<Uint8Array | null> {
  const key = keyOf(underlay);
  let got = marksPdf.get(key);
  if (!got) {
    got = import("../document/pdf-marks.ts").then(({ pdfMarksOnly }) => pdfMarksOnly(decodeUnderlayBytes(underlay.source.bytesBase64), underlay.source.page, planLayersOff(underlay))).catch((error: unknown) => {
      if (error instanceof Error && isLoadFailure(error.message)) marksPdf.delete(key);
      return null;
    });
    marksPdf.set(key, got);
    while (marksPdf.size > 8) marksPdf.delete(marksPdf.keys().next().value!);
  }
  return (await got)?.slice() ?? null;
}

async function drawMarks(key: string, underlay: Underlay): Promise<void> {
  let url: string | null = null;
  try {
    const { pdfjs } = await import("./pdfjs.ts");
    const only = await pdfMarksPdf(underlay);
    if (only) {
      const pdf = await pdfjs.getDocument({ data: only, disableAutoFetch: true, disableStream: true }).promise;
      try {
        const page = await pdf.getPage(1);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: MARKS_PX / Math.max(base.width, base.height) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const context = canvas.getContext("2d");
        if (context) {
          // pdf.js paints the page white first unless told otherwise: the marks lie over the plan, so clear.
          await page.render({ canvasContext: context, canvas, viewport, background: "rgba(0,0,0,0)" }).promise;
          const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
          url = blob ? URL.createObjectURL(blob) : null;
        }
      } finally {
        await pdf.destroy();
      }
    }
  } catch {
    url = null;
  }
  setDrawnEntry(key, url);
  if (url) fillPdfMarks(key, url);
}

/**
 * The paint that asked for the marks left an empty picture in place: fill it now, with no repaint. A split view
 * pane or a whole set page draws its paper in a shadow root, which the page's own search never reaches (KAL-685).
 */
export function fillPdfMarks(key: string, url: string): void {
  for (const root of [document, ...paneRoots]) {
    if (root !== document && !(root as ShadowRoot).host.isConnected) {
      paneRoots.delete(root as ShadowRoot);
      continue;
    }
    root.querySelectorAll<HTMLImageElement>(`img[data-pdf-marks="${key}"]`).forEach((image) => {
      image.src = url;
      image.hidden = false;
    });
  }
}

/** The shadow roots that draw paper (split-pane.ts, set-page.ts), so a marks picture drawn later fills there too. */
const paneRoots = new Set<ShadowRoot>();

export function watchPdfMarks(root: ShadowRoot): void {
  paneRoots.add(root);
}

/** The marks' slot on the desk: empty when the plan or the Customer marks Layer is off, or the page has none. */
export function pdfMarksLayerHtml(sheet: Sheet, layerStates: Sheet["layerStates"] = sheet.layerStates): string {
  const underlay = sheet.viewport.underlay;
  if (typeof document === "undefined" || !underlay || underlay.source.kind !== "pdf") return "";
  if (isLayerHidden(layerStates, underlay.layerId) || isLayerHidden(layerStates, LAYER_CUSTOMER_MARKS)) return "";
  const key = keyOf(underlay);
  const got = drawn.get(key);
  if (got === undefined) {
    setDrawnEntry(key, drawMarks(key, underlay));
  } else {
    // Refresh LRU position on cache hit.
    drawn.delete(key);
    drawn.set(key, got);
  }
  if (got === null) return "";
  const place = underlay.placement;
  const box = [place.xIn, place.yIn, place.widthIn, place.heightIn].map((v) => `${Math.round(v * PX_PER_IN * 100) / 100}px`);
  const clip = underlayHostClip(underlay);
  const src = typeof got === "string" ? ` src="${got}"` : " hidden";
  return `<div class="pdf-marks-host" data-pdf-marks-host${clip === "none" ? "" : ` style="clip-path:${clip}"`}><img class="pdf-marks" data-pdf-marks="${key}" alt="" draggable="false"${src} style="left:${box[0]};top:${box[1]};width:${box[2]};height:${box[3]}${fadeCss(deskFade(LAYER_CUSTOMER_MARKS))}"></div>`;
}
