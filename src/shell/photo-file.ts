import { detectImageFormat, IMAGE_EXTENSIONS, normalizePlanImage } from "../document/image-normalize.ts";

/** What a photo picker takes: an iPhone's HEIC and a web page's WebP too, as Survey does. An SVG is a drawing, not a photo. */
export const PHOTO_ACCEPT = `${IMAGE_EXTENSIONS.filter((extension) => extension !== "svg").map((extension) => `.${extension}`).join(",")},image/*`;

/** A photo this big goes in as a JPEG: an iPhone's HEIC comes out of its reader as a PNG of 20 MB. */
const LIGHT_BYTES = 3 * 1024 * 1024;
const LIGHT_SIDE = 4000;

/** The photo as a PNG or a JPEG, which is all a page and its PDF hold. Throws words he can read; null when the file is no photo. */
export async function photoFile(file: File): Promise<File | null> {
  const format = detectImageFormat(new Uint8Array(await file.arrayBuffer()));
  if (!format || format === "svg") return null;
  const picture = await normalizePlanImage(file);
  if (format === "png" || format === "jpeg" || picture.size <= LIGHT_BYTES) return picture;
  const bitmap = await createImageBitmap(picture);
  try {
    const scale = Math.min(1, LIGHT_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return picture;
    // White under a see-through picture, as the paper is.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const light = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
    return light ? new File([light], picture.name.replace(/\.png$/i, ".jpg"), { type: "image/jpeg" }) : picture;
  } finally {
    bitmap.close();
  }
}
