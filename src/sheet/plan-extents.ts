/**
 * What a plan's drawing takes up, and the zoom that shows all of it in the middle of its Viewport: AutoCAD's ZOOM
 * Extents ("the maximum extents of all objects"), for Ctrl 0 inside a Viewport (KAL-1020). An architect's page is
 * often mostly margin: fitted by its edges, the plan stood small and off to one side of the frame (KAL-1007).
 */

import { shownPlacement } from "../document/underlay-clip.ts";
import type { Underlay } from "../document/model.ts";

/** A box as shares of the picture's width and height, 0 to 1. */
export type InkShare = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/** This close to the paper's color in every channel is paper. A faded hairline, averaged down to the sample, is further off. */
const NEAR_PAPER = 5;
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

/** The color most of the picture has: white paper, or the dark of Dark pages. */
function paperOf(rgba: ArrayLike<number>, count: number): readonly [number, number, number] {
  const seen = new Map<number, number>();
  let best = 0xffffff;
  let most = 0;
  const step = Math.max(1, Math.floor(count / 20_000));
  for (let i = 0; i < count; i += step) {
    const color = (rgba[i * 4]! << 16) | (rgba[i * 4 + 1]! << 8) | rgba[i * 4 + 2]!;
    const n = (seen.get(color) ?? 0) + 1;
    seen.set(color, n);
    if (n > most) {
      most = n;
      best = color;
    }
  }
  return [best >> 16, (best >> 8) & 255, best & 255];
}

/** The box round every pixel inside `part` that is not paper, or null when it is blank. Pure, for tests. */
export function inkShareOf(rgba: ArrayLike<number>, width: number, height: number, part: InkShare = WHOLE): InkShare | null {
  const from = { x: Math.max(0, Math.floor(part.left * width)), y: Math.max(0, Math.floor(part.top * height)) };
  const to = { x: Math.min(width, Math.ceil(part.right * width)), y: Math.min(height, Math.ceil(part.bottom * height)) };
  const [r, g, b] = paperOf(rgba, width * height);
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = from.y; y < to.y; y += 1) {
    for (let x = from.x; x < to.x; x += 1) {
      const at = (y * width + x) * 4;
      if (Math.abs(rgba[at]! - r) <= NEAR_PAPER && Math.abs(rgba[at + 1]! - g) <= NEAR_PAPER && Math.abs(rgba[at + 2]! - b) <= NEAR_PAPER) continue;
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

/**
 * One thing on the plan, in the frame's own inches at zoom 1 (turned, not yet moved): the box it grows with, and what
 * stands round that box at a fixed size on paper, as a Device's symbol and tag do.
 */
export type PlanItem = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number; readonly fixed?: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number } };

function boundsAt(items: readonly PlanItem[], zoom: number): { left: number; top: number; right: number; bottom: number } {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const item of items) {
    left = Math.min(left, item.left * zoom - (item.fixed?.left ?? 0));
    top = Math.min(top, item.top * zoom - (item.fixed?.top ?? 0));
    right = Math.max(right, item.right * zoom + (item.fixed?.right ?? 0));
    bottom = Math.max(bottom, item.bottom * zoom + (item.fixed?.bottom ?? 0));
  }
  return { left, top, right, bottom };
}

/** How much of the frame a fit fills: a thin even edge is left all round. */
export const EXTENTS_FILL = 0.96;

/** A zoom this much under the closest fit still reads as a fit, so the scale he set stays; this much over it still shows everything. */
const KEEP_UNDER = 1.1;
const KEEP_OVER = 0.97;

/**
 * The view that shows every item, as large as the frame lets it, with its middle in the frame's middle. `axis` fits that
 * one way only. `keep` is the zoom it prints at: where that is as good as the closest fit it stays, so a plan at
 * 1/8" = 1'-0" is not left at an odd scale for a few pixels. Null when there is nothing to show. Pure.
 */
export function planExtentsView(items: readonly PlanItem[], frame: { readonly w: number; readonly h: number }, limits: { readonly min: number; readonly max: number }, axis?: "width" | "height", keep?: number): { zoom: number; xIn: number; yIn: number } | null {
  if (items.length === 0 || !(frame.w > 0) || !(frame.h > 0)) return null;
  const fits = (zoom: number): boolean => {
    const box = boundsAt(items, zoom);
    return (axis === "height" || box.right - box.left <= frame.w * EXTENTS_FILL) && (axis === "width" || box.bottom - box.top <= frame.h * EXTENTS_FILL);
  };
  let low = Math.log(limits.min);
  let high = Math.log(limits.max);
  if (fits(limits.max)) low = high;
  for (let i = 0; i < 50 && high - low > 1e-9; i += 1) {
    const mid = (low + high) / 2;
    if (fits(Math.exp(mid))) low = mid;
    else high = mid;
  }
  const closest = Math.exp(low);
  const zoom = keep !== undefined && closest / keep >= KEEP_OVER && closest / keep <= KEEP_UNDER ? keep : closest;
  const box = boundsAt(items, zoom);
  return { zoom, xIn: frame.w / 2 - (box.left + box.right) / 2, yIn: frame.h / 2 - (box.top + box.bottom) / 2 };
}
