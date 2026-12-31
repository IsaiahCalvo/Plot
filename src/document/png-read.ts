import { unzlibSync } from "fflate";
import { pngTurn, uprightPoint } from "./image-size.ts";

export type PngPixels = { width: number; height: number; rgb: Uint8Array; alpha?: Uint8Array };

/** How an interlaced PNG spreads its pixels over seven passes: first column and row, then the steps across and down. */
const PASSES = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] as const;
const WHOLE = [[0, 0, 1, 1]] as const;
/** The bits a sample may take, by color type: gray, RGB, palette, gray with alpha, RGB with alpha. */
const DEPTHS: Readonly<Record<number, readonly number[]>> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const CHANNELS: Readonly<Record<number, number>> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function readChunks(bytes: Uint8Array): { type: string; data: Uint8Array }[] {
  const chunks: { type: string; data: Uint8Array }[] = [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    chunks.push({ type, data: bytes.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
    if (type === "IEND") break;
  }
  return chunks;
}

/** One pass's rows with their filters undone, or null when a filter is not one PNG has. */
function unfilter(from: Uint8Array, start: number, stride: number, rows: number, bpp: number): Uint8Array | null {
  const out = new Uint8Array(stride * rows);
  for (let y = 0, src = start; y < rows; y += 1, src += stride + 1) {
    const filter = from[src]!;
    if (filter > 4) return null;
    const row = y * stride;
    const prev = row - stride;
    for (let i = 0; i < stride; i += 1) {
      const value = from[src + 1 + i]!;
      const a = i >= bpp ? out[row + i - bpp]! : 0;
      const b = y > 0 ? out[prev + i]! : 0;
      if (filter === 0) out[row + i] = value;
      else if (filter === 1) out[row + i] = value + a;
      else if (filter === 2) out[row + i] = value + b;
      else if (filter === 3) out[row + i] = value + ((a + b) >> 1);
      else out[row + i] = value + paeth(a, b, y > 0 && i >= bpp ? out[prev + i - bpp]! : 0);
    }
  }
  return out;
}

/** The picture stood upright, as the screen shows a photo that says it lies on its side. */
function upright({ width, height, rgb, alpha }: PngPixels, turn: number): PngPixels {
  const [w, h] = turn >= 5 ? [height, width] : [width, height];
  const to = { width: w, height: h, rgb: new Uint8Array(rgb.length), ...(alpha ? { alpha: new Uint8Array(alpha.length) } : {}) };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const spot = uprightPoint(turn, (x + 0.5) / width, 1 - (y + 0.5) / height);
      const at = Math.floor((1 - spot.y) * h) * w + Math.floor(spot.x * w);
      const from = y * width + x;
      for (let c = 0; c < 3; c += 1) to.rgb[at * 3 + c] = rgb[from * 3 + c]!;
      if (alpha) to.alpha![at] = alpha[from]!;
    }
  }
  return to;
}

/**
 * A PNG's pixels, every kind the format has: a black and white scan, a 16-bit one or an interlaced one printed
 * as a blue "Underlay" box (KAL-1016), as a grayscale or palette plan once did (Specialty Steel, S13).
 * `alpha` is each pixel's own, when any pixel lets the page show through. A pixel nobody sees is white, not
 * the black most programs store.
 */
export function decodePngRgb(bytes: Uint8Array, bounded = false): PngPixels | null {
  if (![137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) return null;
  const chunks = readChunks(bytes);
  const head = chunks.find((chunk) => chunk.type === "IHDR")?.data;
  if (!head || head.length < 13) return null;
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  const width = view.getUint32(0);
  const height = view.getUint32(4);
  const depth = head[8]!;
  const colorType = head[9]!;
  const interlace = head[12]!;
  if (interlace > 1 || !DEPTHS[colorType]?.includes(depth)) return null;
  const channels = CHANNELS[colorType]!;
  const plte = chunks.find((chunk) => chunk.type === "PLTE")?.data;
  if (colorType === 3 && !plte) return null;

  const bpp = Math.max(1, (channels * depth) >> 3);
  const passes = (interlace ? PASSES : WHOLE)
    .map(([x, y, across, down]) => ({ x, y, across, down, cols: Math.ceil((width - x) / across), rows: Math.ceil((height - y) / down) }))
    .filter(({ cols, rows }) => cols > 0 && rows > 0)
    .map((pass) => ({ ...pass, stride: Math.ceil((pass.cols * channels * depth) / 8) }));
  const expected = passes.reduce((sum, { stride, rows }) => sum + (stride + 1) * rows, 0);
  const packed = chunks.filter((chunk) => chunk.type === "IDAT").map((chunk) => chunk.data);
  const joined = new Uint8Array(packed.reduce((sum, data) => sum + data.length, 0));
  packed.reduce((at, data) => (joined.set(data, at), at + data.length), 0);
  let inflated: Uint8Array;
  try {
    inflated = bounded ? unzlibSync(joined, { out: new Uint8Array(expected + 1) }) : unzlibSync(joined);
  } catch {
    return null;
  }
  if (bounded ? inflated.length !== expected : inflated.length < expected) return null;

  const rgb = new Uint8Array(width * height * 3);
  const alpha = new Uint8Array(width * height).fill(255);
  // A PNG says what is see-through in a channel of its own, or in tRNS: one byte per palette color, or the one gray or RGB color that is.
  const clear = chunks.find((chunk) => chunk.type === "tRNS")?.data;
  const clearAt = (c: number) => (clear && clear.length >= c * 2 + 2 ? (clear[c * 2]! << 8) + clear[c * 2 + 1]! : -1);
  const clears = [clearAt(0), clearAt(1), clearAt(2)];
  const most = 2 ** depth - 1;
  let seeThrough = false;
  let start = 0;
  for (const pass of passes) {
    const recon = unfilter(inflated, start, pass.stride, pass.rows, bpp);
    if (!recon) return null;
    start += (pass.stride + 1) * pass.rows;
    /** A sample as the file holds it; `shown` is the same as 0 to 255. */
    const raw = (row: number, k: number): number => {
      if (depth === 8) return recon[row + k]!;
      if (depth === 16) return (recon[row + k * 2]! << 8) + recon[row + k * 2 + 1]!;
      const bit = k * depth;
      return (recon[row + (bit >> 3)]! >> (8 - depth - (bit & 7))) & most;
    };
    const shown = (value: number): number => (depth === 8 ? value : depth === 16 ? value >> 8 : (value * 255) / most);
    for (let r = 0; r < pass.rows; r += 1) {
      const row = r * pass.stride;
      const line = (pass.y + r * pass.down) * width + pass.x;
      for (let c = 0; c < pass.cols; c += 1) {
        const i = line + c * pass.across;
        const k = c * channels;
        const first = raw(row, k);
        let see = 255;
        if (colorType === 3) {
          for (let part = 0; part < 3; part += 1) rgb[i * 3 + part] = plte![first * 3 + part] ?? 0;
          see = clear?.[first] ?? 255;
        } else if (channels <= 2) {
          rgb.fill(shown(first), i * 3, i * 3 + 3);
          if (channels === 2) see = shown(raw(row, k + 1));
          else if (first === clears[0]) see = 0;
        } else {
          const second = raw(row, k + 1);
          const third = raw(row, k + 2);
          rgb[i * 3] = shown(first);
          rgb[i * 3 + 1] = shown(second);
          rgb[i * 3 + 2] = shown(third);
          if (channels === 4) see = shown(raw(row, k + 3));
          else if (first === clears[0] && second === clears[1] && third === clears[2]) see = 0;
        }
        if (see === 255) continue;
        alpha[i] = see;
        seeThrough = true;
        if (see === 0) rgb.fill(255, i * 3, i * 3 + 3);
      }
    }
  }
  const pixels = { width, height, rgb, ...(seeThrough ? { alpha } : {}) };
  const turn = pngTurn(bytes);
  return turn === 1 ? pixels : upright(pixels, turn);
}
