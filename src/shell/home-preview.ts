import { createSlot } from "./store.ts";
import { icon } from "./icons.ts";
import { plotBuild } from "./build-id.ts";
import { keepPicture, readPictures, trimPictures, type KeptPicture } from "../sheet/set-picture-store.ts";

/**
 * Home's page pictures (KAL-907): Survey's Documents shows the picked file's
 * first page in the Preview pane, and a small copy of each file's page in its
 * row. Plot draws the job's first floor plan (or a job template's) the way it
 * prints, with no DRAFT mark, into one picture per file and save, and keeps
 * it for the session: the pane and the row show the same picture, so a file
 * is drawn once.
 *
 * main.ts provides the drawing (it owns the job reader and the printer); this
 * file only asks for pictures, keeps them, and puts them in their slots.
 *
 * Pictures are drawn one at a time. The pane's pick goes first; then the rows
 * near the part of the list in view (an IntersectionObserver), top to bottom.
 * A row scrolled away before its turn is dropped from the queue.
 */

export type PreviewSource =
  | { readonly kind: "plot"; readonly path: string; readonly savedAt?: string }
  | { readonly kind: "template"; readonly name: string; readonly savedAt?: string };

/** main.ts fills it: the picked file's page as a PNG. */
export const homePagePicture = createSlot<(source: PreviewSource) => Promise<Blob>>("homePagePicture");

export function previewKey(source: PreviewSource): string {
  return source.kind === "plot" ? `plot:${source.path}:${source.savedAt ?? ""}` : `template:${source.name}:${source.savedAt ?? ""}`;
}

const attr = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** The pane's picture slot. The pane fills it after paint, so the list never waits on a drawing. */
export function previewSlotHtml(source: PreviewSource, label: string): string {
  const ready = pictures.get(previewKey(source));
  const body = ready?.url
    ? `<img src="${attr(ready.url)}" alt="${attr(label)}" decoding="async" />`
    : ready?.failed
      ? `<span class="home-preview-note">Plot couldn't draw a preview of this one.</span>`
      : `<span class="home-preview-wait" aria-hidden="true"></span>`;
  return `<div class="home-preview-page" data-home-picture="${attr(JSON.stringify(source))}" data-home-picture-key="${attr(previewKey(source))}" aria-busy="${ready ? "false" : "true"}">${body}</div>`;
}

/**
 * A row's small copy of the same picture, in a box of its own size (Survey's
 * 54px thumbnail column), so nothing moves when it lands. Plain paper until
 * then; a file icon where it can't be drawn.
 */
export function rowThumbHtml(source: PreviewSource): string {
  const ready = pictures.get(previewKey(source));
  const body = ready?.url ? `<img src="${attr(ready.url)}" alt="" decoding="async" />` : ready?.failed ? icon("file", 16) : "";
  return `<span class="landing-row-ic home-thumb${ready?.failed ? " is-icon" : ""}" data-home-thumb="${attr(JSON.stringify(source))}" data-home-thumb-key="${attr(previewKey(source))}" aria-hidden="true">${body}</span>`;
}

/** The same reserved box holding a file (or warning) icon: a damaged file, or one on another computer. */
export function rowIconThumbHtml(glyph: "file" | "warn" | "sFolder"): string {
  return `<span class="landing-row-ic home-thumb is-icon" aria-hidden="true">${icon(glyph, 16)}</span>`;
}

/** `old`: kept from a visit with another build of Plot. Good enough in a row; the pane draws it again. */
type Picture = { url?: string; failed?: boolean; old?: boolean };
type Job = { readonly key: string; readonly source: PreviewSource };
const pictures = new Map<string, Picture>();
/** The pane's newest pick; a pick passed over while another drew is dropped (it draws when picked again). */
let paneWanted: Job | null = null;
/** Rows near the view, in the order they came into it. */
const rowsWanted = new Map<string, PreviewSource>();
let working = false;

/**
 * The pictures of earlier visits, beside the whole set's (set-picture-store.ts), so Home shows them at once. Each one
 * drawn holds the page still for 150 ms, and a start drew every row in view again (KAL-1016). Sign out drops them all.
 */
const KEPT_JOB = "home";
let kept: Promise<Map<string, KeptPicture>> | null = null;
const keptId = (source: PreviewSource): string => (source.kind === "plot" ? `plot:${source.path}` : `template:${source.name}`);

async function fromBefore(source: PreviewSource): Promise<Picture | null> {
  if (!source.savedAt) return null;
  kept ??= readPictures(KEPT_JOB).then((all) => new Map(all.map((one) => [one.sheetId, one])));
  const one = (await kept).get(keptId(source));
  if (!one?.mark.startsWith(`${source.savedAt}|`)) return null;
  return { url: URL.createObjectURL(one.file), old: one.mark !== `${source.savedAt}|${plotBuild()}` };
}

function keep(source: PreviewSource, file: Blob): void {
  if (!source.savedAt) return;
  void keepPicture(KEPT_JOB, { sheetId: keptId(source), mark: `${source.savedAt}|${plotBuild()}`, file }).then(() => trimPictures(KEPT_JOB, KEPT_MOST));
}

const KEPT_MOST = 300;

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
  for (const slot of document.querySelectorAll<HTMLElement>(`[data-home-thumb-key="${CSS.escape(key)}"]`)) {
    if (picture?.url) {
      const img = document.createElement("img");
      img.src = picture.url;
      img.alt = "";
      img.decoding = "async";
      slot.replaceChildren(img);
      slot.classList.remove("is-icon");
    } else {
      slot.innerHTML = icon("file", 16);
      slot.classList.add("is-icon");
    }
  }
}

/** Is a slot for this picture still on the page? A job opened over Home stops the queue. */
function shown(attribute: string, key: string): boolean {
  return typeof document === "undefined" || document.querySelector(`[${attribute}="${CSS.escape(key)}"]`) !== null;
}

function nextJob(): Job | null {
  const pane = paneWanted && pictures.get(paneWanted.key);
  if (paneWanted && (!pane || pane.old) && shown("data-home-picture-key", paneWanted.key)) return paneWanted;
  paneWanted = null;
  for (const [key, source] of rowsWanted) {
    if (!pictures.has(key) && shown("data-home-thumb-key", key)) return { key, source };
    rowsWanted.delete(key);
  }
  return null;
}

/** Draws the queue one picture at a time; the pane's pick is looked at again before each one. */
async function work(): Promise<void> {
  if (working) return;
  working = true;
  try {
    for (let job = nextJob(); job; job = nextJob()) {
      const draw = homePagePicture.peek();
      const before = pictures.has(job.key) ? null : await fromBefore(job.source);
      if (before) {
        pictures.set(job.key, before);
        rowsWanted.delete(job.key);
        paint(job.key);
        continue;
      }
      if (!draw) {
        pictures.set(job.key, { failed: true });
      } else {
        try {
          const blob = await draw(job.source);
          pictures.set(job.key, { url: URL.createObjectURL(blob) });
          keep(job.source, blob);
        } catch {
          // One kept from before stays: it is right but for how today's Plot draws it.
          pictures.set(job.key, pictures.get(job.key)?.url ? { url: pictures.get(job.key)!.url! } : { failed: true });
        }
      }
      rowsWanted.delete(job.key);
      if (paneWanted?.key === job.key) paneWanted = null;
      paint(job.key);
    }
  } finally {
    working = false;
  }
}

function sourceOf(raw: string | undefined): PreviewSource | null {
  try {
    return JSON.parse(raw ?? "") as PreviewSource;
  } catch {
    return null;
  }
}

let rowObserver: IntersectionObserver | null = null;
let observedRoot: Element | null | undefined;

/** The list that scrolls the rows (the ledger, or a project's file list); the window where the page itself scrolls (phones). */
function scrollRootOf(slot: Element): Element | null {
  const list = slot.closest(".home-ledger-list, .home-detail");
  if (!list || typeof getComputedStyle !== "function") return null;
  const overflow = getComputedStyle(list).overflowY;
  return overflow === "auto" || overflow === "scroll" ? list : null;
}

function watchRows(root: ParentNode): void {
  const slots = [...root.querySelectorAll<HTMLElement>("[data-home-thumb]")].filter((slot) => !pictures.has(slot.dataset.homeThumbKey ?? ""));
  if (slots.length === 0 || typeof IntersectionObserver === "undefined") return;
  const scrollRoot = scrollRootOf(slots[0]!);
  if (!rowObserver || observedRoot !== scrollRoot || (scrollRoot && !scrollRoot.isConnected)) {
    rowObserver?.disconnect();
    rowsWanted.clear();
    observedRoot = scrollRoot;
    rowObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const slot = entry.target as HTMLElement;
        const key = slot.dataset.homeThumbKey ?? "";
        if (!key) continue;
        if (!slot.isConnected) {
          // Drawn again since (a pick or a search): the new row reports for itself.
          rowObserver?.unobserve(slot);
          continue;
        }
        if (!entry.isIntersecting) {
          rowsWanted.delete(key);
          continue;
        }
        if (pictures.has(key)) {
          rowObserver?.unobserve(slot);
          continue;
        }
        const source = sourceOf(slot.dataset.homeThumb);
        if (source) rowsWanted.set(key, source);
      }
      void work();
    }, { root: scrollRoot, rootMargin: "200px 0px" });
  }
  for (const slot of slots) rowObserver.observe(slot);
}

/** Ask for the pane's picture under `root`, and the rows' pictures as they come near the view. */
export function fillHomePreviews(root: ParentNode): void {
  const panes = root.querySelectorAll<HTMLElement>("[data-home-picture]");
  // The whole page drawn again with no pane in it: a pick still queued is no longer wanted.
  if (panes.length === 0 && typeof Document !== "undefined" && root instanceof Document) paneWanted = null;
  for (const slot of panes) {
    const key = slot.dataset.homePictureKey ?? "";
    if (!key || (pictures.has(key) && !pictures.get(key)!.old)) continue;
    const source = sourceOf(slot.dataset.homePicture);
    if (!source) continue;
    paneWanted = { key, source };
  }
  watchRows(root);
  void work();
}

/** Tests only. */
export function forgetHomePreviews(): void {
  for (const picture of pictures.values()) if (picture.url) URL.revokeObjectURL(picture.url);
  pictures.clear();
  rowsWanted.clear();
  rowObserver?.disconnect();
  rowObserver = null;
  observedRoot = undefined;
  kept = null;
  paneWanted = null;
  working = false;
}
