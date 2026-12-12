import type { TypicalImage } from "../typicals.ts";

/**
 * A photo of an existing closet wall, traced by hand (KAL-499). On a renovation
 * EDC walks into a closet with electrical panels, an alarm panel and BMS gear
 * already on the wall and no drawing of it. He takes a photo square on, marks
 * two points a known distance apart (a 4 x 8 plywood sheet is 48 in wide, a
 * door 36 in), boxes what is already there, and Plot draws the wall to scale
 * with that gear hatched as existing and EDC's own boxes placed where they fit,
 * or says which do not fit.
 *
 * Everything is kept in photo pixels, so a new scale moves every box with it.
 * One photo per closet, kept on the job by the closet's key, beside the closet
 * choices (closet-choices.ts) and not inside them: the picture is large and the
 * choices store is read on every edit.
 *
 * The first cut asks him to box the gear himself. Finding panels on its own
 * (a segmentation model) is later work; boxing five panels by hand takes a
 * minute and is never wrong about what is a panel.
 */

export type WallPhotoBox = { readonly name: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Two points on the photo, pixels, and the inches between them on the wall. */
export type WallPhotoScale = { readonly ax: number; readonly ay: number; readonly bx: number; readonly by: number; readonly inches: number };

export type WallPhoto = {
  readonly closetKey: string;
  readonly image: TypicalImage;
  readonly scale?: WallPhotoScale;
  /** The wall EDC may use (the plywood), pixels. Missing: the whole photo. */
  readonly area?: Omit<WallPhotoBox, "name">;
  /** What is already on the wall, pixels. */
  readonly boxes: readonly WallPhotoBox[];
};

/** Clear wall kept around every box, inches: the 2 in Plot's own wall layouts leave between boxes. */
export const FIT_GAP = 2;
/** Most boxes one photo keeps. */
export const WALL_PHOTO_MAX_BOXES = 40;
export const WALL_PHOTO_NAME_MAX = 40;

const num = (value: unknown): number => (typeof value === "number" ? value : Number(value));
const finite = (value: unknown): value is number => Number.isFinite(num(value));

function imageOf(value: unknown): TypicalImage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const mimeType = raw.mimeType === "image/png" ? "image/png" : raw.mimeType === "image/jpeg" ? "image/jpeg" : null;
  const widthPx = num(raw.widthPx);
  const heightPx = num(raw.heightPx);
  if (!mimeType || typeof raw.bytesBase64 !== "string" || raw.bytesBase64 === "" || !(widthPx > 0) || !(heightPx > 0)) return null;
  return { kind: "image", mimeType, bytesBase64: raw.bytesBase64, widthPx: Math.round(widthPx), heightPx: Math.round(heightPx), source: typeof raw.source === "string" ? raw.source.slice(0, 200) : "" };
}

/** A rectangle on the photo, clipped to it; null when nothing of it is left. */
function rectOn(image: TypicalImage, value: unknown): { x: number; y: number; w: number; h: number } | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (![raw.x, raw.y, raw.w, raw.h].every(finite)) return null;
  // A box drawn right to left or bottom to top comes in with a negative size.
  let x = num(raw.x), y = num(raw.y), w = num(raw.w), h = num(raw.h);
  if (w < 0) { x += w; w = -w; }
  if (h < 0) { y += h; h = -h; }
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(image.widthPx, x + w), y1 = Math.min(image.heightPx, y + h);
  if (x1 - x0 < 1 || y1 - y0 < 1) return null;
  const r = (n: number) => Math.round(n * 10) / 10;
  return { x: r(x0), y: r(y0), w: r(x1 - x0), h: r(y1 - y0) };
}

export function cleanBoxName(value: unknown): string {
  const words = typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, WALL_PHOTO_NAME_MAX) : "";
  return words || "Existing panel";
}

function scaleOf(value: unknown): WallPhotoScale | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  if (![raw.ax, raw.ay, raw.bx, raw.by, raw.inches].every(finite)) return undefined;
  const scale = { ax: num(raw.ax), ay: num(raw.ay), bx: num(raw.bx), by: num(raw.by), inches: num(raw.inches) };
  // Two points on top of each other, or a length of nothing, give no scale.
  if (!(scale.inches > 0) || Math.hypot(scale.bx - scale.ax, scale.by - scale.ay) < 4) return undefined;
  return scale;
}

/** One photo as an action or a saved job gives it; null when it is not a picture Plot can keep. */
export function wallPhotoFrom(value: unknown): WallPhoto | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const image = imageOf(raw.image);
  if (!image || typeof raw.closetKey !== "string" || !raw.closetKey) return null;
  const scale = scaleOf(raw.scale);
  const area = rectOn(image, raw.area);
  const boxes = (Array.isArray(raw.boxes) ? raw.boxes : [])
    .flatMap((box): WallPhotoBox[] => {
      const rect = rectOn(image, box);
      return rect ? [{ name: cleanBoxName((box as Record<string, unknown>).name), ...rect }] : [];
    })
    .slice(0, WALL_PHOTO_MAX_BOXES);
  return { closetKey: raw.closetKey, image, ...(scale ? { scale } : {}), ...(area ? { area } : {}), boxes };
}

/** A saved job's wall photos: bad entries and a second photo of one closet are dropped. */
export function parseWallPhotos(value: unknown): { wallPhotos?: readonly WallPhoto[] } {
  if (!Array.isArray(value)) return {};
  const seen = new Set<string>();
  const out: WallPhoto[] = [];
  for (const entry of value) {
    const photo = wallPhotoFrom(entry);
    if (!photo || seen.has(photo.closetKey)) continue;
    seen.add(photo.closetKey);
    out.push(photo);
  }
  return out.length ? { wallPhotos: out } : {};
}

export function wallPhotoOf(host: { readonly wallPhotos?: readonly WallPhoto[] }, closetKey: string): WallPhoto | null {
  // By its exact key, else by the same words in any case and spacing, as the closet's choices are found.
  const norm = (id: string): string => id.trim().replace(/\s+/g, " ").toLowerCase();
  return host.wallPhotos?.find((photo) => photo.closetKey === closetKey) ?? host.wallPhotos?.find((photo) => norm(photo.closetKey) === norm(closetKey)) ?? null;
}

/** The job's wall photos with one closet's set, changed or (null) taken off. */
export function withWallPhoto(photos: readonly WallPhoto[] | undefined, closetKey: string, next: WallPhoto | null): readonly WallPhoto[] {
  const norm = (id: string): string => id.trim().replace(/\s+/g, " ").toLowerCase();
  const rest = (photos ?? []).filter((photo) => norm(photo.closetKey) !== norm(closetKey));
  return next ? [...rest, next] : rest;
}

/** Inches on the wall per photo pixel, or null before he sets a scale. */
export function inchesPerPx(photo: WallPhoto): number | null {
  const s = photo.scale;
  if (!s) return null;
  const px = Math.hypot(s.bx - s.ax, s.by - s.ay);
  return px > 0 ? s.inches / px : null;
}

export type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** The traced wall in inches, from the area's top-left: its size and the boxes on it. Null before a scale. */
export type TracedWall = { readonly wIn: number; readonly hIn: number; readonly boxes: readonly (Rect & { readonly name: string })[] };

export function tracedWall(photo: WallPhoto): TracedWall | null {
  const k = inchesPerPx(photo);
  if (!k) return null;
  const area = photo.area ?? { x: 0, y: 0, w: photo.image.widthPx, h: photo.image.heightPx };
  const inches = (n: number) => Math.round(n * k * 10) / 10;
  const boxes = photo.boxes.flatMap((box) => {
    // Only the part of a box on the wall he gave EDC counts.
    const x0 = Math.max(box.x, area.x), y0 = Math.max(box.y, area.y);
    const x1 = Math.min(box.x + box.w, area.x + area.w), y1 = Math.min(box.y + box.h, area.y + area.h);
    if (x1 <= x0 || y1 <= y0) return [];
    return [{ name: box.name, x: inches(x0 - area.x), y: inches(y0 - area.y), w: inches(x1 - x0), h: inches(y1 - y0) }];
  });
  return { wIn: inches(area.w), hIn: inches(area.h), boxes };
}

const overlaps = (a: Rect, b: Rect, gap: number): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

export type FitItem = { readonly id: string; readonly w: number; readonly h: number };
export type FitResult = { readonly placed: readonly (Rect & { readonly id: string })[]; readonly misfit: readonly string[] };

/**
 * EDC's boxes on the traced wall: the biggest first, each at the highest then
 * leftmost spot where it clears the wall's edge and every other box by
 * FIT_GAP, on a 1 in grid. A box with no spot is a misfit: it goes on another
 * wall, in another room or above the ceiling (decision 1).
 */
export function fitOnWall(wall: TracedWall, items: readonly FitItem[]): FitResult {
  const taken: Rect[] = wall.boxes.map((box) => ({ x: box.x, y: box.y, w: box.w, h: box.h }));
  const placed: (Rect & { id: string })[] = [];
  const misfit: string[] = [];
  const order = [...items].sort((a, b) => b.w * b.h - a.w * a.h || a.id.localeCompare(b.id));
  for (const item of order) {
    let spot: Rect | null = null;
    for (let y = FIT_GAP; !spot && y + item.h <= wall.hIn - FIT_GAP + 1e-9; y += 1) {
      for (let x = FIT_GAP; x + item.w <= wall.wIn - FIT_GAP + 1e-9; x += 1) {
        const here = { x, y, w: item.w, h: item.h };
        if (taken.some((box) => overlaps(here, box, FIT_GAP))) continue;
        spot = here;
        break;
      }
    }
    if (!spot) {
      misfit.push(item.id);
      continue;
    }
    taken.push(spot);
    placed.push({ id: item.id, ...spot });
  }
  // Back in the order they came, so the drawing and its key read as the list does.
  const at = new Map(items.map((item, index) => [item.id, index] as const));
  placed.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
  misfit.sort((a, b) => (at.get(a) ?? 0) - (at.get(b) ?? 0));
  return { placed, misfit };
}

/** Feet and inches as a wall dimension reads: 9'-4". */
export function feetInches(inches: number): string {
  const whole = Math.round(inches);
  const feet = Math.floor(whole / 12);
  return feet ? `${feet}'-${whole % 12}"` : `${whole}"`;
}
