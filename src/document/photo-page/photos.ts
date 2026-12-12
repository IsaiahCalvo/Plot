import type { Device } from "../device.ts";
import type { TypicalImage } from "../typicals.ts";
import type { PhotoTurn } from "../front-layout-kit.ts";

/**
 * A photo of where a Device goes, taken on the site walk: one per Device, kept
 * on the job and not on the Device, so a copied Device does not take the
 * photo of another spot with it. The photo pages print them (photo-sheets.ts).
 * System Surveyor keeps a photo on each element and prints it in its report;
 * Schneider's SE-011 set has no photo page.
 */
export type DevicePhoto = {
  readonly deviceId: string;
  readonly image: TypicalImage;
  /** What the photo shows, or what to watch for there: "Mount left of the conduit". */
  readonly note: string;
  /** Degrees clockwise it prints turned: a phone photo stored on its side (Denville, hub job 156 gap 3). */
  readonly turn?: PhotoTurn;
};

export function photoTurnOf(value: unknown): PhotoTurn | undefined {
  const n = Number(value);
  return n === 90 || n === 180 || n === 270 ? n : undefined;
}

export const PHOTO_NOTE_MAX = 160;
/** A photo's longest side as Plot keeps it: enough for a quarter of an 11x17 page at 300 dpi. */
export const PHOTO_MAX_PX = 1600;

type PhotoHost = { readonly photos?: readonly DevicePhoto[]; readonly devices: readonly Device[] };

export function photoOf(host: Pick<PhotoHost, "photos">, deviceId: string): DevicePhoto | null {
  return host.photos?.find((photo) => photo.deviceId === deviceId) ?? null;
}

/** The photos whose Device is still on the job, in the order the pages print them. */
export function livePhotos(host: PhotoHost): { photo: DevicePhoto; device: Device }[] {
  if (!host.photos?.length) return [];
  const byId = new Map(host.devices.map((device) => [device.id, device] as const));
  return host.photos
    .flatMap((photo) => {
      const device = byId.get(photo.deviceId);
      return device ? [{ photo, device }] : [];
    })
    .sort((a, b) => sheetOf(a.device).localeCompare(sheetOf(b.device), undefined, { numeric: true }) || a.device.name.localeCompare(b.device.name, undefined, { numeric: true }));
}

function sheetOf(device: Device): string {
  return device.placement.kind === "placed" ? device.placement.sheetId : "~";
}

function imageOf(value: unknown): TypicalImage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const mimeType = raw.mimeType === "image/png" ? "image/png" : raw.mimeType === "image/jpeg" ? "image/jpeg" : null;
  const widthPx = Number(raw.widthPx);
  const heightPx = Number(raw.heightPx);
  if (!mimeType || typeof raw.bytesBase64 !== "string" || raw.bytesBase64 === "" || !(widthPx > 0) || !(heightPx > 0)) return null;
  return { kind: "image", mimeType, bytesBase64: raw.bytesBase64, widthPx: Math.round(widthPx), heightPx: Math.round(heightPx), source: typeof raw.source === "string" ? raw.source.slice(0, 200) : "" };
}

export function cleanNote(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, PHOTO_NOTE_MAX) : "";
}

/** One photo as an action or a saved job gives it; null when it is not a picture Plot can print. */
export function photoFrom(deviceId: string, image: unknown, note: unknown, turn?: unknown): DevicePhoto | null {
  const read = imageOf(image);
  const turned = photoTurnOf(turn);
  return read && deviceId ? { deviceId, image: read, note: cleanNote(note), ...(turned ? { turn: turned } : {}) } : null;
}

/** A saved job's photos: bad entries and second photos of one Device are dropped. */
export function parsePhotos(value: unknown): { photos?: readonly DevicePhoto[] } {
  if (!Array.isArray(value)) return {};
  const seen = new Set<string>();
  const photos: DevicePhoto[] = [];
  for (const entry of value) {
    const raw = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : null;
    const photo = raw && typeof raw.deviceId === "string" ? photoFrom(raw.deviceId, raw.image, raw.note, raw.turn) : null;
    if (!photo || seen.has(photo.deviceId)) continue;
    seen.add(photo.deviceId);
    photos.push(photo);
  }
  return photos.length ? { photos } : {};
}

/** The job's photos with one Device's set, changed or (null) taken off. The same list when nothing changed. */
export function withPhoto(photos: readonly DevicePhoto[] | undefined, deviceId: string, next: DevicePhoto | null): readonly DevicePhoto[] {
  const list = photos ?? [];
  const at = list.findIndex((photo) => photo.deviceId === deviceId);
  if (!next) return at < 0 ? list : list.filter((_, index) => index !== at);
  return at < 0 ? [...list, next] : list.map((photo, index) => (index === at ? next : photo));
}
