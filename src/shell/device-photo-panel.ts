import type { Device } from "../document/device.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { PHOTO_MAX_PX, PHOTO_NOTE_MAX, photoOf } from "../document/photo-page/photos.ts";
import type { TypicalImage } from "../document/typicals.ts";
import { showStatus } from "./contracts.ts";
import { coverPictureFromFile } from "./front-picture-panel.ts";
import { icon } from "./icons.ts";
import { panelAction, ppKit } from "./selection-panel.ts";

/**
 * A Device's site photo on its right panel: the spot as it stood on the walk,
 * with a line on what to watch for there. One photo per Device; the photo
 * pages print them (photo-page/photo-sheets.ts). System Surveyor keeps a photo
 * on each element; Plot had only loose pictures placed on a Sheet.
 */

type Edit = { action: PlotAction; done: string };

const ACCEPT = ".png,.jpg,.jpeg,image/png,image/jpeg";
/** Above this a photo is saved again as a JPEG: eight to a page need no more. */
const KEEP_BYTES = 600_000;

const urls = new WeakMap<TypicalImage, string>();

/** The photo as a link the panel can show, made once per picture: the panel draws again on every edit. */
function thumbUrl(image: TypicalImage): string {
  const had = urls.get(image);
  if (had) return had;
  let url = `data:${image.mimeType};base64,${image.bytesBase64}`;
  try {
    const raw = atob(image.bytesBase64);
    const bytes = new Uint8Array(raw.length);
    for (let at = 0; at < raw.length; at += 1) bytes[at] = raw.charCodeAt(at);
    url = URL.createObjectURL(new Blob([bytes], { type: image.mimeType }));
  } catch {
    // The data link stands in.
  }
  urls.set(image, url);
  return url;
}

/** The Photo rows of one Device: the picture, the picker (the button itself), Remove, and the note. */
export function devicePhotoHtml(document: PlotDocument, device: Device): string {
  installPhotoFiles();
  const photo = photoOf(document, device.id);
  const off = ppKit.canEdit() ? "" : "disabled";
  const who = `data-device-id="${ppKit.esc(device.id)}"`;
  const words = photo ? "Replace photo" : "Add photo";
  const pick = `<label class="pp-btn fp-attach-file" data-device-photo tabindex="-1">${icon("image", 14)}${words}<input type="file" accept="${ACCEPT}" data-device-photo-file ${who} aria-label="${photo ? `Replace the photo of ${ppKit.esc(device.name)}` : `Add a site photo of ${ppKit.esc(device.name)}`}" ${off} /></label>`;
  const drop = photo ? `<button type="button" class="icon-btn fp-move" data-device-photo-drop ${who} aria-label="Take the photo off ${ppKit.esc(device.name)}" title="Take the photo off this Device" ${off}>${icon("x", 14)}</button>` : "";
  const thumb = photo ? `<img class="dp-thumb" src="${ppKit.esc(thumbUrl(photo.image))}" alt="Site photo of ${ppKit.esc(device.name)}" width="${photo.image.widthPx}" height="${photo.image.heightPx}" />` : "";
  const note = photo ? ppKit.row("Photo note", ppKit.input({ edit: "device-photo-note", value: photo.note, label: "Photo note", placeholder: "What to watch for here", data: `${who} maxlength="${PHOTO_NOTE_MAX}"` })) : "";
  return `${ppKit.row("Photo", `<div class="fp-cover-picture">${pick}${drop}</div>`)}${thumb}${note}<p class="pp-note is-warn fp-attach-why" data-photo-why hidden></p>`;
}

/** Remove the photo. */
export function devicePhotoClickAction(target: Element): Edit | null {
  const drop = target.closest<HTMLElement>("[data-device-photo-drop]");
  const deviceId = drop?.dataset.deviceId;
  return deviceId ? { action: { type: "setDevicePhoto", deviceId, image: null }, done: "The photo is off this Device. Its photo page follows" } : null;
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
  panelAction.peek()?.({ type: "setDevicePhoto", deviceId, image }, `${file.name} is this Device's photo. It prints on the Device Photos page`);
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
