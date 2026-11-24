/**
 * Tones a picture plan off the page's thread (picture-tone.ts): it decodes the
 * picture, runs the same Faded or Photo sums the PDF plans bake, and hands back
 * a PNG the page shows in an `<img>`.
 */
import { UNDERLAY_PHOTO_MATRIX } from "../document/underlay-display.ts";
import { toneFadedPixels } from "./underlay-tone.ts";

export type PictureToneJob = { id: number; src: string; tone: "faded" | "photo"; levels: number; maxPx: number };
export type PictureToneDone = { id: number; png?: Blob; error?: string };

type Scope = { onmessage: ((event: MessageEvent<PictureToneJob>) => void) | null; postMessage(message: PictureToneDone, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;
const PHOTO = UNDERLAY_PHOTO_MATRIX.split(/\s+/).map(Number);

scope.onmessage = (event) => {
  const { id, src, tone, levels, maxPx } = event.data;
  void (async () => {
    try {
      const picture = await createImageBitmap(await (await fetch(src)).blob());
      // Too big to hold twice more: the page keeps the live filter for it.
      if (picture.width * picture.height > maxPx) {
        picture.close();
        scope.postMessage({ id, error: "too big" });
        return;
      }
      const canvas = new OffscreenCanvas(picture.width, picture.height);
      const pen = canvas.getContext("2d", { willReadFrequently: true });
      if (!pen) throw new Error("no 2d context");
      pen.drawImage(picture, 0, 0);
      picture.close();
      const image = pen.getImageData(0, 0, canvas.width, canvas.height);
      if (tone === "photo") toneFadedPixels(image.data, 0, PHOTO);
      else toneFadedPixels(image.data, levels);
      pen.putImageData(image, 0, 0);
      // A PNG, not a bitmap: an <img> is drawn with smoothing at every zoom, where a
      // canvas this big shimmered and dropped thin lines when zoomed out.
      scope.postMessage({ id, png: await canvas.convertToBlob({ type: "image/png" }) });
    } catch (error) {
      scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
    }
  })();
};
