import { UNDERLAY_FADED_MATRIX, type UnderlayTone } from "../document/underlay-display.ts";

/**
 * The Faded tone, baked into a PDF Underlay's pixels once, instead of a CSS
 * `filter: url(#underlay-tone)` that the browser ran over the whole bitmap on
 * every zoom frame. On the Demo's plan that filter was most of each frame: 115
 * of 134 Ctrl+wheel frames ran late (critique 5, regression 16). An image
 * Underlay keeps the CSS filter; only the canvases Plot draws itself bake.
 */

const MATRIX = UNDERLAY_FADED_MATRIX.split(/\s+/).map(Number);

/** The Faded matrix over RGBA bytes, in place: the same sums as the SVG feColorMatrix. */
export function toneFadedPixels(data: Uint8ClampedArray): void {
  const m = MATRIX;
  const or = m[4]! * 255;
  const og = m[9]! * 255;
  const ob = m[14]! * 255;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    data[i] = m[0]! * r + m[1]! * g + m[2]! * b + or;
    data[i + 1] = m[5]! * r + m[6]! * g + m[7]! * b + og;
    data[i + 2] = m[10]! * r + m[11]! * g + m[12]! * b + ob;
  }
}

type Toned = HTMLCanvasElement & { __plotRaw?: HTMLCanvasElement };

/** Keep the untoned raster beside the canvas, so a tone change repaints without pdf.js. */
export function keepRawRaster(canvas: HTMLCanvasElement, raw: HTMLCanvasElement): void {
  (canvas as Toned).__plotRaw = raw;
}

export function rawRasterOf(canvas: HTMLCanvasElement): HTMLCanvasElement | undefined {
  return (canvas as Toned).__plotRaw;
}

/** Paint the raw raster onto `canvas` in `tone`, and mark it baked so the CSS filter stays off. */
export function paintTone(canvas: HTMLCanvasElement, tone: UnderlayTone): void {
  const raw = rawRasterOf(canvas);
  if (!raw || canvas.dataset.baked === tone) {
    return;
  }
  if (canvas.width !== raw.width) canvas.width = raw.width;
  if (canvas.height !== raw.height) canvas.height = raw.height;
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: tone === "faded" });
  if (!context) {
    return;
  }
  context.drawImage(raw, 0, 0);
  if (tone === "faded") {
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    toneFadedPixels(image.data);
    context.putImageData(image, 0, 0);
  }
  canvas.dataset.baked = tone;
}
