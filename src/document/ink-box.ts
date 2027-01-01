import { normalizeClip, type UnderlayClip } from "./underlay-clip.ts";
import type { UnderlaySource } from "./underlay.ts";

/**
 * Trim margins: the part of a plan's page that has the drawing on it, so the
 * blank paper round a scan, a phone photo's table edge or a small plan on a
 * big sheet drops away in one click. Open PDF Studio trims the white space
 * round a page's content; Plot sets its own Crop plan to the drawing, with a
 * little paper kept round it. Plot's own code: nothing is copied. Pure:
 * pixels in, a box out.
 */

/** A part of the page, each edge a share of its width or height from the top left. */
export type InkShare = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** A row or column with fewer dark pixels than this share of its length is paper: scanner grain, a speck. */
const FEW = 0.002;
/** A row or column darker than this share is a dark band: the scanner's lid, a table under a photo. */
const BAND = 0.6;
/** Paper kept round the drawing, as a share of the page's longer side. */
const KEEP = 0.012;

/**
 * Where the drawing is on the page, as shares of its width and height. Ink is
 * a pixel well darker than the paper; a row or column counts once it holds a
 * few ink pixels and is not one dark band. Null when the page is blank.
 * `channels` is 4 for a canvas's RGBA, 3 for RGB.
 */
export function inkShareOfPixels(pixels: ArrayLike<number>, width: number, height: number, channels: 3 | 4 = 4): InkShare | null {
  if (!(width > 0 && height > 0)) return null;
  const luma = (p: number): number => pixels[p]! * 0.299 + pixels[p + 1]! * 0.587 + pixels[p + 2]! * 0.114;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < width * height; i += 1) histogram[Math.round(luma(i * channels))]! += 1;
  // The paper is the commonest light tone.
  let paper = 255;
  for (let l = 128; l < 256; l += 1) if (histogram[l]! > histogram[paper]!) paper = l;
  const ink = paper - 48;
  const rows = new Uint32Array(height);
  const cols = new Uint32Array(width);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (luma((y * width + x) * channels) < ink) {
        rows[y]! += 1;
        cols[x]! += 1;
      }
    }
  }
  const counts = (list: Uint32Array, length: number): number[] => {
    const kept: number[] = [];
    for (let i = 0; i < list.length; i += 1) if (list[i]! >= Math.max(2, length * FEW) && list[i]! <= length * BAND) kept.push(i);
    return kept;
  };
  const inRows = counts(rows, width);
  const inCols = counts(cols, height);
  if (!inRows.length || !inCols.length) return null;
  return { x0: inCols[0]! / width, y0: inRows[0]! / height, x1: (inCols.at(-1)! + 1) / width, y1: (inRows.at(-1)! + 1) / height };
}

/**
 * The Crop plan that trims a page to its drawing, in the page's own units, with
 * a little paper round it. Null when the drawing fills the page: no crop to set.
 */
export function trimClip(share: InkShare, source: Pick<UnderlaySource, "width" | "height">): UnderlayClip | null {
  const keep = KEEP * Math.max(source.width, source.height);
  try {
    return normalizeClip(
      {
        x0: share.x0 * source.width - keep,
        y0: share.y0 * source.height - keep,
        x1: share.x1 * source.width + keep,
        y1: share.y1 * source.height + keep,
      },
      source,
    );
  } catch {
    return null;
  }
}

/** Does a trim change anything worth a step: at least 2% of the page off one side. */
export function trimWorthIt(clip: UnderlayClip | null, source: Pick<UnderlaySource, "width" | "height">): boolean {
  if (!clip) return false;
  const off = Math.max(clip.x0 / source.width, clip.y0 / source.height, 1 - clip.x1 / source.width, 1 - clip.y1 / source.height);
  return off >= 0.02;
}
