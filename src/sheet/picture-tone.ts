import type { UnderlayTone } from "../document/underlay-display.ts";
import type { PictureToneDone, PictureToneJob } from "./picture-tone-worker.ts";

/**
 * A picture plan (PNG, JPG) in Faded or Photo, toned once instead of through
 * the live `#underlay-tone` filter. The browser ran that filter again on every
 * tile and every zoom step, so a picture plan in Photo cost about twice what
 * the same picture cost in Color (Plot smoothness pass, Nov 24).
 *
 * A worker decodes the picture and runs the same sums the PDF plans bake
 * (underlay-tone.ts). The toned copy is a second `<img>` laid just before the
 * plan's, and desk.css hides the plan's while the copy sits beside it. A copy
 * on a canvas was cheaper still, but the browser shrinks a canvas without
 * smoothing: zoomed out, an aerial shimmered and thin lines dropped out. The `<img>`
 * stays the plan: it takes the presses, and what reads the plan's pixels
 * (notes-spot, wipeout-ui, set-page) still reads the untoned picture. Until the
 * copy is ready, or if it can't be made, the filter tones the `<img>` as before.
 */

export const PICTURE_TONE_CLASS = "underlay-picture-tone";

/** Pictures past this many pixels keep the filter: the worker would hold several copies of each. */
export const PICTURE_TONE_MAX_PX = 40_000_000;

type Picture = HTMLImageElement & { __plotToneWant?: string; __plotToneWatch?: MutationObserver };
type Copy = HTMLImageElement;

/** Toned copies, newest last, so a Sheet switch or a tone flip back shows at once. */
const kept = new Map<string, Copy>();
const KEEP = 2;

let worker: Worker | null | undefined;
let nextId = 0;
const waiting = new Map<number, (done: PictureToneDone) => void>();

function toneWorker(): Worker | null {
  if (worker !== undefined) return worker;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap !== "function") return (worker = null);
  try {
    const made = new Worker(new URL("./picture-tone-worker.ts", import.meta.url), { type: "module" });
    made.onmessage = (event: MessageEvent<PictureToneDone>) => {
      const done = waiting.get(event.data.id);
      waiting.delete(event.data.id);
      done?.(event.data);
    };
    made.onerror = () => {
      for (const done of waiting.values()) done({ id: -1, error: "The picture worker stopped." });
      waiting.clear();
      made.terminate();
      worker = null;
    };
    worker = made;
  } catch {
    worker = null;
  }
  return worker;
}

function toneInWorker(src: string, tone: "faded" | "photo", levels: number): Promise<Blob | null> {
  const w = toneWorker();
  if (!w) return Promise.resolve(null);
  nextId += 1;
  const id = nextId;
  return new Promise((resolve) => {
    waiting.set(id, (done) => resolve(done.png ?? null));
    const job: PictureToneJob = { id, src, tone, levels, maxPx: PICTURE_TONE_MAX_PX };
    w.postMessage(job);
  });
}

/** Which picture, in which look. A picture's source is its whole file, so a few slices of it stand for it. */
export function pictureToneKey(src: string, tone: UnderlayTone, levels: number): string {
  const mid = src.length >> 1;
  return `${src.length}|${src.slice(mid, mid + 48)}|${src.slice(-48)}|${tone}|${levels}`;
}

function remember(key: string, copy: Copy): void {
  kept.delete(key);
  kept.set(key, copy);
  while (kept.size > KEEP) {
    const [oldest, old] = kept.entries().next().value!;
    kept.delete(oldest);
    // Its file goes once nothing shows it; one still on a desk keeps it until the page closes.
    if (!old.isConnected) URL.revokeObjectURL(old.src);
  }
}

/** The toned copy showing for this picture, if any. */
export function pictureToneOf(img: HTMLImageElement): Copy | null {
  const before = img.previousElementSibling;
  return before instanceof HTMLImageElement && before.classList.contains(PICTURE_TONE_CLASS) ? before : null;
}

/** Take the toned copy away: the filter tones the picture again. */
export function dropPictureTone(img: HTMLImageElement): void {
  const picture = img as Picture;
  pictureToneOf(img)?.remove();
  picture.__plotToneWatch?.disconnect();
  picture.__plotToneWatch = undefined;
  picture.__plotToneWant = undefined;
}

function attach(img: Picture, copy: Copy, key: string): void {
  const old = pictureToneOf(img);
  if (old && old !== copy) old.remove();
  img.before(copy);
  copy.style.cssText = img.style.cssText;
  // Whatever moves or fades the picture (its place, Move plan, opacity) moves its copy with it.
  if (!img.__plotToneWatch && typeof MutationObserver !== "undefined") {
    const watch = new MutationObserver(() => {
      const copy = pictureToneOf(img);
      if (copy) copy.style.cssText = img.style.cssText;
    });
    watch.observe(img, { attributes: true, attributeFilter: ["style"] });
    img.__plotToneWatch = watch;
  }
}

/** Show `img` in `tone`: a toned copy for Faded and Photo, the picture itself for Color. */
export function syncPictureTone(img: HTMLImageElement, tone: UnderlayTone, levels: number): void {
  const picture = img as Picture;
  if (tone === "color") {
    dropPictureTone(img);
    return;
  }
  const src = img.getAttribute("src") ?? "";
  if (!src || typeof document === "undefined") return;
  // A new plan is set up before it joins the desk (desk-underlay.ts): look again once it has.
  if (!img.isConnected) {
    queueMicrotask(() => {
      if (img.isConnected) syncPictureTone(img, tone, levels);
    });
    return;
  }
  const key = pictureToneKey(src, tone, levels);
  const shown = pictureToneOf(img);
  if (shown?.dataset.key === key) {
    shown.style.cssText = img.style.cssText;
    return;
  }
  // Toned for another look: the filter shows the new one until its copy is ready.
  shown?.remove();
  const hit = kept.get(key);
  if (hit && !hit.isConnected) {
    attach(picture, hit, key);
    return;
  }
  if (picture.__plotToneWant === key) return;
  if (img.complete && img.naturalWidth * img.naturalHeight > PICTURE_TONE_MAX_PX) return;
  picture.__plotToneWant = key;
  void toneInWorker(src, tone, levels)
    .then(async (png) => {
      if (!png) return;
      const copy = document.createElement("img");
      copy.className = PICTURE_TONE_CLASS;
      copy.dataset.key = key;
      copy.alt = "";
      copy.draggable = false;
      copy.setAttribute("aria-hidden", "true");
      copy.src = URL.createObjectURL(png);
      // Decoded before it shows, off the page's thread, so it never comes in blank.
      await copy.decode();
      remember(key, copy);
      // Still this picture in this look: show it. Otherwise it waits in `kept`.
      const wanted = img.isConnected && (img.getAttribute("src") ?? "") === src && img.dataset.tone === tone && (img.dataset.toneLevels ?? "0") === String(levels);
      if (wanted && !pictureToneOf(img)) attach(picture, copy, key);
    })
    .catch(() => undefined)
    .finally(() => {
      if (picture.__plotToneWant === key) picture.__plotToneWant = undefined;
    });
}
