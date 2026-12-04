import { unzlibSync } from "fflate";
import { encodeScanPng } from "./scan-clean.ts";

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "svg", "gif", "bmp", "tif", "tiff", "heic", "heif", "avif"] as const;
export type ImageFormat = "png" | "jpeg" | "webp" | "svg" | "gif" | "bmp" | "tiff" | "heic" | "avif";
export const PLAN_IMAGE_MAX_BYTES = 40 * 1024 * 1024;

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));

export function detectImageFormat(bytes: Uint8Array): ImageFormat | null {
  const starts = (...magic: number[]) => magic.every((byte, index) => bytes[index] === byte);
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return "png";
  if (starts(255, 216, 255)) return "jpeg";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "webp";
  if (["GIF87a", "GIF89a"].includes(ascii(bytes, 0, 6))) return "gif";
  if (starts(66, 77)) return "bmp";
  if (starts(73, 73, 42, 0) || starts(77, 77, 0, 42) || starts(73, 73, 43, 0) || starts(77, 77, 0, 43)) return "tiff";
  if (bytes.length >= 16 && ascii(bytes, 4, 8) === "ftyp") {
    const size = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    const brands = [ascii(bytes, 8, 12)];
    for (let at = 16; at + 4 <= Math.min(size, bytes.length, 4096); at += 4) brands.push(ascii(bytes, at, at + 4));
    if (brands.some((brand) => ["avif", "avis"].includes(brand))) return "avif";
    if (brands.some((brand) => ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(brand))) return "heic";
  }
  const head = new TextDecoder().decode(bytes.subarray(0, 65536));
  if (/^\s*(?:<\?xml[\s\S]*?\?>\s*|<!--[\s\S]*?-->\s*|<!DOCTYPE\s+svg[^>]*>\s*)*<svg(?:\s|\/?>)/i.test(head)) return "svg";
  return null;
}

function checkSize(width: number, height: number): void {
  if (width <= 0 || height <= 0 || width > 16384 || height > 16384 || width * height > 48_000_000) {
    throw new Error("Use a plan image under 16,384 pixels on each side and 48 megapixels total.");
  }
}

function checkNativeSize(bytes: Uint8Array, format: "png" | "jpeg"): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === "png" && bytes.length >= 33 && ascii(bytes, 12, 16) === "IHDR") {
    checkSize(view.getUint32(16), view.getUint32(20));
    return;
  }
  if (format === "jpeg") {
    for (let at = 2; at + 4 < bytes.length && bytes[at] === 255;) {
      while (bytes[at] === 255) at++;
      const marker = bytes[at++]!;
      if (marker === 0xda || marker === 0xd9 || at + 2 > bytes.length) break;
      const size = view.getUint16(at);
      if (size < 2 || at + size > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && size >= 8) {
        checkSize(view.getUint16(at + 5), view.getUint16(at + 3));
        return;
      }
      at += size;
    }
  }
  throw new Error("Plot could not read the image dimensions. Export the plan as PNG and try again.");
}

type Raster = Parameters<typeof encodeScanPng>[0];

function decodeBmp(bytes: Uint8Array): Raster {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = view.getUint32(10, true);
  const dibSize = view.getUint32(14, true);
  const width = view.getInt32(18, true);
  const signedHeight = view.getInt32(22, true);
  const height = Math.abs(signedHeight);
  const bits = view.getUint16(28, true);
  checkSize(width, height);
  const stride = Math.ceil(width * bits / 32) * 4;
  if (dibSize < 40 || offset < 14 + dibSize || ![24, 32].includes(bits) || view.getUint32(30, true) !== 0 || offset + stride * height > bytes.length) {
    throw new Error("Unsupported BMP layout");
  }
  const pixels = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    const start = offset + (signedHeight < 0 ? y : height - y - 1) * stride;
    for (let x = 0; x < width; x++) {
      const from = start + x * (bits / 8);
      const to = (y * width + x) * 3;
      pixels[to] = bytes[from + 2]!;
      pixels[to + 1] = bytes[from + 1]!;
      pixels[to + 2] = bytes[from]!;
    }
  }
  return { width, height, channels: 3, pixels };
}

function unpackTiffStrip(strip: Uint8Array, compression: number, length: number): Uint8Array {
  if (compression === 1) return strip;
  if (compression === 8 || compression === 32946) return unzlibSync(strip, { out: new Uint8Array(length + 1) });
  const unpacked = new Uint8Array(length);
  let from = 0;
  let to = 0;
  while (from < strip.length && to < length) {
    const control = strip[from++]!;
    if (control === 128) continue;
    const run = control < 128 ? control + 1 : 257 - control;
    const consumed = control < 128 ? run : 1;
    if (to + run > length || from + consumed > strip.length) throw new Error("Invalid TIFF PackBits run");
    if (control < 128) unpacked.set(strip.subarray(from, from + run), to);
    else unpacked.fill(strip[from]!, to, to + run);
    from += consumed;
    to += run;
  }
  return unpacked.subarray(0, to);
}

function decodeTiff(bytes: Uint8Array): Raster {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const little = bytes[0] === 73;
  const short = (at: number) => view.getUint16(at, little);
  const long = (at: number) => view.getUint32(at, little);
  if (short(2) !== 42) throw new Error("Unsupported TIFF header");
  const directory = long(4);
  const count = short(directory);
  if (directory + 2 + count * 12 > bytes.length) throw new Error("Incomplete TIFF directory");
  const tags = new Map<number, number>();
  for (let index = 0; index < count; index++) {
    const at = directory + 2 + index * 12;
    tags.set(short(at), at);
  }
  const values = (tag: number): number[] => {
    const at = tags.get(tag);
    if (at === undefined) return [];
    const type = short(at + 2);
    const size = type === 3 ? 2 : type === 4 ? 4 : 0;
    const length = long(at + 4);
    if (!size || length > 16384) throw new Error("Unsupported TIFF field");
    const start = length * size <= 4 ? at + 8 : long(at + 8);
    if (start + length * size > bytes.length) throw new Error("Incomplete TIFF field");
    return Array.from({ length }, (_, index) => (size === 2 ? short : long)(start + index * size));
  };
  const first = (tag: number, fallback: number) => values(tag)[0] ?? fallback;
  const width = first(256, 0);
  const height = first(257, 0);
  checkSize(width, height);
  const channels = first(277, 1);
  const photo = first(262, -1);
  const bits = values(258);
  const compression = first(259, 1);
  const predictor = first(317, 1);
  const offsets = values(273);
  const sizes = values(279);
  const rowsPerStrip = first(278, height);
  if ((channels !== 1 && channels !== 3) || photo < 0 || photo > 2 || (channels === 3) !== (photo === 2)
      || ![1, 8, 32946, 32773].includes(compression) || ![1, 2].includes(predictor)
      || first(284, 1) !== 1 || first(274, 1) !== 1
      || bits.length !== channels || bits.some((bit) => bit !== 8)
      || rowsPerStrip === 0 || offsets.length !== Math.ceil(height / rowsPerStrip) || sizes.length !== offsets.length) {
    throw new Error("Unsupported TIFF pixel layout");
  }
  const pixels = new Uint8Array(width * height * channels);
  for (const [strip, offset] of offsets.entries()) {
    const row = strip * rowsPerStrip;
    const count = Math.min(rowsPerStrip, height - row) * width * channels;
    const end = offset + sizes[strip]!;
    if (end > bytes.length) throw new Error("Incomplete TIFF pixels");
    const unpacked = unpackTiffStrip(bytes.subarray(offset, end), compression, count);
    if (unpacked.length !== count) throw new Error("Invalid TIFF strip length");
    const stride = width * channels;
    if (predictor === 2) {
      for (let at = 0; at < count; at += stride) {
        for (let sample = at + channels; sample < at + stride; sample++) {
          unpacked[sample] = unpacked[sample]! + unpacked[sample - channels]!;
        }
      }
    }
    pixels.set(unpacked, row * stride);
  }
  if (photo === 0) {
    for (let at = 0; at < pixels.length; at++) pixels[at] = 255 - pixels[at]!;
  }
  return { width, height, channels, pixels };
}

export type ImageDecoder = (blob: Blob, format: ImageFormat) => Promise<Blob>;

async function browserPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    checkSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((png) => png ? resolve(png) : reject(new Error("PNG encoding failed")), "image/png"));
  } finally {
    bitmap.close();
  }
}

async function defaultDecoder(blob: Blob, format: ImageFormat): Promise<Blob> {
  try {
    return await browserPng(blob);
  } catch (error) {
    if (format !== "bmp" && format !== "tiff") throw error;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const raster = format === "bmp" ? decodeBmp(bytes) : decodeTiff(bytes);
    return new Blob([new Uint8Array(encodeScanPng(raster))], { type: "image/png" });
  }
}

/** Node callers can also supply a platform decoder for formats that need one. */
export async function normalizePlanImage(file: File, decode: ImageDecoder = defaultDecoder): Promise<File> {
  if (file.size > PLAN_IMAGE_MAX_BYTES) throw new Error("Use a plan image under 40 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectImageFormat(bytes);
  if (!format) throw new Error("Plot could not read this image. Export it as PNG or PDF and try again.");
  if (format === "svg") return new File([bytes], file.name.replace(/(?:\.[^.]+)?$/, ".svg"), { type: "image/svg+xml" });
  if (format === "png" || format === "jpeg") {
    checkNativeSize(bytes, format);
    return new File([bytes], file.name.replace(/(?:\.[^.]+)?$/, format === "jpeg" ? ".jpg" : ".png"), { type: `image/${format}` });
  }
  let png: Blob;
  try {
    png = await decode(new Blob([bytes], { type: `image/${format}` }), format);
  } catch {
    throw new Error(`This device could not open the ${format.toUpperCase()} image. Open it in Preview or another image app and export it as PNG or PDF.`);
  }
  if (png.size > PLAN_IMAGE_MAX_BYTES) throw new Error("The converted image exceeds 40 MB. Resize it and try again.");
  const converted = new Uint8Array(await png.arrayBuffer());
  if (detectImageFormat(converted) !== "png") throw new Error("The image decoder did not return a PNG.");
  checkNativeSize(converted, "png");
  return new File([png], file.name.replace(/(?:\.[^.]+)?$/, ".png"), { type: "image/png" });
}
