import type { Sheet } from "../document/sheet.ts";
import { icon } from "../shell/icons.ts";
import { createSlot } from "../shell/store.ts";
import { tipAttrs } from "../shell/tooltip.ts";

/**
 * The Pages panel's pictures (KAL-1001): the same list with a small picture of
 * each Page over its number and name, as Survey's Pages panel shows them. The
 * pictures are the whole set view's own small ones, so the panel draws none.
 */

/** The whole set's picture of a Page about this many pixels wide, or null while none is drawn (whole-set.ts). */
export const pagePictureSource = createSlot<(sheetId: string, neededPx: number) => ImageBitmap | null>("pagePictureSource");

const KEY = "plot.pages.pictures";
/** Sharp at the panel's 264 px on a 2x screen, and no wider than the whole set's own small picture. */
const WIDTH = 480;

let on: boolean | null = null;

export function pagePicturesOn(): boolean {
  if (on === null) {
    try {
      on = localStorage.getItem(KEY) === "1";
    } catch {
      on = false;
    }
  }
  return on;
}

export function setPagePictures(next: boolean): void {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts until the window closes.
  }
}

export function pagePicturesButtonHtml(): string {
  return `<button type="button" class="icon-btn" data-page-pictures aria-pressed="${pagePicturesOn()}" ${tipAttrs(pagePicturesOn() ? "Hide pictures" : "Show pictures")}>${icon("image")}</button>`;
}

/** Its size never changes with what is drawn on it, so a paint of the list leaves the picture alone. */
export function pagePictureHtml(sheet: Sheet): string {
  const { widthIn, heightIn } = sheet.template.paper;
  soon();
  return `<canvas class="sl-pic" data-page-picture="${sheet.id}" width="${WIDTH}" height="${Math.round((WIDTH * heightIn) / widthIn)}" aria-hidden="true"></canvas>`;
}

const drawnFor = new WeakMap<HTMLCanvasElement, string>();
let frame = 0;
function soon(): void {
  if (frame || typeof requestAnimationFrame === "undefined") return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    drawPagePictures();
  });
}

/** After a paint of the list, and each time the whole set has a new picture. */
export function drawPagePictures(): void {
  if (!pagePicturesOn()) return;
  const source = pagePictureSource.peek();
  if (!source) return;
  for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-page-picture]")) {
    if (canvas.offsetParent === null) continue;
    const sheetId = canvas.dataset.pagePicture ?? "";
    const picture = source(sheetId, WIDTH);
    const context = canvas.getContext("2d");
    if (!context) continue;
    // A paint can hand this canvas to another Page: the old picture must not stand under the new name.
    if (!picture) {
      if (drawnFor.get(canvas) !== sheetId) context.clearRect(0, 0, canvas.width, canvas.height);
      continue;
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    canvas.dataset.drawn = "";
    drawnFor.set(canvas, sheetId);
  }
}

let bound = false;
export function bindPagePictures(repaint: () => void): void {
  if (bound) return;
  bound = true;
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-page-pictures]")) return;
    setPagePictures(!pagePicturesOn());
    repaint();
    document.querySelector<HTMLElement>('.sl-row[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  });
}
