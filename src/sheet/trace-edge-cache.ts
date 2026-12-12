import type { Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { buildEdgeField, snapAlongAxis, type EdgeField } from "../document/trace-edges.ts";
import type { Point } from "../document/geom.ts";

/**
 * The photo's edge field for Trace's edge snap (trace-edges.ts), built once
 * per picture in the background when Trace starts. Until it is ready, or for
 * a PDF Underlay, edge snap just does nothing.
 */

/** Longest side of the field in pixels: fine enough for a corner, quick to build. */
const FIELD_MAX_PX = 1600;

let cached: { key: string; field: EdgeField | null } | null = null;

function keyOf(sheet: Sheet): string | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "image") {
    return null;
  }
  const bytes = underlay.source.bytesBase64;
  return `${bytes.length}:${bytes.slice(0, 64)}:${bytes.slice(-64)}`;
}

/** Starts building the field for this Sheet's photo; safe to call again. */
export function warmEdgeField(sheet: Sheet): void {
  const key = keyOf(sheet);
  const underlay = sheet.viewport.underlay;
  if (!key || !underlay || cached?.key === key || typeof createImageBitmap !== "function") {
    return;
  }
  cached = { key, field: null };
  const blob = new Blob([decodeUnderlayBytes(underlay.source.bytesBase64).slice()], { type: underlay.source.mimeType });
  void createImageBitmap(blob)
    .then((bitmap) => {
      const k = Math.min(1, FIELD_MAX_PX / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(3, Math.round(bitmap.width * k));
      const height = Math.max(3, Math.round(bitmap.height * k));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const field = buildEdgeField(context.getImageData(0, 0, width, height).data, width, height);
      if (cached?.key === key) {
        cached = { key, field };
      }
    })
    .catch(() => {
      // A picture the browser cannot read just gets no edge snap.
    });
}

/** The point slid along `angleRad` onto the photo's edge, or null. */
export function edgeSnap(sheet: Sheet, point: Point, angleRad: number, apertureIn: number): Point | null {
  const key = keyOf(sheet);
  const underlay = sheet.viewport.underlay;
  if (!key || !underlay || cached?.key !== key || !cached.field) {
    return null;
  }
  return snapAlongAxis({ field: cached.field, place: underlay.placement, point, angleRad, apertureIn });
}
