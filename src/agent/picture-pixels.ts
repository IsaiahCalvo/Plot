import { decodePngRgb } from "../document/pdf-write.ts";

/**
 * A plan picture's pixels, read without a browser: a PNG by Plot's own
 * decoder (pdf-write.ts), a JPEG by pdf.js's (the JPEG decoder it ships for
 * PDF images). The desk reads the same pixels off its canvas; the command
 * line uses these to place notes off a picture's ink (shared gap W2, Hazlet:
 * the notes printed on the plan's own title) and to color a Wipeout.
 */

export type PicturePixels = { readonly width: number; readonly height: number; readonly rgb: Uint8Array | Uint8ClampedArray };

type Jpeg = { width: number; height: number; parse(data: Uint8Array): void; getData(o: { width: number; height: number; forceRGB: boolean }): Uint8ClampedArray };
type Decoders = { JpegImage: new () => Jpeg };
const NODE_DECODERS = "pdfjs-dist/image_decoders/pdf.image_decoders.mjs";

/** A see-through picture as it looks on the page. */
function onWhite(rgb: Uint8Array, alpha: Uint8Array | undefined): Uint8Array {
  return alpha ? rgb.map((value, i) => Math.round(255 + ((value - 255) * alpha[Math.floor(i / 3)]!) / 255)) : rgb;
}

const cache = new WeakMap<Uint8Array, Promise<PicturePixels | null>>();

/** The picture's RGB pixels, or null when it is neither a PNG nor a JPEG Plot can read. */
export function picturePixels(mimeType: string, bytes: Uint8Array): Promise<PicturePixels | null> {
  const hit = cache.get(bytes);
  if (hit) return hit;
  const read = (async (): Promise<PicturePixels | null> => {
    const png = decodePngRgb(bytes);
    if (png) return { width: png.width, height: png.height, rgb: onWhite(png.rgb, png.alpha) };
    if (!/jpe?g/i.test(mimeType) && !(bytes[0] === 0xff && bytes[1] === 0xd8)) return null;
    try {
      const { JpegImage } = (await import(/* @vite-ignore */ NODE_DECODERS)) as Decoders;
      const jpeg = new JpegImage();
      jpeg.parse(bytes);
      const rgb = jpeg.getData({ width: jpeg.width, height: jpeg.height, forceRGB: true });
      return rgb.length === jpeg.width * jpeg.height * 3 ? { width: jpeg.width, height: jpeg.height, rgb } : null;
    } catch {
      return null;
    }
  })();
  cache.set(bytes, read);
  return read;
}
