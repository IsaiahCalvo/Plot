import { stripPhotoLocation } from "./photo-location.ts";
import { isLoadFailure, plainLoadWords } from "../shell/load-failure.ts";
import { unzlibSync } from "fflate";
import { encodeScanPng } from "./scan-clean.ts";
import { isCmykJpeg } from "./image-size.ts";

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "svg", "gif", "bmp", "tif", "tiff", "heic", "heif", "avif"] as const;
export type ImageFormat = "png" | "jpeg" | "webp" | "svg" | "gif" | "bmp" | "tiff" | "heic" | "avif";
export const PLAN_IMAGE_MAX_BYTES = 40 * 1024 * 1024;
/** The biggest phone photos (an iPhone's "48 MP" is 48.8, a Pixel's "50 MP" is 50.2) still go in. */
export const MOST_PLAN_PIXELS = 51_000_000;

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
  if (width <= 0 || height <= 0 || width > 16384 || height > 16384 || width * height > MOST_PLAN_PIXELS) {
    throw new Error("Use an image under 16,384 pixels on each side and 50 megapixels total.");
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

const CUT_OFF = "Part of this image is missing. Download or copy the file again, or save it as a new PNG.";

/** A picture cut off on its way here shows its top half on screen, and spoils the page it prints on. */
function checkWhole(bytes: Uint8Array, format: "png" | "jpeg"): void {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === "png") {
    for (let at = 8; at + 12 <= bytes.length; at += 12 + view.getUint32(at)) {
      if (ascii(bytes, at + 4, at + 8) === "IEND") return;
    }
    throw new Error(CUT_OFF);
  }
  // The small preview a camera keeps in the head has its own end mark, so look past the head.
  let at = 2;
  while (at + 4 < bytes.length && bytes[at] === 255 && bytes[at + 1] !== 0xda) {
    at += bytes[at + 1] === 255 ? 1 : 2 + view.getUint16(at + 2);
  }
  for (let end = bytes.length - 2; end >= at; end--) {
    if (bytes[end] === 255 && bytes[end + 1] === 0xd9) return;
  }
  throw new Error(CUT_OFF);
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

class UnsupportedTiffCompression extends Error {}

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
  if (![1, 8, 32946, 32773].includes(compression)) {
    throw new UnsupportedTiffCompression(
      "Plot supports uncompressed, PackBits, and Deflate/Zip TIFF images. Export this TIFF as PNG or PDF.",
    );
  }
  const predictor = first(317, 1);
  const offsets = values(273);
  const sizes = values(279);
  const rowsPerStrip = first(278, height);
  if ((channels !== 1 && channels !== 3) || photo < 0 || photo > 2 || (channels === 3) !== (photo === 2)
      || ![1, 2].includes(predictor)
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

function checkGifSize(bytes: Uint8Array, view: DataView, invalid: () => never): void {
  if (bytes.length < 13) invalid();
  checkSize(view.getUint16(6, true), view.getUint16(8, true));
  const paletteBytes = (flags: number) => flags & 0x80 ? 3 * (2 << (flags & 7)) : 0;
  // Frame dimensions are separate from the logical screen dimensions.
  let at = 13 + paletteBytes(bytes[10]!);
  while (at < bytes.length) {
    const tag = bytes[at++]!;
    if (tag === 0x3b) return;
    if (tag === 0x2c) {
      if (at + 9 > bytes.length) invalid();
      checkSize(view.getUint16(at + 4, true), view.getUint16(at + 6, true));
      at += 10 + paletteBytes(bytes[at + 8]!); // Descriptor, palette, and LZW code size.
    } else if (tag === 0x21) {
      at++; // Extension label.
    } else {
      invalid();
    }
    while (at < bytes.length && bytes[at] !== 0) at += 1 + bytes[at]!;
    if (at >= bytes.length) invalid();
    at++;
  }
  invalid();
}

function checkWebpSize(bytes: Uint8Array, view: DataView, invalid: () => never): void {
  const end = view.getUint32(4, true) + 8;
  if (end < 20 || end > bytes.length) invalid();
  const little24 = (at: number) => bytes[at]! + bytes[at + 1]! * 256 + bytes[at + 2]! * 65536;
  let found = false;
  const chunks = (start: number, limit: number, inFrame = false): void => {
    let at = start;
    for (; at + 8 <= limit;) {
      const kind = ascii(bytes, at, at + 4);
      const size = view.getUint32(at + 4, true);
      const data = at + 8;
      const next = data + size + (size % 2);
      if (next > limit) invalid();
      if (kind === "VP8X" || kind === "ANMF") {
        const frame = kind === "ANMF";
        if (size < (frame ? 16 : 10) || inFrame) invalid();
        const dimensions = data + (frame ? 6 : 4);
        checkSize(little24(dimensions) + 1, little24(dimensions + 3) + 1);
        if (frame) chunks(data + 16, data + size, true);
        found = true;
      } else if (kind === "VP8L") {
        if (size < 5 || bytes[data] !== 0x2f) invalid();
        const bits = view.getUint32(data + 1, true);
        checkSize((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
        found = true;
      } else if (kind === "VP8 ") {
        if (size < 10 || (bytes[data]! & 1) || bytes[data + 3] !== 0x9d || bytes[data + 4] !== 1 || bytes[data + 5] !== 0x2a) invalid();
        checkSize(view.getUint16(data + 6, true) & 0x3fff, view.getUint16(data + 8, true) & 0x3fff);
        found = true;
      }
      at = next;
    }
    if (at !== limit) invalid();
  };
  chunks(12, end);
  if (!found) invalid();
}

function checkBmffSize(bytes: Uint8Array, view: DataView, invalid: () => never): void {
  type Box = { kind: string; data: number; end: number };
  function* boxes(start: number, limit: number): Generator<Box> {
    for (let at = start; at < limit;) {
      if (limit - at < 8) invalid();
      const size = view.getUint32(at);
      const end = size === 0 ? limit : at + size;
      if (size === 1 || end < at + 8 || end > limit) invalid();
      yield { kind: ascii(bytes, at + 4, at + 8), data: at + 8, end };
      at = end;
    }
  }

  let meta: Box | undefined;
  for (const box of boxes(0, bytes.length)) {
    if (box.kind === "moov") invalid(); // A timed image sequence does not use the item's dimensions.
    if (box.kind === "meta") {
      if (meta) invalid();
      meta = box;
    }
  }
  if (!meta || meta.end - meta.data < 4) return invalid();
  let primary: number | undefined;
  let properties: Box | undefined;
  for (const box of boxes(meta.data + 4, meta.end)) {
    if (box.kind === "pitm") {
      const version = bytes[box.data];
      if (primary !== undefined || (version !== 0 && version !== 1) || box.end - box.data < (version === 0 ? 6 : 8)) invalid();
      primary = version === 0 ? view.getUint16(box.data + 4) : view.getUint32(box.data + 4);
    }
    if (box.kind === "iprp") {
      if (properties) invalid();
      properties = box;
    }
  }
  if (primary === undefined || !properties) return invalid();

  const extents = new Set<number>();
  const associations: Box[] = [];
  let hasContainer = false;
  for (const box of boxes(properties.data, properties.end)) {
    if (box.kind === "ipma") associations.push(box);
    if (box.kind !== "ipco") continue;
    if (hasContainer) invalid();
    hasContainer = true;
    let index = 0;
    for (const property of boxes(box.data, box.end)) {
      index++;
      if (property.kind !== "ispe") continue;
      if (property.end - property.data !== 12 || view.getUint32(property.data) !== 0) invalid();
      checkSize(view.getUint32(property.data + 4), view.getUint32(property.data + 8));
      extents.add(index);
    }
  }
  let primaryHasSize = false;
  for (const box of associations) {
    if (box.end - box.data < 8) invalid();
    const version = bytes[box.data];
    if (version !== 0 && version !== 1) invalid();
    const wide = (bytes[box.data + 3]! & 1) !== 0;
    const idBytes = version === 0 ? 2 : 4;
    let at = box.data + 8;
    const count = view.getUint32(box.data + 4);
    for (let entry = 0; entry < count; entry++) {
      if (at + idBytes + 1 > box.end) invalid();
      const id = version === 0 ? view.getUint16(at) : view.getUint32(at);
      at += idBytes;
      const length = bytes[at++]!;
      if (at + length * (wide ? 2 : 1) > box.end) invalid();
      for (let property = 0; property < length; property++) {
        const index = wide ? view.getUint16(at) & 0x7fff : bytes[at]! & 0x7f;
        at += wide ? 2 : 1;
        if (id === primary && extents.has(index)) primaryHasSize = true;
      }
    }
    if (at !== box.end) invalid();
  }
  if (!primaryHasSize) invalid();
}

function checkBeforeDecode(bytes: Uint8Array, format: ImageFormat): void {
  const invalid = (): never => {
    throw new Error(`Plot could not verify the ${format.toUpperCase()} image size. Export it as PNG or PDF and try again.`);
  };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === "gif") {
    checkGifSize(bytes, view, invalid);
  } else if (format === "webp") {
    if (bytes.length < 20) invalid();
    checkWebpSize(bytes, view, invalid);
  } else if (format === "heic" || format === "avif") {
    checkBmffSize(bytes, view, invalid);
  } else if (format === "tiff" && (bytes[2] === 43 || bytes[3] === 43)) {
    throw new Error("Plot does not support BigTIFF. Export it as PNG or PDF and try again.");
  }
}

export type ImageDecoder = (blob: Blob, format: ImageFormat) => Promise<Blob>;

/** The bitmap as a file of `type`, drawn by the browser. */
async function browserPicture(blob: Blob, type: "image/png" | "image/jpeg"): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    checkSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.drawImage(bitmap, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((made) => made ? resolve(made) : reject(new Error("The browser could not save the picture")), type, 0.95));
  } finally {
    bitmap.close();
  }
}

async function defaultDecoder(blob: Blob, format: ImageFormat): Promise<Blob> {
  try {
    return await browserPicture(blob, "image/png");
  } catch (error) {
    if (format !== "bmp" && format !== "tiff" && format !== "heic") throw error;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (format === "heic") {
      const { default: decode } = await import("heic-decode");
      const { width, height, data } = await decode({ buffer: bytes });
      checkSize(width, height);
      if (data.length !== width * height * 4) throw new Error("HEIC image data is incomplete.");
      const pixels = new Uint8Array(width * height * 3);
      for (let source = 0, target = 0; source < data.length; source += 4, target += 3) {
        const alpha = data[source + 3]! / 255;
        for (let channel = 0; channel < 3; channel++) {
          pixels[target + channel] = Math.round(data[source + channel]! * alpha + 255 * (1 - alpha));
        }
      }
      const raster = encodeScanPng({ width, height, channels: 3, pixels });
      return new Blob([new Uint8Array(raster)], { type: "image/png" });
    }
    const raster = format === "bmp" ? decodeBmp(bytes) : decodeTiff(bytes);
    return new Blob([new Uint8Array(encodeScanPng(raster))], { type: "image/png" });
  }
}

/** Node callers can also supply a platform decoder for formats that need one. */
export async function normalizePlanImage(file: File, decode: ImageDecoder = defaultDecoder): Promise<File> {
  if (file.size > PLAN_IMAGE_MAX_BYTES) throw new Error("Use an image under 40 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectImageFormat(bytes);
  if (!format) throw new Error("Plot could not read this image. Export it as PNG or PDF and try again.");
  if (format === "svg") return new File([bytes], file.name.replace(/(?:\.[^.]+)?$/, ".svg"), { type: "image/svg+xml" });
  if (format === "png" || format === "jpeg") {
    checkNativeSize(bytes, format);
    checkWhole(bytes, format);
    // Four inks print in other colors than the screen shows, and Office may turn them over. Outside a browser it stays as it is.
    const rgb = format === "jpeg" && isCmykJpeg(bytes) ? await browserPicture(new Blob([bytes], { type: "image/jpeg" }), "image/jpeg").catch(() => null) : null;
    return new File([rgb ?? ((stripPhotoLocation(bytes) ?? bytes) as Uint8Array<ArrayBuffer>)], file.name.replace(/(?:\.[^.]+)?$/, format === "jpeg" ? ".jpg" : ".png"), { type: `image/${format}` });
  }
  checkBeforeDecode(bytes, format);
  let png: Blob;
  try {
    png = await decode(new Blob([bytes], { type: `image/${format}` }), format);
  } catch (error) {
    if (error instanceof UnsupportedTiffCompression) throw error;
    // Plot's own HEIC reader did not load. The photo is fine.
    if (error instanceof Error && isLoadFailure(error.message)) throw new Error(plainLoadWords(error.message));
    throw new Error(`This device could not open the ${format.toUpperCase()} image. Open it in Preview or another image app and export it as PNG or PDF.`);
  }
  if (png.size > PLAN_IMAGE_MAX_BYTES) throw new Error("The converted image exceeds 40 MB. Resize it and try again.");
  const converted = new Uint8Array(await png.arrayBuffer());
  if (detectImageFormat(converted) !== "png") throw new Error("The image decoder did not return a PNG.");
  checkNativeSize(converted, "png");
  return new File([png], file.name.replace(/(?:\.[^.]+)?$/, ".png"), { type: "image/png" });
}
