/**
 * Where a drawn plan's ink is, for Fit inside a Viewport. An architect's page is often mostly margin: fitted by its
 * edges, the plan stood small and off to one side of the frame (KAL-1007).
 */

import { shownPlacement } from "../document/underlay-clip.ts";
import type { Underlay } from "../document/model.ts";

/** A box as shares of the picture's width and height, 0 to 1. */
export type InkShare = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/** Lighter than this in every channel is paper. A faded hairline, averaged down to the sample, still reads under it. */
const PAPER = 250;
/** The picture is read at this many pixels on its long side. */
const SAMPLE_PX = 640;

const WHOLE: InkShare = { left: 0, top: 0, right: 1, bottom: 1 };

/** The part of an Underlay's page its crop leaves on show. */
export function shownShare(underlay: Underlay): InkShare {
  const page = underlay.placement;
  const shown = shownPlacement(underlay);
  if (!(page.widthIn > 0) || !(page.heightIn > 0)) return WHOLE;
  const left = (shown.xIn - page.xIn) / page.widthIn;
  const top = (shown.yIn - page.yIn) / page.heightIn;
  return { left, top, right: left + shown.widthIn / page.widthIn, bottom: top + shown.heightIn / page.heightIn };
}

/** The box round every pixel inside `part` that is not paper, or null when it is blank. Pure, for tests. */
export function inkShareOf(rgba: ArrayLike<number>, width: number, height: number, part: InkShare = WHOLE): InkShare | null {
  const from = { x: Math.max(0, Math.floor(part.left * width)), y: Math.max(0, Math.floor(part.top * height)) };
  const to = { x: Math.min(width, Math.ceil(part.right * width)), y: Math.min(height, Math.ceil(part.bottom * height)) };
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = from.y; y < to.y; y += 1) {
    for (let x = from.x; x < to.x; x += 1) {
      const at = (y * width + x) * 4;
      if (rgba[at]! >= PAPER && rgba[at + 1]! >= PAPER && rgba[at + 2]! >= PAPER) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { left: x0 / width, top: y0 / height, right: (x1 + 1) / width, bottom: (y1 + 1) / height };
}

/** The ink of a plan on the desk; null when it is not drawn yet, is blank or can't be read. */
export function planInkShare(plan: Element, part: InkShare = WHOLE): InkShare | null {
  const picture = plan instanceof HTMLCanvasElement ? (plan.dataset.painted === "1" ? plan : null) : plan instanceof HTMLImageElement && plan.complete ? plan : null;
  if (!picture) return null;
  const w = picture instanceof HTMLImageElement ? picture.naturalWidth : picture.width;
  const h = picture instanceof HTMLImageElement ? picture.naturalHeight : picture.height;
  if (!w || !h) return null;
  const k = Math.min(1, SAMPLE_PX / Math.max(w, h));
  const width = Math.max(1, Math.round(w * k));
  const height = Math.max(1, Math.round(h * k));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return null;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, width, height);
  pen.imageSmoothingQuality = "high";
  try {
    pen.drawImage(picture, 0, 0, width, height);
    return inkShareOf(pen.getImageData(0, 0, width, height).data, width, height, part);
  } catch {
    return null;
  }
}
