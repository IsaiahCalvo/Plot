import { isJobMediaPath, type JobAttachment } from "./device.ts";
import { imageMime, imageSize } from "./image-size.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes } from "./underlay.ts";

/** The photos, videos and voice notes in a job file, on their way to a Device's kept media (`Device.jobAttachments`). */

export type WalkMedia = {
  readonly mediaId?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly file?: string;
  readonly capturedAt?: string;
  readonly caption?: string;
  readonly suiteId?: string;
  readonly source?: { readonly app?: string; readonly nativeId?: string; readonly version?: number };
};
type MediaOwner = { readonly suiteId?: string; readonly tag?: string; readonly mediaIds?: readonly string[] };
type WalkPhoto = { mimeType: string; bytesBase64: string; widthPx: number; heightPx: number; source: string; note: string };

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "");

/** What a piece of media is, by its kind, else by its file's ending. */
export function mediaSort(entry: Pick<JobAttachment, "kind" | "file">): "photo" | "video" | "voice note" | "file" {
  const kind = clean(entry.kind).toLowerCase(), file = clean(entry.file).toLowerCase();
  if (/^video/.test(kind)) return "video";
  if (/^(audio|voice)/.test(kind)) return "voice note";
  if (/^(photo|image)/.test(kind)) return "photo";
  if (/\.(mp4|mov|m4v|webm)$/.test(file)) return "video";
  if (/\.(m4a|mp3|wav|aac|ogg|oga|opus|caf)$/.test(file)) return "voice note";
  return /\.(jpe?g|png|webp|heic|heif|gif)$/.test(file) ? "photo" : "file";
}

/** "2 photos, 1 video and 1 voice note". */
export function mediaWords(list: readonly Pick<JobAttachment, "kind" | "file">[]): string {
  const parts = (["photo", "video", "voice note", "file"] as const).flatMap((sort) => {
    const n = list.filter((entry) => mediaSort(entry) === sort).length;
    return n ? [`${n} ${sort}${n === 1 ? "" : "s"}`] : [];
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "";
}

/** The ones a Device does not have yet: a new media id, and not the same file under another id. */
export function newMedia(kept: readonly JobAttachment[] | undefined, found: readonly JobAttachment[]): JobAttachment[] {
  const ids = new Set(kept?.map((entry) => entry.mediaId));
  const bytes = new Set(kept?.map((entry) => entry.bytesBase64).filter(Boolean));
  return found.filter((entry) => {
    if (ids.has(entry.mediaId) || (entry.bytesBase64 && bytes.has(entry.bytesBase64))) return false;
    ids.add(entry.mediaId);
    if (entry.bytesBase64) bytes.add(entry.bytesBase64);
    return true;
  });
}

/** What a file says of all its media: every id it lists, and the ids it left out. `out` is missing when the file doesn't say, and then a media id that is missing may only have been left out. */
export type MediaSaid = { readonly all: ReadonlySet<string>; readonly out?: ReadonlySet<string> };

export function mediaSaid(pkg: { readonly media?: readonly WalkMedia[]; readonly mediaLeftOut?: readonly unknown[] }): MediaSaid {
  return {
    all: new Set((pkg.media ?? []).map((one) => clean(one?.mediaId) || clean(one?.id)).filter(Boolean)),
    ...(Array.isArray(pkg.mediaLeftOut) ? { out: new Set(pkg.mediaLeftOut.map(clean).filter(Boolean)) } : {}),
  };
}

/**
 * What a walk took off a device since it last came (KAL-1055): media it had on it then, and now has on another device or
 * nowhere. `before` is what it last sent; a job from before Plot kept that only knows the ones that are on another device
 * now. `now` is what to remember of it: what the walk has, and what the file could only not say.
 */
export function mediaTakenOff(kept: readonly JobAttachment[], has: readonly string[], before: readonly string[] | undefined, said: MediaSaid): { off: JobAttachment[]; now: string[] } {
  const now = new Set(has);
  const last = before ?? kept.filter((entry) => entry.source?.app === "walkthru" && said.all.has(entry.mediaId)).map((entry) => entry.mediaId);
  const left = last.filter((id) => !now.has(id));
  const gone = new Set(left.filter((id) => said.all.has(id) || (said.out && !said.out.has(id))));
  return { off: kept.filter((entry) => gone.has(entry.mediaId)), now: [...now, ...left.filter((id) => !gone.has(id))] };
}

/**
 * The first JPEG or PNG among a Node's media, for the Device's Photo field. It came in kept on the
 * Device and went back out to Survey, but the Photo field said "Add photo" (#810). Its caption is the
 * photo's note.
 */
export function walkPhoto(found: readonly JobAttachment[]): WalkPhoto | null {
  for (const entry of found) {
    if (!entry.bytesBase64 || /^(video|audio)/i.test(entry.kind ?? "")) continue;
    // The header is near the front: a JPEG's size sits after its EXIF block, which is under 64 KB.
    // 96,000 is a multiple of 4, so the cut lands on a whole base64 group.
    let head: Uint8Array;
    try { head = decodeUnderlayBytes(entry.bytesBase64.slice(0, 96_000)); } catch { continue; }
    const mimeType = imageMime(head);
    let size = mimeType ? imageSize(head) : null;
    // A JPEG with a big ICC profile or XMP block puts its size past the cut: read the whole file then.
    if (mimeType && !size && entry.bytesBase64.length > 96_000) {
      try { size = imageSize(decodeUnderlayBytes(entry.bytesBase64)); } catch { size = null; }
    }
    if (!mimeType || !size || size.width <= 0 || size.height <= 0) continue;
    return { mimeType, bytesBase64: entry.bytesBase64, widthPx: size.width, heightPx: size.height, source: entry.file ?? "", note: (entry.caption ?? "").trim() };
  }
  return null;
}

/**
 * Each item's media with its bytes, by media id. What the file promises and doesn't hold goes in `notes`. Import a walk
 * and Import field changes both read it here, so a photo lands the same way from either.
 */
export function collectMedia(from: { readonly items: readonly MediaOwner[]; readonly media: readonly WalkMedia[]; readonly files: Readonly<Record<string, Uint8Array>> }, notes: string[]): Map<string, JobAttachment> {
  const attachments = new Map<string, JobAttachment>();
  const records = from.media.filter((rec): rec is WalkMedia => Boolean(rec && typeof rec === "object"));
  const recordById = new Map<string, WalkMedia>();
  for (const rec of records) {
    const id = clean(rec.mediaId) || clean(rec.id);
    if (id && !recordById.has(id)) recordById.set(id, rec);
  }
  const referencedBy = new Map<string, string[]>();
  for (const item of from.items) {
    const who = clean(item.tag) || clean(item.suiteId) || "a device";
    for (const rawId of item.mediaIds ?? []) {
      const id = clean(rawId);
      if (!id) continue;
      const list = referencedBy.get(id);
      if (list) list.push(who);
      else referencedBy.set(id, [who]);
    }
  }
  const hasFile = (filePath: string): boolean => Object.prototype.hasOwnProperty.call(from.files, filePath);

  const missingFiles: string[] = [];
  const missingRecords: string[] = [];
  const orphanRecords: string[] = [];
  for (const [id, owners] of referencedBy) {
    const rec = recordById.get(id);
    if (!rec) {
      missingRecords.push(`${id} (${owners[0]})`);
      continue;
    }
    const filePath = rec.file;
    if (filePath !== undefined && !isJobMediaPath(filePath)) {
      notes.push(`Media ${id} has an unsafe file path, so Plot left it out.`);
      continue;
    }
    if (filePath && !hasFile(filePath)) {
      missingFiles.push(`${filePath} (${owners[0]})`);
      continue;
    }
    const bytes = filePath ? from.files[filePath] : undefined;
    if (bytes?.length === 0) {
      notes.push(`${filePath} is empty, so Plot left it out.`);
      continue;
    }
    attachments.set(id, {
      mediaId: id, kind: rec.kind, capturedAt: rec.capturedAt, caption: rec.caption, source: rec.source,
      ...(filePath && bytes ? { file: filePath, bytesBase64: encodeUnderlayBytes(bytes) } : {}),
    });
  }
  for (const rec of records) {
    const id = clean(rec.mediaId) || clean(rec.id);
    if (id && referencedBy.has(id)) continue;
    const filePath = clean(rec.file);
    const label = id && filePath ? `${id} (${filePath})` : id || filePath || "unnamed media";
    orphanRecords.push(label);
    if (rec.file !== undefined && !isJobMediaPath(rec.file)) {
      notes.push(`Media ${id || "record"} has an unsafe file path, so Plot left it out.`);
    } else if (filePath && !hasFile(filePath)) {
      missingFiles.push(`${filePath} (${id || "orphan"})`);
    }
  }
  if (missingFiles.length > 0) {
    notes.push(`${missingFiles.length} ${missingFiles.length === 1 ? "media file is" : "media files are"} missing from this archive: ${missingFiles.join(", ")}.`);
  }
  if (missingRecords.length > 0) {
    notes.push(`${missingRecords.length} ${missingRecords.length === 1 ? "media reference has" : "media references have"} no media record in this archive: ${missingRecords.join(", ")}.`);
  }
  if (orphanRecords.length > 0) {
    notes.push(`${orphanRecords.length} orphan ${orphanRecords.length === 1 ? "media record is" : "media records are"} not linked to any item: ${orphanRecords.join(", ")}.`);
  }
  return attachments;
}
