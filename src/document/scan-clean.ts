import { zlibSync } from "fflate";

/**
 * Clean scan: a scanned or photographed plan comes in with gray paper, specks over the whole ground and thin gray
 * lines (Alpine B02 read as a field sketch beside Schneider's plain line plans; the rebuild thread whitened and
 * despeckled each one by hand with a script). This does the same three things to the picture's pixels:
 *
 * 1. Ground: the paper's own tone, and everything lighter, becomes white. Darker tones keep their place between
 *    black and the new white, so gray line work stays gray.
 * 2. Specks: a mark smaller than a speck, with clear paper all round it, is wiped. A dot with ink close by (the
 *    dot of an i, a decimal point, one dot of a dotted line) stays.
 * 3. Darken: mid grays move toward black, for thin gray lines that print too pale.
 *
 * Pure: pixels in, pixels out. The job keeps the picture as it was scanned beside the cleaned one
 * (`UnderlaySource.asScanned`), so Clean scan can be set again or taken off with nothing lost.
 */

export type ScanPicture = { readonly width: number; readonly height: number; readonly rgb: ArrayLike<number> };

export type ScanClean = {
  /** The white point, 0 to 1: this lightness and lighter becomes white. Measured from the paper when not given. */
  readonly ground: number;
  /** The largest speck wiped, in inches on the Sheet. 0 wipes none. */
  readonly speckIn: number;
  /** 0 to 1: how far mid grays move toward black. 0 leaves them. */
  readonly darken: number;
  /**
   * Photo mode: a phone photo or a marked-up scan. Each pixel takes its lightest channel, so yellow paper and
   * highlighter (pale in one channel only) go white while black ink stays black, then the picture is divided by a
   * heavy blur of itself, so shade and curl even out. Done before the ground, specks and darken
   * (PIK Rockaway job 48 and Daybright job 50 were flattened this way by hand).
   */
  readonly photo?: boolean;
};

export const DEFAULT_SPECK_IN = 0.015;
export const MAX_SPECK_IN = 0.05;
/** The lowest white point: below this the "paper" is a mid gray and whitening would eat line work. */
const MIN_GROUND = 0.5;
/** How far under the paper's commonest tone the white point sits, for the paper's own grain. */
const GROUND_MARGIN = 26;
/** After the ground is white, a pixel this dark or darker is ink for the speck test (0 black, 255 white). */
const SPECK_INK_LUMA = 150;
/** Any pixel under this is part of a mark: a speck's soft edge goes with the speck. */
const NOT_WHITE_LUMA = 250;
/** A pale mark, with no ink in it, is wiped up to this many specks wide: it is the scanner's grain, not the drafter's dot. */
const PALE_SPECKS_WIDE = 3;

const lumaOf = (rgb: ArrayLike<number>, i: number): number => rgb[i]! * 0.299 + rgb[i + 1]! * 0.587 + rgb[i + 2]! * 0.114;

export function clampGround(value: number): number {
  return Math.round(Math.min(1, Math.max(MIN_GROUND, value)) * 100) / 100;
}

export function clampSpeckIn(value: number): number {
  return Number.isFinite(value) ? Math.round(Math.min(MAX_SPECK_IN, Math.max(0, value)) * 1000) / 1000 : 0;
}

export function clampDarken(value: number): number {
  return Number.isFinite(value) ? Math.round(Math.min(1, Math.max(0, value)) * 100) / 100 : 0;
}

/** The paper's tone: the commonest lightness in the light half of the picture, less a margin for its grain. */
export function measureGround(picture: ScanPicture): number {
  const { width, height, rgb } = picture;
  const histogram = new Uint32Array(256);
  // Every pixel of a small picture, a grid of a large one: the paper is most of any plan.
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 400000)));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) histogram[Math.round(lumaOf(rgb, (y * width + x) * 3))]! += 1;
  }
  let mode = 255;
  for (let l = 128; l < 256; l += 1) if (histogram[l]! > histogram[mode]!) mode = l;
  return clampGround((mode - GROUND_MARGIN) / 255);
}

/** The blur's size in the photo mode, as a share of the picture's longer side: wide enough to see past any room's line work. */
const PHOTO_BLUR_SHARE = 1 / 24;
/** The blur is worked on a copy this many pixels across at most: lighting changes slowly, so detail is not needed. */
const PHOTO_SMALL_SIDE = 480;

/**
 * Photo mode (ScanClean.photo): the lightest channel of each pixel, divided by a heavy blur of that, as gray. A pixel
 * as light as the paper round it comes out white; ink keeps its share of the paper's tone. Pure.
 */
export function flattenPhoto(picture: ScanPicture): ScanPicture {
  const { width, height, rgb } = picture;
  const count = width * height;
  const light = new Uint8Array(count);
  for (let p = 0, i = 0; p < count; p += 1, i += 3) light[p] = Math.max(rgb[i]!, rgb[i + 1]!, rgb[i + 2]!);
  // The paper's tone everywhere: a box blur, three passes (near Gaussian), on a small copy, read back between its pixels.
  const k = Math.max(1, Math.ceil(Math.max(width, height) / PHOTO_SMALL_SIDE));
  const sw = Math.ceil(width / k);
  const sh = Math.ceil(height / k);
  let small: Float32Array = new Float32Array(sw * sh);
  const tally = new Uint32Array(sw * sh);
  for (let y = 0; y < height; y += 1) {
    const row = Math.floor(y / k) * sw;
    for (let x = 0; x < width; x += 1) {
      const at = row + Math.floor(x / k);
      small[at]! += light[y * width + x]!;
      tally[at]! += 1;
    }
  }
  for (let i = 0; i < small.length; i += 1) small[i] = small[i]! / Math.max(1, tally[i]!);
  const r = Math.max(1, Math.round((Math.max(sw, sh) * PHOTO_BLUR_SHARE) / 2));
  const pass = (src: Float32Array, horizontal: boolean): Float32Array => {
    const out = new Float32Array(src.length);
    const [lines, along] = horizontal ? [sh, sw] : [sw, sh];
    for (let line = 0; line < lines; line += 1) {
      const at = (n: number) => (horizontal ? line * sw + n : n * sw + line);
      let sum = 0;
      for (let n = -r; n <= r; n += 1) sum += src[at(Math.min(along - 1, Math.max(0, n)))]!;
      for (let n = 0; n < along; n += 1) {
        out[at(n)] = sum / (2 * r + 1);
        sum += src[at(Math.min(along - 1, n + r + 1))]! - src[at(Math.max(0, n - r))]!;
      }
    }
    return out;
  };
  for (let n = 0; n < 3; n += 1) small = pass(pass(small, true), false);
  const out = new Uint8Array(count * 3);
  for (let y = 0; y < height; y += 1) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / k - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < width; x += 1) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / k - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const tx = fx - x0;
      const paper = (small[y0 * sw + x0]! * (1 - tx) + small[y0 * sw + x1]! * tx) * (1 - ty) + (small[y1 * sw + x0]! * (1 - tx) + small[y1 * sw + x1]! * tx) * ty;
      const v = Math.min(255, Math.round((light[y * width + x]! / Math.max(paper, 1)) * 255));
      const i = (y * width + x) * 3;
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
    }
  }
  return { width, height, rgb: out };
}

export type CleanedScan = {
  readonly width: number;
  readonly height: number;
  /** One byte a pixel when the scan is gray, else three. */
  readonly channels: 1 | 3;
  readonly pixels: Uint8Array;
  /** Marks wiped as specks. */
  readonly specks: number;
};

/**
 * The cleaned picture. `pxPerIn` is the picture's pixels to one inch of the Sheet, which sets a speck's size in
 * pixels: the same scan placed larger has larger specks on the paper.
 */
export function cleanScan(picture: ScanPicture, pxPerIn: number, clean: ScanClean): CleanedScan {
  const { width, height, rgb } = clean.photo ? flattenPhoto(picture) : picture;
  const count = width * height;
  let gray = true;
  for (let i = 0; i < count * 3 && gray; i += 3) gray = rgb[i] === rgb[i + 1] && rgb[i + 1] === rgb[i + 2];
  const channels: 1 | 3 = gray ? 1 : 3;

  // One table does ground and darken: a tone under the white point keeps its share of the way from black.
  const white = Math.max(1, Math.round(clampGround(clean.ground) * 255));
  const gamma = 1 + clampDarken(clean.darken) * 1.5;
  const table = new Uint8Array(256);
  for (let v = 0; v < 256; v += 1) table[v] = v >= white ? 255 : Math.round(255 * (v / white) ** gamma);

  const pixels = new Uint8Array(count * channels);
  if (gray) for (let p = 0; p < count; p += 1) pixels[p] = table[rgb[p * 3]!]!;
  else for (let i = 0; i < count * 3; i += 1) pixels[i] = table[rgb[i]!]!;

  const speckPx = Math.round(clampSpeckIn(clean.speckIn) * Math.max(pxPerIn, 0));
  const specks = speckPx >= 1 ? wipeSpecks(pixels, width, height, channels, speckPx) : 0;
  return { width, height, channels, pixels, specks };
}

/**
 * Wipe the specks. Returns how many. A mark is every joined pixel that is not white, so a speck's soft edge goes
 * with it. Two kinds go:
 * - a pale mark (nothing in it as dark as ink) up to three specks wide: scanner grain, wherever it lies;
 * - a dark mark up to one speck wide with no ink in the ring round it. A dot with ink close by (the dot of an i,
 *   a decimal point, one dot of a dotted line) stays.
 */
function wipeSpecks(pixels: Uint8Array, width: number, height: number, channels: 1 | 3, speckPx: number): number {
  const count = width * height;
  const luma = channels === 1 ? pixels : new Uint8Array(count);
  if (channels === 3) for (let p = 0; p < count; p += 1) luma[p] = Math.round(lumaOf(pixels, p * 3));
  const seen = new Uint8Array(count);
  const palePx = speckPx * PALE_SPECKS_WIDE;
  // Once a mark has more pixels than the largest speck's box holds it is no speck; the flood goes on only to mark it seen.
  const most = palePx * palePx;
  let stack = new Int32Array(1024);
  // Clear paper this far round a dark mark makes it a speck: twice its own size, so the dots of a dotted line keep each other.
  const ring = speckPx * 2 + 2;
  const wipes: number[] = [];

  for (let start = 0; start < count; start += 1) {
    if (seen[start] || luma[start]! >= NOT_WHITE_LUMA) continue;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    let size = 0;
    let dark = 0;
    let x0 = width;
    let y0 = height;
    let x1 = 0;
    let y1 = 0;
    while (top > 0) {
      const at = stack[--top]!;
      const x = at % width;
      const y = (at - x) / width;
      size += 1;
      if (luma[at]! < SPECK_INK_LUMA) dark += 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const next = ny * width + nx;
          if (seen[next] || luma[next]! >= NOT_WHITE_LUMA) continue;
          seen[next] = 1;
          if (top === stack.length) {
            const grown = new Int32Array(stack.length * 2);
            grown.set(stack);
            stack = grown;
          }
          stack[top++] = next;
        }
      }
    }
    const side = Math.max(x1 - x0, y1 - y0) + 1;
    if (size > most || side > palePx) continue;
    if (dark > 0) {
      // A dark mark: larger than a speck with its soft edge, or with ink near, it is part of the drawing.
      if (side > speckPx + 2) continue;
      let near = 0;
      const rx0 = Math.max(0, x0 - ring);
      const rx1 = Math.min(width - 1, x1 + ring);
      const ry0 = Math.max(0, y0 - ring);
      const ry1 = Math.min(height - 1, y1 + ring);
      for (let y = ry0; y <= ry1 && near <= dark; y += 1) {
        for (let x = rx0; x <= rx1; x += 1) if (luma[y * width + x]! < SPECK_INK_LUMA) near += 1;
      }
      // Its own dark pixels all lie in its box, so any more are another mark's.
      if (near > dark) continue;
    }
    wipes.push(x0, y0, x1, y1);
  }
  // Wiped after the whole pass, so a wiped speck still counted as its neighbour's ink: two dots side by side both stay.
  for (let k = 0; k < wipes.length; k += 4) {
    for (let y = wipes[k + 1]!; y <= wipes[k + 3]!; y += 1) {
      for (let x = wipes[k]!; x <= wipes[k + 2]!; x += 1) {
        const p = y * width + x;
        pixels.fill(255, p * channels, (p + 1) * channels);
      }
    }
  }
  return wipes.length / 4;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array, seed = 0xffffffff): number {
  let c = seed;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return c;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, (crc32(data, crc32(out.subarray(4, 8))) ^ 0xffffffff) >>> 0);
  return out;
}

/** The cleaned picture as a PNG, 8 bits a channel, gray or RGB. Each row is stored as its difference from the row above, which packs a line drawing small. */
export function encodeScanPng(scan: Pick<CleanedScan, "width" | "height" | "channels" | "pixels">): Uint8Array {
  const { width, height, channels, pixels } = scan;
  const stride = width * channels;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const to = y * (stride + 1);
    const from = y * stride;
    if (y === 0) {
      raw[to] = 0;
      raw.set(pixels.subarray(from, from + stride), to + 1);
      continue;
    }
    raw[to] = 2;
    for (let i = 0; i < stride; i += 1) raw[to + 1 + i] = (pixels[from + i]! - pixels[from - stride + i]!) & 0xff;
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8;
  header[9] = channels === 1 ? 0 : 2;
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", zlibSync(raw, { level: 6 })), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
