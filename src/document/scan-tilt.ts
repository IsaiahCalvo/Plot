import type { ScanPicture } from "./scan-clean.ts";

/**
 * Straighten a tilted picture plan. A plan scanned a little crooked, or
 * photographed off square, has walls that run at 1 or 2 degrees: Blocks and
 * Lines drawn level over it never sit along them, and Shift snaps to the page,
 * not the walls. Open PDF Studio straightens a skewed scan from a line drawn
 * along something level; Plot finds the tilt itself from the walls (most of a
 * floor plan's lines run level or plumb) and turns the picture back, or takes a
 * turn typed in degrees. Plot's own code: nothing is copied. Pure: pixels in,
 * pixels out.
 */

/** The most a plan is turned, either way. A scan more crooked than this is scanned again. */
export const MAX_TURN_DEG = 15;
/** How far Find the tilt looks, either way. */
const SEARCH_DEG = 10;
/** The finest turn kept. */
const TURN_STEP = 0.05;
/** The tilt is read off a small copy, this many pixels on its long side. */
const SMALL_SIDE = 900;
/** Too few dark pixels to read a tilt from: a blank or near blank picture. */
const FEWEST_INK = 300;

/** A turn in degrees, kept to 0.05 and within the most either way; 0 for anything not a number. */
export function clampTurn(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const kept = Math.round(Math.max(-MAX_TURN_DEG, Math.min(MAX_TURN_DEG, value)) / TURN_STEP) * TURN_STEP;
  return Math.abs(kept) < TURN_STEP / 2 ? 0 : Number(kept.toFixed(2));
}

/**
 * The picture turned `deg` degrees clockwise about its middle, the same size.
 * Corners that come in from outside are paper, of lightness `paper` (white
 * unless told). Each pixel is read between its four neighbours, so lines stay smooth.
 */
export function turnPicture(picture: ScanPicture, deg: number, paper = 255): ScanPicture {
  const { width, height, rgb } = picture;
  const out = new Uint8Array(width * height * 3).fill(paper);
  const turn = (deg * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  for (let y = 0; y < height; y += 1) {
    const dy = y - cy;
    for (let x = 0; x < width; x += 1) {
      const dx = x - cx;
      // Where this pixel of the turned picture came from: turned back the other way.
      const sx = cx + dx * cos + dy * sin;
      const sy = cy - dx * sin + dy * cos;
      if (sx < 0 || sy < 0 || sx > width - 1 || sy > height - 1) continue;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(x0 + 1, width - 1);
      const y1 = Math.min(y0 + 1, height - 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const a = (y0 * width + x0) * 3;
      const b = (y0 * width + x1) * 3;
      const c = (y1 * width + x0) * 3;
      const d = (y1 * width + x1) * 3;
      const o = (y * width + x) * 3;
      for (let k = 0; k < 3; k += 1) {
        const top = rgb[a + k]! + (rgb[b + k]! - rgb[a + k]!) * fx;
        const bottom = rgb[c + k]! + (rgb[d + k]! - rgb[c + k]!) * fx;
        out[o + k] = Math.round(top + (bottom - top) * fy);
      }
    }
  }
  return { width, height, rgb: out };
}

/** The dark pixels of a small copy of the picture, from its middle. */
function inkPoints(picture: ScanPicture): { xs: Float64Array; ys: Float64Array; span: number } {
  const { width, height, rgb } = picture;
  const step = Math.max(1, Math.ceil(Math.max(width, height) / SMALL_SIDE));
  const w = Math.floor(width / step);
  const h = Math.floor(height / step);
  const luma = new Float64Array(w * h);
  let sum = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let total = 0;
      for (let j = 0; j < step; j += 1) {
        for (let i = 0; i < step; i += 1) {
          const p = ((y * step + j) * width + x * step + i) * 3;
          total += rgb[p]! * 0.299 + rgb[p + 1]! * 0.587 + rgb[p + 2]! * 0.114;
        }
      }
      const v = total / (step * step);
      luma[y * w + x] = v;
      sum += v;
    }
  }
  // Ink is well darker than the paper, whatever the paper's own tone.
  const paper = sum / Math.max(1, w * h);
  const ink = Math.min(150, paper - 50);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (luma[y * w + x]! < ink) {
        xs.push(x - w / 2);
        ys.push(y - h / 2);
      }
    }
  }
  return { xs: Float64Array.from(xs), ys: Float64Array.from(ys), span: Math.ceil(Math.hypot(w, h)) + 2 };
}

/** How well the ink lines up in rows and columns once turned `deg`: high when walls run level and plumb. */
function lineUp(xs: Float64Array, ys: Float64Array, span: number, deg: number, rows: Float64Array, cols: Float64Array): number {
  const turn = (deg * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const half = span / 2;
  rows.fill(0);
  cols.fill(0);
  for (let i = 0; i < xs.length; i += 1) {
    const x = xs[i]!;
    const y = ys[i]!;
    // Each pixel is shared between the two rows it falls between, so a turn too small to move it a whole row
    // still counts, and no turn wins only by how pixels round.
    const r = x * sin + y * cos + half;
    const c = x * cos - y * sin + half;
    const r0 = Math.floor(r);
    const c0 = Math.floor(c);
    rows[r0]! += r0 + 1 - r;
    rows[r0 + 1]! += r - r0;
    cols[c0]! += c0 + 1 - c;
    cols[c0 + 1]! += c - c0;
  }
  let score = 0;
  for (let i = 0; i <= span; i += 1) score += rows[i]! * rows[i]! + cols[i]! * cols[i]!;
  return score;
}

/**
 * Find the tilt: the turn, in degrees clockwise, that brings the plan's walls
 * level and plumb. 0 when the plan is level already or has too little ink to
 * tell. Read off the walls' rows and columns of ink: when a long wall runs
 * level, its pixels all fall in one row, and the rows add up highest.
 */
export function findTilt(picture: ScanPicture): number {
  const { xs, ys, span } = inkPoints(picture);
  if (xs.length < FEWEST_INK) return 0;
  const rows = new Float64Array(span + 2);
  const cols = new Float64Array(span + 2);
  const best = (from: number, to: number, step: number): number => {
    let at = 0;
    let top = -1;
    for (let deg = from; deg <= to + 1e-9; deg += step) {
      const score = lineUp(xs, ys, span, deg, rows, cols);
      if (score > top) {
        top = score;
        at = deg;
      }
    }
    return at;
  };
  const rough = best(-SEARCH_DEG, SEARCH_DEG, 0.5);
  const fine = best(rough - 0.5, rough + 0.5, TURN_STEP);
  // A plan already within a step of level is left as it is.
  return Math.abs(fine) < TURN_STEP * 1.5 ? 0 : clampTurn(fine);
}
