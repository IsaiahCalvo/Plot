import { decodePDFRawStream, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, type PDFDocument } from "pdf-lib";

/**
 * The old set's marks baked into a picture plan's own pixels (KAL-705, blind test 02 round 2 gap 3). Bellmawr's Visio
 * pages paste the floor plan as one JPEG, and the author drew the intercom callouts ("Intercom - Bel Oaks CARE Door"),
 * their blue arrows and the red "IDF" and "MDF" arrows into that picture before pasting it. With the Plan marks Layer
 * off, the vector marks went (pdf-drawn-marks.ts), and these printed on as gray words and arrows over the plan.
 *
 * A line plan is black, gray and white: a pixel with clear hue on it is a mark. So with the Layer off, the plan
 * picture's colored pixels, and the light JPEG fringe round them, turn to paper. A picture with a lot of color (an
 * aerial, a colored zone map) is not a line plan and is left as it is.
 */

/** Channels this far apart (of 255) are a colored pixel, as the plan look reads one (pdf-content-state.ts: 40). */
const HUE = 48;
/** More of the picture colored than this: an aerial or a colored plan, not a line plan with marks on it. */
const MOST_COLORED = 0.04;
/** A fringe pixel beside a mark turns to paper unless it is this dark: a black wall line under an arrow stays. */
const FRINGE_DARK = 110;

type Rgb = { readonly width: number; readonly height: number; readonly rgb: Uint8Array | Uint8ClampedArray };
type Jpeg = { width: number; height: number; parse(data: Uint8Array): void; getData(o: { width: number; height: number; forceRGB: boolean }): Uint8ClampedArray };
const NODE_DECODERS = "pdfjs-dist/image_decoders/pdf.image_decoders.mjs";

async function decodeJpeg(bytes: Uint8Array): Promise<Rgb | null> {
  try {
    if (typeof createImageBitmap === "function" && typeof OffscreenCanvas === "function") {
      const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: "image/jpeg" }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(bitmap, 0, 0);
      const rgba = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const rgb = new Uint8Array(bitmap.width * bitmap.height * 3);
      for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) [rgb[j], rgb[j + 1], rgb[j + 2]] = [rgba[i]!, rgba[i + 1]!, rgba[i + 2]!];
      return { width: bitmap.width, height: bitmap.height, rgb };
    }
    const { JpegImage } = (await import(/* @vite-ignore */ NODE_DECODERS)) as { JpegImage: new () => Jpeg };
    const jpeg = new JpegImage();
    jpeg.parse(bytes);
    const rgb = jpeg.getData({ width: jpeg.width, height: jpeg.height, forceRGB: true });
    return rgb.length === jpeg.width * jpeg.height * 3 ? { width: jpeg.width, height: jpeg.height, rgb } : null;
  } catch {
    return null;
  }
}

const num = (dict: PDFDict, key: string): number | undefined => dict.lookupMaybe(PDFName.of(key), PDFNumber)?.asNumber();
const filterOf = (stream: PDFStream): string => {
  const one = stream.dict.lookupMaybe(PDFName.of("Filter"), PDFName)?.asString();
  if (one) return one;
  const many = stream.dict.lookup(PDFName.of("Filter"));
  return many && "asArray" in (many as object) ? (many as unknown as { asArray(): unknown[] }).asArray().map(String).join(" ") : "";
};

/** The page's largest RGB picture XObject: where it is listed, its name and its stream. */
function largestPicture(doc: PDFDocument, pageIndex: number): { owner: PDFDict; name: PDFName; stream: PDFStream } | null {
  let best: { owner: PDFDict; name: PDFName; stream: PDFStream; px: number } | null = null;
  const seen = new Set<PDFDict>();
  const visit = (resources: PDFDict | undefined, depth: number): void => {
    const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    if (!xobjects || seen.has(xobjects) || depth > 6) return;
    seen.add(xobjects);
    for (const [name, ref] of xobjects.entries()) {
      const stream = ref instanceof PDFRef ? doc.context.lookup(ref) : ref;
      if (!(stream instanceof PDFStream)) continue;
      const subtype = stream.dict.lookupMaybe(PDFName.of("Subtype"), PDFName)?.asString();
      if (subtype === "/Form") visit(stream.dict.lookupMaybe(PDFName.of("Resources"), PDFDict), depth + 1);
      if (subtype !== "/Image") continue;
      const px = (num(stream.dict, "Width") ?? 0) * (num(stream.dict, "Height") ?? 0);
      if (!best || px > best.px) best = { owner: xobjects, name, stream, px };
    }
  };
  visit(doc.getPage(pageIndex).node.Resources(), 0);
  return best;
}

/** The picture's pixels, for a JPEG or a plain 8-bit RGB picture; null for anything else. */
async function pixelsOf(stream: PDFStream): Promise<Rgb | null> {
  const width = num(stream.dict, "Width") ?? 0;
  const height = num(stream.dict, "Height") ?? 0;
  const space = stream.dict.lookupMaybe(PDFName.of("ColorSpace"), PDFName)?.asString();
  if (!(stream instanceof PDFRawStream) || !width || !height) return null;
  const filter = filterOf(stream);
  if (filter === "/DCTDecode") return decodeJpeg(stream.getContents());
  if (space !== "/DeviceRGB" || num(stream.dict, "BitsPerComponent") !== 8 || (filter && filter !== "/FlateDecode")) return null;
  const rgb = decodePDFRawStream(stream).decode();
  return rgb.length === width * height * 3 ? { width, height, rgb } : null;
}

/** Turns the marks in a line plan's pixels to paper, in place. The count of pixels wiped; 0 for a picture left as it is. */
export function wipeColoredPixels(picture: Rgb): number {
  const { width, height, rgb } = picture;
  const n = width * height;
  const mark = new Uint8Array(n);
  let colored = 0;
  for (let i = 0; i < n; i += 1) {
    const r = rgb[i * 3]!;
    const g = rgb[i * 3 + 1]!;
    const b = rgb[i * 3 + 2]!;
    if (Math.max(r, g, b) - Math.min(r, g, b) > HUE) {
      mark[i] = 1;
      colored += 1;
    }
  }
  if (colored === 0 || colored > MOST_COLORED * n) return 0;
  let wiped = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      let hit = mark[i] === 1;
      if (!hit) {
        // The JPEG's soft fringe round a colored stroke: light pixels within two of a mark.
        const r = rgb[i * 3]!;
        const g = rgb[i * 3 + 1]!;
        const b = rgb[i * 3 + 2]!;
        if ((r + g + b) / 3 < FRINGE_DARK || (r > 245 && g > 245 && b > 245)) continue;
        for (let dy = -2; dy <= 2 && !hit; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= height) continue;
          for (let dx = -2; dx <= 2; dx += 1) {
            const xx = x + dx;
            if (xx >= 0 && xx < width && mark[yy * width + xx] === 1) {
              hit = true;
              break;
            }
          }
        }
      }
      if (!hit) continue;
      rgb[i * 3] = 255;
      rgb[i * 3 + 1] = 255;
      rgb[i * 3 + 2] = 255;
      wiped += 1;
    }
  }
  return wiped;
}

/**
 * Wipes the marks baked into the page's floor plan picture, in place: the picture is swapped for a cleaned copy (8-bit
 * RGB, Flate). The page must be a picture plan (pdf-drawn-marks.ts says so first). Returns the pixels wiped.
 */
export async function wipeBakedMarks(doc: PDFDocument, pageIndex: number): Promise<number> {
  const found = largestPicture(doc, pageIndex);
  if (!found) return 0;
  const picture = await pixelsOf(found.stream);
  if (!picture) return 0;
  const rgb = Uint8Array.from(picture.rgb);
  const wiped = wipeColoredPixels({ ...picture, rgb });
  if (wiped === 0) return 0;
  const copy = doc.context.flateStream(rgb, { Type: "XObject", Subtype: "Image", Width: picture.width, Height: picture.height, ColorSpace: "DeviceRGB", BitsPerComponent: 8 });
  const smask = found.stream.dict.get(PDFName.of("SMask"));
  if (smask) copy.dict.set(PDFName.of("SMask"), smask);
  found.owner.set(found.name, doc.context.register(copy));
  return wiped;
}
