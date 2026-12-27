import { createSlot } from "../shell/store.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * Copy picture: what the desk shows of a Page, as a picture on the clipboard,
 * to paste in an email or a Teams chat. Open PDF Studio and Bluebeam call it a
 * snapshot. Plot draws it from the Page as it prints (the draft PDF), not from
 * the screen, so lines and words stay sharp and the desk's own marks (picks,
 * grips, compare marks) stay out of it.
 */

/** main.ts fills it: the Page printed as a one-page draft PDF, nothing recorded. */
export const pagePdfForPicture = createSlot<(sheetId: string) => Promise<Uint8Array>>("pagePdfForPicture");

/** main.ts fills it: Copy picture on the open Page, as the canvas menu and the command run it. */
export const copyPictureNow = createSlot<() => void>("copyPictureNow");

export type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };
/** A part of the Page, each edge a fraction of its width or height from the top left. */
export type PagePart = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/** The part of the paper the desk shows: the paper's box cut to the desk's own. Null when none of it shows. */
export function shownPart(paper: Box, desk: Box): PagePart | null {
  const w = paper.right - paper.left;
  const h = paper.bottom - paper.top;
  if (!(w > 0) || !(h > 0)) return null;
  const left = Math.max(paper.left, desk.left);
  const top = Math.max(paper.top, desk.top);
  const right = Math.min(paper.right, desk.right);
  const bottom = Math.min(paper.bottom, desk.bottom);
  if (right - left < 4 || bottom - top < 4) return null;
  return { x0: (left - paper.left) / w, y0: (top - paper.top) / h, x1: (right - paper.left) / w, y1: (bottom - paper.top) / h };
}

/** Pixels per inch of paper in the picture, and the most pixels on its long side, so a whole 36 x 24 Page stays a sane file. */
const PICTURE_PPI = 200;
const PICTURE_MAX_PX = 6000;

/** The picture's size in pixels and the scale that draws a page of `pageW` by `pageH` points at it. */
export function pictureSize(part: PagePart, pageW: number, pageH: number, maxPixels = PICTURE_MAX_PX): { width: number; height: number; scale: number } {
  const wPt = (part.x1 - part.x0) * pageW;
  const hPt = (part.y1 - part.y0) * pageH;
  const scale = Math.min(PICTURE_PPI / 72, maxPixels / Math.max(wPt, hPt, 1));
  return { width: Math.max(1, Math.round(wPt * scale)), height: Math.max(1, Math.round(hPt * scale)), scale };
}

export async function openPicturePdf(bytes: Uint8Array) {
  const { pdfjs } = await import("./pdfjs.ts");
  return pdfjs.getDocument({ data: bytes, disableAutoFetch: true, disableStream: true }).promise;
}

export async function pdfPagePicture(
  page: Awaited<ReturnType<Awaited<ReturnType<typeof openPicturePdf>>["getPage"]>>,
  part: PagePart = { x0: 0, y0: 0, x1: 1, y1: 1 },
  maxPixels = PICTURE_MAX_PX,
  type: "image/png" | "image/jpeg" = "image/png",
): Promise<{ blob: Blob; width: number; height: number }> {
  const { pdfRenderOptions } = await import("./underlay-raster.ts");
  const base = page.getViewport({ scale: 1 });
  const size = pictureSize(part, base.width, base.height, maxPixels);
  const viewport = page.getViewport({ scale: size.scale, offsetX: -part.x0 * base.width * size.scale, offsetY: -part.y0 * base.height * size.scale });
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  try {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Plot can't draw the picture");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, size.width, size.height);
    await page.render({ canvasContext: context, canvas, viewport, ...pdfRenderOptions() }).promise;
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Plot can't make the picture")), type, 0.9));
    return { blob, width: size.width, height: size.height };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
}

async function pictureOf(bytes: Uint8Array, part: PagePart): Promise<Blob> {
  const pdf = await openPicturePdf(bytes);
  try {
    return (await pdfPagePicture(await pdf.getPage(1), part)).blob;
  } finally {
    await pdf.destroy();
  }
}

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Copy what the desk shows of the open Page. The clipboard is asked at once,
 * inside the click, with the picture still being drawn: Safari only lets a
 * page write while the click lasts. Where the clipboard says no, the picture
 * downloads instead. `say` reports in the toast.
 */
export function copyViewPicture(input: { sheetId: string; number: string; say: (words: string, tone?: "ok" | "error") => void }): void {
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const paper = desk?.querySelector<HTMLElement>("[data-paper]");
  const make = pagePdfForPicture.peek();
  const part = desk && paper ? shownPart(paper.getBoundingClientRect(), desk.getBoundingClientRect()) : null;
  if (!make || !part) {
    input.say("No part of the Page shows to copy. Zoom so the part you want fills the screen.", "error");
    return;
  }
  input.say(`Copying a picture of ${input.number}`);
  const picture = make(input.sheetId).then((bytes) => pictureOf(bytes, part));
  const fileName = `${input.number.replace(/[<>:"/\\|?*]/g, "-")} picture.png`;
  const fallback = (): void => {
    void picture
      .then((blob) => {
        download(blob, fileName);
        input.say(`The clipboard said no, so the picture of ${input.number} downloaded as ${fileName}`);
      })
      .catch((error: unknown) => input.say(failureWords("Plot can't make that picture", error), "error"));
  };
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    fallback();
    return;
  }
  navigator.clipboard
    .write([new ClipboardItem({ "image/png": picture })])
    .then(() => input.say(`Copied a picture of what shows of ${input.number}. Paste it in an email or a chat.`, "ok"))
    .catch(fallback);
}
