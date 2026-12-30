import type { Device, JobAttachment } from "../document/device.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { PHOTO_MAX_PX, PHOTO_NOTE_MAX, photoOf } from "../document/photo-page/photos.ts";
import type { TypicalImage } from "../document/typicals.ts";
import { mediaSort } from "../document/walk-media.ts";
import { showStatus } from "./contracts.ts";
import { coverPictureFromFile } from "./front-picture-panel.ts";
import { PHOTO_ACCEPT } from "./photo-file.ts";
import { icon } from "./icons.ts";
import { panelAction, ppKit } from "./selection-panel.ts";

/**
 * A Device's site photo on its right panel: the spot as it stood on the walk,
 * with a line on what to watch for there. One photo per Device; the photo
 * pages print them (photo-page/photo-sheets.ts). System Surveyor keeps a photo
 * on each element; Plot had only loose pictures placed on a Sheet. Under it,
 * the other photos, and the voice notes and videos that came with the Device, to play (KAL-1005).
 */

type Edit = { action: PlotAction; done: string };

const ACCEPT = PHOTO_ACCEPT;
/** Above this a photo is saved again as a JPEG: eight to a page need no more. */
const KEEP_BYTES = 600_000;

const urls = new WeakMap<TypicalImage | JobAttachment, string>();

/** The photo as a link the panel can show, made once per picture: the panel draws again on every edit. */
function thumbUrl(image: TypicalImage): string {
  return keptUrl(image, image.mimeType, image.bytesBase64);
}

function keptUrl(of: TypicalImage | JobAttachment, mimeType: string, bytesBase64: string): string {
  const had = urls.get(of);
  if (had) return had;
  let url = `data:${mimeType};base64,${bytesBase64}`;
  try {
    const raw = atob(bytesBase64);
    const bytes = new Uint8Array(raw.length);
    for (let at = 0; at < raw.length; at += 1) bytes[at] = raw.charCodeAt(at);
    url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  } catch {
    // The data link stands in.
  }
  urls.set(of, url);
  return url;
}

/** What the browser is told a recording is. An iPhone's .mov plays as MP4, the same box inside. */
const PLAYS_AS: Readonly<Record<string, string>> = { m4a: "mp4", mp4: "mp4", m4v: "mp4", mov: "mp4", webm: "webm", mp3: "mpeg", wav: "wav", aac: "aac", ogg: "ogg", oga: "ogg", opus: "ogg" };

/** The voice notes and videos the walk or the field took at this Device: they were in the job, and nowhere on screen. */
function recordingsHtml(device: Device): string {
  return (device.jobAttachments ?? []).map((entry) => {
    const sort = mediaSort(entry);
    if (!entry.bytesBase64 || (sort !== "video" && sort !== "voice note")) return "";
    const tag = sort === "video" ? "video" : "audio";
    const ending = entry.file?.split(".").pop()?.toLowerCase() ?? "";
    const word = sort === "video" ? "Video" : "Voice note";
    const src = keptUrl(entry, `${tag}/${PLAYS_AS[ending] ?? "mp4"}`, entry.bytesBase64);
    const caption = entry.caption?.trim();
    return `<figure class="dp-media"><figcaption>${word}${caption ? `: ${ppKit.esc(caption)}` : ""}</figcaption><${tag} controls preload="metadata" src="${ppKit.esc(src)}" aria-label="${word} of ${ppKit.esc(device.name)}"></${tag}></figure>`;
  }).join("");
}

const SHOWS_AS: Readonly<Record<string, string>> = { jpg: "jpeg", jpeg: "jpeg", png: "png", webp: "webp", gif: "gif", avif: "avif", bmp: "bmp" };

/** The other photos that came with the Device. One prints; these were kept in the job, and nowhere on screen (KAL-1055). */
function morePhotosHtml(device: Device, printed: string | undefined): string {
  return (device.jobAttachments ?? []).map((entry) => {
    const type = SHOWS_AS[entry.file?.split(".").pop()?.toLowerCase() ?? ""];
    if (!entry.bytesBase64 || !type || mediaSort(entry) !== "photo" || entry.bytesBase64 === printed) return "";
    const caption = entry.caption?.trim();
    return `<figure class="dp-media"><img src="${ppKit.esc(keptUrl(entry, `image/${type}`, entry.bytesBase64))}" alt="Another photo of ${ppKit.esc(device.name)}" />${caption ? `<figcaption>${ppKit.esc(caption)}</figcaption>` : ""}</figure>`;
  }).join("");
}

/** The Photo rows of one Device: the picture, the picker (the button itself), Remove, and the note. */
export function devicePhotoHtml(document: PlotDocument, device: Device): string {
  installPhotoFiles();
  const photo = photoOf(document, device.id);
  const off = ppKit.canEdit() ? "" : "disabled";
  const who = `data-device-id="${ppKit.esc(device.id)}"`;
  const words = photo ? "Replace photo" : "Add photo";
  const pick = `<label class="pp-btn fp-attach-file" data-device-photo tabindex="-1">${icon("image", 14)}${words}<input type="file" accept="${ACCEPT}" data-device-photo-file ${who} aria-label="${photo ? `Replace the photo of ${ppKit.esc(device.name)}` : `Add a site photo of ${ppKit.esc(device.name)}`}" ${off} /></label>`;
  const drop = photo ? `<button type="button" class="icon-btn fp-move" data-device-photo-drop ${who} aria-label="Take the photo off ${ppKit.esc(device.name)}" title="Take the photo off this Block" ${off}>${icon("x", 14)}</button>` : "";
  const thumb = photo ? `<img class="dp-thumb" src="${ppKit.esc(thumbUrl(photo.image))}" alt="Site photo of ${ppKit.esc(device.name)}" width="${photo.image.widthPx}" height="${photo.image.heightPx}" />` : "";
  const note = photo ? ppKit.row("Photo note", ppKit.input({ edit: "device-photo-note", value: photo.note, label: "Photo note", placeholder: "What to watch for here", data: `${who} maxlength="${PHOTO_NOTE_MAX}"` })) : "";
  return `${ppKit.row("Photo", `<div class="fp-cover-picture">${pick}${drop}</div>`)}${thumb}${note}${morePhotosHtml(device, photo?.image.bytesBase64)}${recordingsHtml(device)}<p class="pp-note is-warn fp-attach-why" data-photo-why hidden></p>`;
}

/** Remove the photo. */
export function devicePhotoClickAction(target: Element): Edit | null {
  const drop = target.closest<HTMLElement>("[data-device-photo-drop]");
  const deviceId = drop?.dataset.deviceId;
  return deviceId ? { action: { type: "setDevicePhoto", deviceId, image: null }, done: "The photo is off this Block. Its photo page follows" } : null;
}

/** The note typed under the photo. */
export function devicePhotoFieldAction(field: HTMLInputElement | HTMLTextAreaElement): Edit | null {
  const deviceId = field.dataset.deviceId;
  if (field.dataset.ppEdit !== "device-photo-note" || !deviceId) return null;
  return { action: { type: "setDevicePhotoNote", deviceId, note: field.value }, done: field.value.trim() ? "Photo note saved" : "Photo note cleared" };
}

/** A file he picked goes on the Device, or `refused` hears why not. */
export async function putDevicePhoto(deviceId: string, file: File, refused: (why: string) => void = (why) => showStatus.peek()?.(why, "error")): Promise<void> {
  const picture = await coverPictureFromFile(file, { maxSidePx: PHOTO_MAX_PX, keepBytes: KEEP_BYTES });
  if (typeof picture === "string") {
    refused(picture.replace("picture", "photo"));
    return;
  }
  const { kind: _kind, ...image } = picture;
  panelAction.peek()?.({ type: "setDevicePhoto", deviceId, image }, `${file.name} is this Block's photo. It prints on the Block Photos Page`);
}

/** Once: a picked photo goes on its Device, or the row says why not. */
function installPhotoFiles(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotDevicePhotoFiles) return;
  marks.__plotDevicePhotoFiles = true;
  window.document.addEventListener("change", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || field.dataset.devicePhotoFile === undefined) return;
    const picked = field.files?.[0];
    const deviceId = field.dataset.deviceId;
    if (!picked || !deviceId) return;
    const why = field.closest(".pp-section, .pp-body, [data-rail-window-pop]")?.querySelector<HTMLElement>("[data-photo-why]");
    const refused = why
      ? (words: string): void => {
          why.textContent = words;
          why.hidden = false;
        }
      : undefined;
    void putDevicePhoto(deviceId, picked, refused).then(() => {
      field.value = "";
    });
  });
}
