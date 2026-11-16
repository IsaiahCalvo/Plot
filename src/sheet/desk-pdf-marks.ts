import type { Sheet, Underlay } from "../document/model.ts";
import { isLayerHidden, LAYER_CUSTOMER_MARKS } from "../document/layers.ts";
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
const drawn = new Map<string, string | null | Promise<void>>();

/** The plan file and page as a short word safe in an attribute: a hash of its page, size, tail and name. */
function keyOf(underlay: Underlay): string {
  const b64 = underlay.source.bytesBase64;
  const text = `${underlay.source.page}|${b64.length}|${b64.slice(-64)}|${underlay.source.fileName}`;
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return `m${hash.toString(36)}${b64.length.toString(36)}`;
}

async function drawMarks(key: string, underlay: Underlay): Promise<void> {
  let url: string | null = null;
  try {
    const [{ pdfMarksOnly }, { pdfjs }] = await Promise.all([import("../document/pdf-marks.ts"), import("./pdfjs.ts")]);
    const only = await pdfMarksOnly(decodeUnderlayBytes(underlay.source.bytesBase64), underlay.source.page);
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
  drawn.set(key, url);
  // The paint that asked for it left an empty picture in place: fill it now, with no repaint.
  if (url) {
    document.querySelectorAll<HTMLImageElement>(`img[data-pdf-marks="${key}"]`).forEach((image) => {
      image.src = url!;
      image.hidden = false;
    });
  }
}

/** The marks' slot on the desk: empty when the plan or the Customer marks Layer is off, or the page has none. */
export function pdfMarksLayerHtml(sheet: Sheet, layerStates: Sheet["layerStates"] = sheet.layerStates): string {
  const underlay = sheet.viewport.underlay;
  if (typeof document === "undefined" || !underlay || underlay.source.kind !== "pdf") return "";
  if (isLayerHidden(layerStates, underlay.layerId) || isLayerHidden(layerStates, LAYER_CUSTOMER_MARKS)) return "";
  const key = keyOf(underlay);
  const got = drawn.get(key);
  if (got === undefined) drawn.set(key, drawMarks(key, underlay));
  if (got === null) return "";
  const place = underlay.placement;
  const box = [place.xIn, place.yIn, place.widthIn, place.heightIn].map((v) => `${Math.round(v * PX_PER_IN * 100) / 100}px`);
  const clip = underlayHostClip(underlay);
  const src = typeof got === "string" ? ` src="${got}"` : " hidden";
  return `<div class="pdf-marks-host" data-pdf-marks-host${clip === "none" ? "" : ` style="clip-path:${clip}"`}><img class="pdf-marks" data-pdf-marks="${key}" alt="" draggable="false"${src} style="left:${box[0]};top:${box[1]};width:${box[2]};height:${box[3]}"></div>`;
}
