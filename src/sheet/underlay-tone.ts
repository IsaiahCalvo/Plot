import { UNDERLAY_FADED_MATRIX, UNDERLAY_PHOTO_MATRIX, stretchLuma, underlayLevelsMatrix, underlayLevelsOf, underlayToneMatrix, underlayWeightOffsets, type UnderlayDisplay, type UnderlayTone } from "../document/underlay-display.ts";

/**
 * The Faded tone, baked into a PDF Underlay's pixels once, instead of a CSS
 * `filter: url(#underlay-tone)` that the browser ran over the whole bitmap on
 * every zoom frame. On the Demo's plan that filter was most of each frame: 115
 * of 134 Ctrl+wheel frames ran late (critique 5, regression 16). A picture
 * Underlay is toned once in a worker (picture-tone.ts).
 */

const MATRIX = UNDERLAY_FADED_MATRIX.split(/\s+/).map(Number);
const PHOTO = UNDERLAY_PHOTO_MATRIX.split(/\s+/).map(Number);

/**
 * The Faded matrix over RGBA bytes, in place: the same sums as the SVG
 * feColorMatrix. With `levels`, each pixel's lightness is stretched first so
 * the plan's own line tone lands on black (underlay-display.ts).
 */
export function toneFadedPixels(data: Uint8ClampedArray, levels = 0, m: readonly number[] = MATRIX): void {
  const or = m[4]! * 255;
  const og = m[9]! * 255;
  const ob = m[14]! * 255;
  if (levels > 0) {
    // One lightness in, one color out: a 256-entry table per channel.
    const sr = m[0]! + m[1]! + m[2]!;
    const sg = m[5]! + m[6]! + m[7]!;
    const sb = m[10]! + m[11]! + m[12]!;
    const tr = new Uint8ClampedArray(256);
    const tg = new Uint8ClampedArray(256);
    const tb = new Uint8ClampedArray(256);
    for (let luma = 0; luma < 256; luma += 1) {
      const gray = stretchLuma(luma / 255, levels) * 255;
      tr[luma] = sr * gray + or;
      tg[luma] = sg * gray + og;
      tb[luma] = sb * gray + ob;
    }
    for (let i = 0; i < data.length; i += 4) {
      const luma = (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]! + 0.5) | 0;
      data[i] = tr[luma]!;
      data[i + 1] = tg[luma]!;
      data[i + 2] = tb[luma]!;
    }
    return;
  }
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    data[i] = m[0]! * r + m[1]! * g + m[2]! * b + or;
    data[i + 1] = m[5]! * r + m[6]! * g + m[7]! * b + og;
    data[i + 2] = m[10]! * r + m[11]! * g + m[12]! * b + ob;
  }
}

type Toned = HTMLCanvasElement & { __plotRaw?: HTMLCanvasElement; __plotPxPerIn?: number };

/**
 * Keep the untoned raster beside the canvas, so a tone change repaints without
 * pdf.js. `pxPerIn` is the raster's pixels to an inch of the printed sheet,
 * which is what turns the plan's added line weight (points) into pixels.
 */
export function keepRawRaster(canvas: HTMLCanvasElement, raw: HTMLCanvasElement, pxPerIn = 0): void {
  (canvas as Toned).__plotRaw = raw;
  (canvas as Toned).__plotPxPerIn = pxPerIn;
}

export function rawRasterOf(canvas: HTMLCanvasElement): HTMLCanvasElement | undefined {
  return (canvas as Toned).__plotRaw;
}

/** The levels a canvas was baked with, as its `data-levels` reads: "" for none. */
export function levelsMark(levels: number): string {
  return levels > 0 ? String(levels) : "";
}

/**
 * The plan's added line weight on a raster: the picture drawn again half the
 * weight to each side, keeping the darkest, as the issued PDF draws the page
 * again with a Darken blend (print-underlay-pdf.ts). `context` already holds
 * the picture once.
 */
export function thickenRaster(context: CanvasRenderingContext2D, source: CanvasImageSource, weightPt: number, pxPerIn: number): void {
  const px = (weightPt / 72) * pxPerIn;
  if (!(px > 0)) return;
  context.save();
  context.globalCompositeOperation = "darken";
  for (const [dx, dy] of underlayWeightOffsets(px)) context.drawImage(source, dx, dy);
  context.restore();
}

/** Paint the raw raster onto `canvas` in `tone`, and mark it baked so the CSS filter stays off. */
export function paintTone(canvas: HTMLCanvasElement, tone: UnderlayTone, levels = 0, weightPt = 0): void {
  const raw = rawRasterOf(canvas);
  const stretch = tone === "faded" ? levels : 0;
  const baked = tone !== "color";
  const weight = weightPt > 0 && ((canvas as Toned).__plotPxPerIn ?? 0) > 0 ? weightPt : 0;
  if (!raw || (canvas.dataset.baked === tone && (canvas.dataset.levels ?? "") === levelsMark(stretch) && (canvas.dataset.weight ?? "") === levelsMark(weight))) {
    return;
  }
  if (canvas.width !== raw.width) canvas.width = raw.width;
  if (canvas.height !== raw.height) canvas.height = raw.height;
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: baked });
  if (!context) {
    return;
  }
  context.drawImage(raw, 0, 0);
  thickenRaster(context, raw, weight, (canvas as Toned).__plotPxPerIn ?? 0);
  if (baked) {
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    // Photo is the same kind of matrix with its own numbers, and no levels.
    toneFadedPixels(image.data, stretch, tone === "photo" ? PHOTO : MATRIX);
    context.putImageData(image, 0, 0);
  }
  canvas.dataset.baked = tone;
  if (stretch > 0) canvas.dataset.levels = levelsMark(stretch);
  else delete canvas.dataset.levels;
  if (weight > 0) canvas.dataset.weight = levelsMark(weight);
  else delete canvas.dataset.weight;
}

/** Pixels toned in one turn of `paintToneInSlices`: about 5 ms of work. */
const SLICE_PX = 1_000_000;

/**
 * `paintTone` for a canvas not on screen yet, a band of rows a turn, so a frame
 * comes between the bands: toning a sharp plan's 8 million pixels in one go
 * held the desk for 30 to 45 ms. False when `wanted` said to stop; the canvas
 * is then left unmarked and must not be shown.
 */
export async function paintToneInSlices(canvas: HTMLCanvasElement, tone: UnderlayTone, levels: number, weightPt: number, wanted: () => boolean): Promise<boolean> {
  const raw = rawRasterOf(canvas);
  if (!raw || tone === "color" || raw.width * raw.height <= SLICE_PX) {
    paintTone(canvas, tone, levels, weightPt);
    return true;
  }
  const stretch = tone === "faded" ? levels : 0;
  const weight = weightPt > 0 && ((canvas as Toned).__plotPxPerIn ?? 0) > 0 ? weightPt : 0;
  canvas.width = raw.width;
  canvas.height = raw.height;
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!context) return false;
  context.drawImage(raw, 0, 0);
  thickenRaster(context, raw, weight, (canvas as Toned).__plotPxPerIn ?? 0);
  const rows = Math.max(1, Math.floor(SLICE_PX / canvas.width));
  for (let y = 0; y < canvas.height; y += rows) {
    await new Promise<void>((done) => setTimeout(done, 0));
    if (!wanted()) return false;
    const image = context.getImageData(0, y, canvas.width, Math.min(rows, canvas.height - y));
    toneFadedPixels(image.data, stretch, tone === "photo" ? PHOTO : MATRIX);
    context.putImageData(image, 0, y);
  }
  canvas.dataset.baked = tone;
  if (stretch > 0) canvas.dataset.levels = levelsMark(stretch);
  else delete canvas.dataset.levels;
  if (weight > 0) canvas.dataset.weight = levelsMark(weight);
  else delete canvas.dataset.weight;
  return true;
}

/**
 * The `#underlay-tone` filter (desk.ts) tones what is not baked: a picture
 * Underlay and the added views' canvases. Its first stage is the levels
 * stretch of the Sheet's plan; this keeps it at the plan's levels.
 */
export function syncToneFilter(display: UnderlayDisplay): void {
  if (typeof document === "undefined") return;
  const stage = document.querySelector("#underlay-tone [data-tone-levels]");
  const values = underlayLevelsMatrix(underlayLevelsOf(display));
  if (stage && stage.getAttribute("values") !== values) stage.setAttribute("values", values);
  // The second stage is the tone itself: Faded's matrix or Photo's. Color takes no filter (desk.css).
  const fade = document.querySelector("#underlay-tone [data-tone-fade]");
  const matrix = underlayToneMatrix(display.tone) ?? UNDERLAY_FADED_MATRIX;
  if (fade && fade.getAttribute("values") !== matrix) fade.setAttribute("values", matrix);
}

/** The filter's two stages, for the desk's first paint. */
export function toneFilterStagesHtml(levels: number, tone: UnderlayTone = "faded"): string {
  return `<feColorMatrix data-tone-levels type="matrix" values="${underlayLevelsMatrix(levels)}" /><feColorMatrix data-tone-fade type="matrix" values="${underlayToneMatrix(tone) ?? UNDERLAY_FADED_MATRIX}" />`;
}

let levelsFrame = 0;
let levelsWanted = 0;

/**
 * The Contrast slider's live look, before it writes: the plan's canvases
 * repaint from their own rasters and the tone filter follows, once a frame, so
 * the desk shows each step as it will print. The commit then finds them done.
 */
export function previewUnderlayLevels(levels: number): void {
  levelsWanted = levels;
  if (levelsFrame || typeof document === "undefined") return;
  levelsFrame = requestAnimationFrame(() => {
    levelsFrame = 0;
    const host = document.querySelector<HTMLElement>("[data-underlay-host]");
    host?.querySelectorAll<HTMLCanvasElement>("canvas.underlay-graphic").forEach((canvas) => {
      if (canvas.dataset.tone === "faded") paintTone(canvas, "faded", levelsWanted);
    });
    // A picture plan's toned copy can't follow a slider: the filter shows each step, and the commit tones it again.
    host?.querySelectorAll("img.underlay-picture-tone").forEach((copy) => copy.remove());
    syncToneFilter({ tone: "faded", opacity: 1, levels: levelsWanted });
  });
}
