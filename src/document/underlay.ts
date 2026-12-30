import { LAYER_UNDERLAY } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import { clampUnderlayLevels, isUnderlayTone, suggestUnderlayTone, type UnderlayDisplay, type UnderlayTone } from "./underlay-display.ts";
import type { ScanClean } from "./scan-clean.ts";
import type { UnderlayTrace } from "./trace.ts";
import { normalizeClip, type UnderlayClip } from "./underlay-clip.ts";

/** pdf.js `AnnotationMode.DISABLE`. Kept here so Node tests never load pdf.js. */
export const UNDERLAY_PDF_ANNOTATION_MODE = 0;

export const UNDERLAY_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/bmp",
  "image/x-ms-bmp",
] as const;

export const UNDERLAY_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"] as const;

export type UnderlayKind = "pdf" | "image";

export type UnderlaySourceUnit = "px" | "pdfUser";

export type UnderlaySource = {
  readonly kind: UnderlayKind;
  readonly fileName: string;
  readonly mimeType: string;
  readonly bytesBase64: string;
  readonly page: number;
  readonly pageCount: number;
  readonly width: number;
  readonly height: number;
  readonly unit: UnderlaySourceUnit;
  /**
   * The scale its architect printed on the page ("1/4" = 1'-0""), physical
   * inches per real inch, read off the PDF's words when it was placed. Missing
   * when the page states none. Issue checks the Drawing Scale against it (bughunt 35).
   */
  readonly printed?: number;
  /**
   * Clean scan (scan-clean.ts), picture plans only: the picture as it came in, kept beside the cleaned one in
   * `bytesBase64` so the cleaning can be set again or taken off with nothing lost. Missing on a plan never cleaned.
   */
  readonly asScanned?: { readonly mimeType: string; readonly bytesBase64: string };
  /** What Clean scan was set to, when `asScanned` is there. */
  readonly clean?: ScanClean;
  /**
   * How far Rotate plan has turned this page from the file it came in, clockwise. The next issue of the plan comes
   * the architect's way up, so Replace floor plan turns it the same (turn-plan.ts `turnLikeOld`). Missing: not turned.
   */
  readonly turned?: PlanTurned;
  /** Set by Turn plan (level-plan.ts), which draws the plan on a new page: where the page it came from sits on this one. */
  readonly levelled?: PlanLevelled;
};

export type PlanTurned = 90 | 180 | 270;

/**
 * `deg`: the free turns so far, clockwise, on top of `turned`. `width` and `height`: the page as it came, before any turn,
 * in this page's units. `u` and `v`: its middle on this page, 0 to 1 from the top left, and past them when it was cropped.
 */
export type PlanLevelled = { readonly deg: number; readonly width: number; readonly height: number; readonly u: number; readonly v: number };

/** What a saved job says of it. */
export function planLevelledOf(value: unknown): { levelled?: PlanLevelled } {
  const { deg, width, height, u, v } = (value && typeof value === "object" ? value : {}) as Record<string, number>;
  return [deg, width, height, u, v].every(Number.isFinite) && width! > 0 && height! > 0 ? { levelled: { deg: deg!, width: width!, height: height!, u: u!, v: v! } } : {};
}

/** The plan's page as it came, before Rotate plan and Turn plan: its size in this page's units, its middle on this page, and how far it is turned. */
export function pageAsItCame(source: UnderlaySource): PlanLevelled {
  const { turned = 0, levelled, width, height } = source;
  const onSide = turned === 90 || turned === 270;
  const page = levelled ?? { deg: 0, width: onSide ? height : width, height: onSide ? width : height, u: 0.5, v: 0.5 };
  return { ...page, deg: (((page.deg + turned) % 360) + 360) % 360 };
}

export function planTurnedOf(value: unknown): { turned?: PlanTurned } {
  return value === 90 || value === 180 || value === 270 ? { turned: value } : {};
}

export type UnderlayPlacement = {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

export type ScaleUv = {
  readonly u: number;
  readonly v: number;
};

export type UnderlayPageScale = {
  readonly page: number;
  readonly label: string;
  readonly paperInPerWorldIn: number;
  readonly worldInches: number;
  readonly a: ScaleUv;
  readonly b: ScaleUv;
  /** Measured off two points on this very Sheet, not carried from another Sheet of the page (hub jobs 163, 164). */
  readonly own?: true;
};

export type Underlay = {
  readonly source: UnderlaySource;
  readonly placement: UnderlayPlacement;
  readonly pageScales: readonly UnderlayPageScale[];
  readonly layerId: string;
  /** Faded or Color, and opacity. Missing means Faded, as every v1 job was. */
  readonly display?: UnderlayDisplay;
  /** The traced building's axis and whether the photo prints (trace.ts). Missing means neither. */
  readonly trace?: UnderlayTrace;
  /** Crop plan (AutoCAD's XCLIP): the part of the page that shows, in the page's units. Missing shows it all. */
  readonly clip?: UnderlayClip;
  /** Plan layers switched off on this Page, by the names the PDF gives them (plan-layers.ts). Missing: all as the file has them. */
  readonly layersOff?: readonly string[];
};


export type PlaceUnderlayInput = {
  readonly fileName: string;
  readonly mimeType: string;
  readonly bytesBase64: string;
  readonly page?: number;
  readonly pageCount?: number;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  /** The tone the picker suggested from the pixels; missing picks by kind. */
  readonly tone?: UnderlayTone;
  /** The plan's measured line tone (underlay-display.ts `measureLineTone`); none, the plain fade. */
  readonly levels?: number;
  /** False when placed without measuring its pixels (walk import), so opening or settling measures Contrast once. */
  readonly measured?: boolean;
  /** Replacing an Underlay with a page of another size: keep the old Drawing Scale. */
  readonly keepScale?: boolean;
  /** A new version of the plan (a walk sent again): it fills the old one's box, so everything on it keeps its spot and the scale holds. */
  readonly keepBox?: boolean;
  /**
   * Place the page at a standard scale, off the scale its architect printed on
   * it (`native`, paper in per real in). Missing fits the page to the Viewport.
   * `perIn` is the page's units to its paper inch: 72 for a PDF, the scan's pixels per inch for a picture.
   */
  readonly placeAt?: { readonly native: number; readonly target: number; readonly label: string; readonly perIn?: number };
  /** The scale printed on the page, physical inches per real inch, even when he fits the page instead. */
  readonly printed?: number;
  /** Crop plan: show only this part of the page (page units, top left). Fit and placeAt then size this part. */
  readonly clip?: UnderlayClip;
  /** The page was turned to stand as the plan it replaces does (turn-plan.ts). */
  readonly turned?: PlanTurned;
};

export function emptyUnderlay(): null {
  return null;
}

export function classifyUnderlay(input: { fileName: string; mimeType: string }): UnderlayKind {
  const mime = input.mimeType.trim().toLowerCase();
  const name = input.fileName.trim().toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return "pdf";
  }
  if (
    (UNDERLAY_IMAGE_MIME_TYPES as readonly string[]).includes(mime) ||
    UNDERLAY_IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext))
  ) {
    return "image";
  }
  // Name the file, and list what the drop card lists: PDF, DXF or picture (KAL-798).
  const shown = input.fileName.trim().split(/[\\/]/).pop() || "That file";
  throw new Error(`${shown} isn't a floor plan Plot can place. Use a PDF, a DXF, or a still image such as JPEG or PNG.`);
}

/**
 * Bounded LRU cache for decoded multi-KB base64 plan/image bytes.
 * Opening a job, switching sheets, measuring contrast, reading rooms, and
 * printing all decode the same underlay `bytesBase64`; returning a `.slice()`
 * from the cache avoids repeating base64 decoding while keeping the cached
 * buffer safe from `pdf.js` Worker ArrayBuffer transfers.
 */
const DECODE_CACHE_MIN_CHARS = 1024;
const DECODE_CACHE_MAX_ENTRIES = 8;
const DECODE_CACHE_MAX_BYTES = 64 * 1024 * 1024;
type CachedDecode = { readonly bytes: Uint8Array; readonly canonical: boolean };
const decodeCache = new Map<string, CachedDecode>();
let decodeCacheBytes = 0;

function cacheDecodedBytes(key: string, bytes: Uint8Array, canonical: boolean): void {
  if (key.length < DECODE_CACHE_MIN_CHARS || bytes.byteLength > DECODE_CACHE_MAX_BYTES) return;
  const existing = decodeCache.get(key);
  if (existing) {
    decodeCache.delete(key);
    decodeCacheBytes -= existing.bytes.byteLength;
  }
  while (
    decodeCache.size >= DECODE_CACHE_MAX_ENTRIES ||
    (decodeCache.size > 0 && decodeCacheBytes + bytes.byteLength > DECODE_CACHE_MAX_BYTES)
  ) {
    const oldestKey = decodeCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = decodeCache.get(oldestKey)!;
    decodeCache.delete(oldestKey);
    decodeCacheBytes -= oldest.bytes.byteLength;
  }
  decodeCache.set(key, { bytes, canonical });
  decodeCacheBytes += bytes.byteLength;
}

/** Read-only metrics for tests verifying decode cache hits and bounds. */
export function underlayDecodeCacheStats(): { readonly entries: number; readonly bytes: number } {
  return { entries: decodeCache.size, bytes: decodeCacheBytes };
}

/** Clear the underlay decode cache (tests). */
export function clearUnderlayDecodeCache(): void {
  decodeCache.clear();
  decodeCacheBytes = 0;
}

/**
 * Strict base64 check with no regex that repeats a group: V8 recursed once per
 * 4-character group and threw "Maximum call stack size exceeded" on a 6 MB plan
 * PDF (about 8 M characters; blind test 8, job 04, A1-101), which read as
 * "Plot can't read that file". Same rule as before: only the 64 letters, then at
 * most "=" or "==" at the very end of a whole 4-character group.
 */
export function isStrictBase64(compact: string): boolean {
  if (/[^A-Za-z0-9+/=]/.test(compact)) return false;
  const pad = compact.indexOf("=");
  if (pad === -1) return compact.length % 4 !== 1;
  const tail = compact.slice(pad);
  return (tail === "=" || tail === "==") && compact.length % 4 === 0;
}
const HAS_NODE_BUFFER = typeof Buffer !== "undefined" && typeof Buffer.from === "function";

/**
 * The browser's own base64 (Chrome 140, Firefox 133, Safari 18.2; not in Node 22 or this TypeScript lib).
 * A 99 MB plan took 3 to 6 s each way through atob and btoa, and 0.1 to 0.2 s this way. It reads what
 * atob reads: white space is skipped and a missing "=" is allowed.
 */
type NativeBase64 = { fromBase64?: (text: string) => Uint8Array };
type NativeBase64Bytes = { toBase64?: () => string };

export function decodeUnderlayBytes(bytesBase64: string): Uint8Array {
  if (typeof bytesBase64 !== "string" || bytesBase64.trim().length === 0) {
    throw new Error("That file is empty");
  }
  const hit = decodeCache.get(bytesBase64);
  if (hit) {
    decodeCache.delete(bytesBase64);
    decodeCache.set(bytesBase64, hit);
    return hit.bytes.slice();
  }
  try {
    let bytes: Uint8Array;
    const native = Uint8Array as NativeBase64;
    if (HAS_NODE_BUFFER) {
      const compact = /[\t\n\f\r ]/.test(bytesBase64) ? bytesBase64.replace(/[\t\n\f\r ]+/g, "") : bytesBase64;
      if (compact.length === 0) throw new Error("That file is empty");
      if (!isStrictBase64(compact)) {
        throw new Error("Plot can't read that file");
      }
      const buf = Buffer.from(compact, "base64");
      bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength).slice();
    } else if (native.fromBase64) {
      bytes = native.fromBase64(bytesBase64);
    } else {
      const binary = atob(bytesBase64);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
    }
    if (bytes.length === 0) {
      throw new Error("That file is empty");
    }
    cacheDecodedBytes(bytesBase64, bytes, false);
    return bytes.slice();
  } catch (error) {
    if (error instanceof Error && error.message === "That file is empty") {
      throw error;
    }
    throw new Error("Plot can't read that file");
  }
}

/** What one job file holds (JOB_FILES_MAX_CHARS in model.ts). Past 402 MB a file has no base64 at all in Chrome, and it read as damaged. */
export const PLAN_FILE_MAX_BYTES = 375_000_000;

export function encodeUnderlayBytes(bytes: Uint8Array): string {
  if (bytes.length === 0) {
    throw new Error("That file is empty");
  }
  if (bytes.length > PLAN_FILE_MAX_BYTES) {
    throw new Error("That file is too big for Plot. Save only the pages you need as a new file under 375 MB, then use that one.");
  }
  let base64: string;
  const native = bytes as NativeBase64Bytes;
  if (HAS_NODE_BUFFER) {
    base64 = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
  } else if (native.toBase64) {
    base64 = native.toBase64();
  } else {
    const chunk = 0x8000;
    let binary = "";
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    base64 = btoa(binary);
  }
  // A plain Uint8Array copy: a Node Buffer's .slice() is a Buffer view of the caller's memory, and pdf.js refuses a Buffer.
  cacheDecodedBytes(base64, new Uint8Array(bytes), true);
  return base64;
}

export function requireFiniteInches(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} needs a number.`);
  }
  return value;
}

export function fitUnderlayInViewport(input: {
  viewport: { w: number; h: number };
  sourceWidth: number;
  sourceHeight: number;
}): UnderlayPlacement {
  const sourceWidth = requireFiniteInches(input.sourceWidth, "Underlay source width");
  const sourceHeight = requireFiniteInches(input.sourceHeight, "Underlay source height");
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error("Plot can't read the size of that floor plan file.");
  }
  const viewW = Math.max(input.viewport.w, 0.5);
  const viewH = Math.max(input.viewport.h, 0.5);
  const scale = Math.min(viewW / sourceWidth, viewH / sourceHeight);
  const widthIn = sourceWidth * scale;
  const heightIn = sourceHeight * scale;
  return {
    xIn: (viewW - widthIn) / 2,
    yIn: (viewH - heightIn) / 2,
    widthIn,
    heightIn,
  };
}

/** PDF user units are points: 72 to the inch on the architect's paper. */
const PDF_UNITS_PER_IN = 72;

/** The page at `target` paper in per real in, centered in the Viewport. */
export function placeAtScale(input: {
  viewport: { w: number; h: number };
  sourceWidth: number;
  sourceHeight: number;
  native: number;
  target: number;
  perIn?: number;
}): UnderlayPlacement {
  if (!(input.native > 0) || !(input.target > 0)) {
    throw new Error("The floor plan scale needs a number above 0.");
  }
  const k = input.target / input.native / (input.perIn ?? PDF_UNITS_PER_IN);
  const widthIn = input.sourceWidth * k;
  const heightIn = input.sourceHeight * k;
  return { xIn: (input.viewport.w - widthIn) / 2, yIn: (input.viewport.h - heightIn) / 2, widthIn, heightIn };
}

/** The Drawing Scale a page placed at a standard scale carries: across the full page width. */
function placedPageScale(page: number, sourceWidth: number, at: { native: number; target: number; label: string; perIn?: number }): UnderlayPageScale {
  const worldInches = sourceWidth / (at.perIn ?? PDF_UNITS_PER_IN) / at.native;
  return { page, label: at.label, paperInPerWorldIn: at.target, worldInches, a: { u: 0, v: 0 }, b: { u: 1, v: 0 } };
}

function printedOf(kind: UnderlayKind, printed: number | undefined): { printed?: number } {
  return kind === "pdf" && printed !== undefined && Number.isFinite(printed) && printed > 0 ? { printed } : {};
}

export function sourceUnitFor(kind: UnderlayKind): UnderlaySourceUnit {
  return kind === "pdf" ? "pdfUser" : "px";
}

export function buildUnderlay(input: PlaceUnderlayInput & { viewport: { w: number; h: number } }): Underlay {
  const kind = classifyUnderlay(input);
  const bytes = decodeUnderlayBytes(input.bytesBase64);
  const page = input.page ?? 1;
  if (!Number.isInteger(page) || page < 1) {
    throw new Error("Pick page 1 or later.");
  }
  if (kind === "image" && page !== 1) {
    throw new Error("An image has no pages");
  }
  const pageCount = kind === "image" ? 1 : (input.pageCount ?? 1);
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new Error("Plot can't read how many pages that PDF has.");
  }
  if (page > pageCount) {
    throw new Error("Underlay page is past the end of that PDF");
  }
  const sourceWidth = requireFiniteInches(input.sourceWidth, "Underlay source width");
  const sourceHeight = requireFiniteInches(input.sourceHeight, "Underlay source height");
  const clip = input.clip ? normalizeClip(input.clip, { width: sourceWidth, height: sourceHeight }) : null;
  // A cropped page is sized and centered by the part that shows, then the whole page goes round it.
  const shown = clip ? { w: clip.x1 - clip.x0, h: clip.y1 - clip.y0 } : { w: sourceWidth, h: sourceHeight };
  // A picture goes on at scale only with its pixels per inch (sheet plan --printed with --dpi; St John's gap 10).
  const atScale = input.placeAt !== undefined && (kind === "pdf" || (input.placeAt.perIn ?? 0) > 0);
  const fitted = atScale && input.placeAt
    ? placeAtScale({ viewport: input.viewport, sourceWidth: shown.w, sourceHeight: shown.h, ...input.placeAt })
    : fitUnderlayInViewport({ viewport: input.viewport, sourceWidth: shown.w, sourceHeight: shown.h });
  const k = fitted.widthIn / shown.w;
  const placement = clip
    ? { xIn: fitted.xIn - clip.x0 * k, yIn: fitted.yIn - clip.y0 * k, widthIn: sourceWidth * k, heightIn: sourceHeight * k }
    : fitted;
  return {
    source: {
      kind,
      fileName: input.fileName.trim(),
      mimeType: input.mimeType.trim() || (kind === "pdf" ? "application/pdf" : "application/octet-stream"),
      bytesBase64: decodeCache.get(input.bytesBase64)?.canonical ? input.bytesBase64 : encodeUnderlayBytes(bytes),
      page,
      pageCount,
      width: sourceWidth,
      height: sourceHeight,
      unit: sourceUnitFor(kind),
      ...printedOf(kind, input.printed ?? input.placeAt?.native),
      ...planTurnedOf(input.turned),
    },
    placement,
    pageScales: atScale && input.placeAt ? [placedPageScale(page, sourceWidth, input.placeAt)] : [],
    layerId: LAYER_UNDERLAY,
    display: {
      tone: isUnderlayTone(input.tone) ? input.tone : suggestUnderlayTone(kind),
      opacity: 1,
      ...(clampUnderlayLevels(input.levels) > 0 ? { levels: clampUnderlayLevels(input.levels) } : {}),
      // A plan placed now is measured as it goes in (or could not be): opening the job does not try again.
      // Callers that place without measuring (like walk import) pass `measured: false` so Contrast is measured on settle/open.
      ...(input.measured === false ? {} : { measured: true as const }),
    },
    ...(clip ? { clip } : {}),
  };
}

export function nudgeUnderlayPlacement(underlay: Underlay, xIn: number, yIn: number): Underlay {
  return {
    ...underlay,
    placement: {
      ...underlay.placement,
      xIn: requireFiniteInches(xIn, "Underlay X"),
      yIn: requireFiniteInches(yIn, "Underlay Y"),
    },
  };
}

export function underlayOf(sheet: Sheet): Underlay | null {
  return sheet.viewport.underlay;
}
