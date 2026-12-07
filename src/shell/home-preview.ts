import { createSlot } from "./store.ts";

/**
 * Home's Preview pane picture (KAL-907): Survey's Documents shows the picked
 * file's first page beside the list. Plot draws the job's first floor plan
 * (or a job template's) the way it prints, with no DRAFT mark, into a small
 * picture, once per file and save, and keeps it for the session.
 *
 * main.ts provides the drawing (it owns the job reader and the printer); this
 * file only asks for pictures, keeps them, and puts them in the pane.
 */

export type PreviewSource =
  | { readonly kind: "plot"; readonly path: string; readonly savedAt?: string }
  | { readonly kind: "template"; readonly name: string; readonly savedAt?: string };

/** main.ts fills it: the picked file's page as a PNG. */
export const homePagePicture = createSlot<(source: PreviewSource) => Promise<Blob>>("homePagePicture");

export function previewKey(source: PreviewSource): string {
  return source.kind === "plot" ? `plot:${source.path}:${source.savedAt ?? ""}` : `template:${source.name}:${source.savedAt ?? ""}`;
}

/** The pane's picture slot. The pane fills it after paint, so the list never waits on a drawing. */
export function previewSlotHtml(source: PreviewSource, label: string): string {
  const attr = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const ready = pictures.get(previewKey(source));
  const body = ready?.url
    ? `<img src="${attr(ready.url)}" alt="${attr(label)}" decoding="async" />`
    : ready?.failed
      ? `<span class="home-preview-note">Plot couldn't draw a preview of this one.</span>`
      : `<span class="home-preview-wait" aria-hidden="true"></span>`;
  return `<div class="home-preview-page" data-home-picture="${attr(JSON.stringify(source))}" data-home-picture-key="${attr(previewKey(source))}" aria-busy="${ready ? "false" : "true"}">${body}</div>`;
}

type Picture = { url?: string; failed?: boolean };
const pictures = new Map<string, Picture>();
const running = new Map<string, Promise<void>>();
/** One drawing at a time: a fast run of picks queues behind the one being drawn, and only the newest pick is drawn next. */
let chain: Promise<void> = Promise.resolve();
let wanted = "";

function paint(key: string): void {
  if (typeof document === "undefined") return;
  const picture = pictures.get(key);
  for (const slot of document.querySelectorAll<HTMLElement>(`[data-home-picture-key="${CSS.escape(key)}"]`)) {
    const label = slot.closest("[data-home-preview]")?.getAttribute("aria-label") ?? "";
    slot.setAttribute("aria-busy", "false");
    if (picture?.url) {
      const img = document.createElement("img");
      img.src = picture.url;
      img.alt = label;
      img.decoding = "async";
      slot.replaceChildren(img);
    } else {
      const note = document.createElement("span");
      note.className = "home-preview-note";
      note.textContent = "Plot couldn't draw a preview of this one.";
      slot.replaceChildren(note);
    }
  }
}

/** Ask for the picture of every empty slot under `root` (the pane holds one). */
export function fillHomePreviews(root: ParentNode): void {
  const draw = homePagePicture.peek();
  for (const slot of root.querySelectorAll<HTMLElement>("[data-home-picture]")) {
    const key = slot.dataset.homePictureKey ?? "";
    if (!key || pictures.has(key)) continue;
    let source: PreviewSource;
    try {
      source = JSON.parse(slot.dataset.homePicture ?? "") as PreviewSource;
    } catch {
      continue;
    }
    if (!draw) {
      pictures.set(key, { failed: true });
      paint(key);
      continue;
    }
    wanted = key;
    if (running.has(key)) continue;
    const job = (chain = chain.then(async () => {
      // A pick that was passed over while another drew is skipped; it draws when picked again.
      if (wanted !== key) return;
      try {
        const blob = await draw(source);
        pictures.set(key, { url: URL.createObjectURL(blob) });
      } catch {
        pictures.set(key, { failed: true });
      }
      paint(key);
    }).finally(() => running.delete(key)));
    running.set(key, job);
  }
}

/** Tests only. */
export function forgetHomePreviews(): void {
  for (const picture of pictures.values()) if (picture.url) URL.revokeObjectURL(picture.url);
  pictures.clear();
  running.clear();
  chain = Promise.resolve();
  wanted = "";
}
