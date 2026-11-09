import { isLayerHidden } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import type { Underlay, UnderlayKind } from "./underlay.ts";

/**
 * How the Underlay is shown under Isaiah's work, on the desk and on the issued
 * PDF alike.
 *
 * Faded is the xref fade every line drawing gets: black lands on Underlay Gray
 * #7B8290 at 55% over the paper and white stays white. Color shows the file as
 * it is, for a Google Earth view of the building or a colored site plan.
 * Opacity then mixes either one toward the white paper, so "Color, faded" is
 * Color at a lower opacity.
 */
export type UnderlayTone = "faded" | "color";

export type UnderlayDisplay = {
  readonly tone: UnderlayTone;
  /** 0.1 to 1: how much of the toned Underlay shows over the paper. */
  readonly opacity: number;
  /**
   * 0 to 0.9, Faded only: the plan's own line tone, as lightness (0 is black).
   * Before the fade, the plan's levels stretch so this tone lands on black and
   * white stays white. A plan drawn in grey, a scan or a pre-screened PDF then
   * fades to the same Underlay Gray a black line drawing does, instead of to
   * near white. Measured once when the plan is placed (`measureLineTone`); the
   * Contrast slider overrides it. Absent on older jobs: 0, the plain fade.
   */
  readonly levels?: number;
};

export const MAX_UNDERLAY_LEVELS = 0.9;

export function clampUnderlayLevels(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.round(Math.min(MAX_UNDERLAY_LEVELS, Math.max(0, value)) * 100) / 100;
}

/** The levels stretch in use: 0 in Color, which shows the file as it is. */
export function underlayLevelsOf(display: UnderlayDisplay): number {
  return display.tone === "faded" ? clampUnderlayLevels(display.levels) : 0;
}

export const MIN_UNDERLAY_OPACITY = 0.1;

/** What a stored Underlay with no setting shows: the fade every v1 job had. */
export const FADED_DISPLAY: UnderlayDisplay = { tone: "faded", opacity: 1 };

export function clampUnderlayOpacity(value: number): number {
  if (!Number.isFinite(value)) {
    return 1;
  }
  return Math.round(Math.min(1, Math.max(MIN_UNDERLAY_OPACITY, value)) * 100) / 100;
}

export function parseUnderlayDisplay(value: unknown): UnderlayDisplay | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const record = value as { tone?: unknown; opacity?: unknown; levels?: unknown };
  // Jobs saved before the American spelling stored "colour"; read it as Color and save "color".
  const tone: UnderlayTone = record.tone === "color" || record.tone === "colour" ? "color" : "faded";
  const opacity = typeof record.opacity === "number" ? clampUnderlayOpacity(record.opacity) : 1;
  const levels = clampUnderlayLevels(record.levels);
  return { tone, opacity, ...(levels > 0 ? { levels } : {}) };
}

export function underlayDisplayOf(underlay: Underlay | null | undefined): UnderlayDisplay {
  return parseUnderlayDisplay(underlay?.display) ?? FADED_DISPLAY;
}

export function withUnderlayDisplay(underlay: Underlay, patch: Partial<UnderlayDisplay>): Underlay {
  const was = underlayDisplayOf(underlay);
  const tone = patch.tone === "color" || patch.tone === "faded" ? patch.tone : was.tone;
  const opacity = patch.opacity === undefined ? was.opacity : clampUnderlayOpacity(patch.opacity);
  const levels = clampUnderlayLevels(patch.levels === undefined ? was.levels : patch.levels);
  return { ...underlay, display: { tone, opacity, ...(levels > 0 ? { levels } : {}) } };
}

/**
 * The tone a new Underlay starts in. A PDF is a line drawing and fades. A
 * picture fades too when its pixels read as a scanned plan (nearly all white
 * paper, no color), and shows in Color when they read as a photo: an aerial
 * is mostly mid and dark tones, often with color in it.
 */
export function suggestUnderlayTone(kind: UnderlayKind, rgba?: ArrayLike<number>): UnderlayTone {
  if (kind === "pdf") {
    return "faded";
  }
  if (!rgba || rgba.length < 4) {
    return "color";
  }
  let count = 0;
  let paper = 0;
  let colored = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i]!;
    const g = rgba[i + 1]!;
    const b = rgba[i + 2]!;
    const a = rgba[i + 3]!;
    if (a < 16) {
      continue;
    }
    count += 1;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (min > 215) {
      paper += 1;
    }
    if (max - min > 40) {
      colored += 1;
    }
  }
  if (count === 0) {
    return "color";
  }
  return paper / count > 0.6 && colored / count < 0.05 ? "faded" : "color";
}

/** Rec. 709 lightness of an sRGB byte triple, 0 to 255: the weights the Faded matrix uses. */
export function underlayLuma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Lighter than this (of 255) is paper, not ink. */
const PAPER_LUMA = 235;

/** Pixels on the long side of the part measured: about a plan Sheet at print density. */
const LINE_TONE_PX = 1600;
const LINE_TONE_MAX_PX = 12_000_000;

/**
 * How big to draw a page so its line tone can be measured, and the part to
 * count: the crop when the plan has one (only that part prints), else the page.
 * `page` and `clip` are in the source's own units (PDF points or pixels).
 */
export function lineToneRaster(
  page: { readonly width: number; readonly height: number },
  clip?: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number } | null,
): { scale: number; widthPx: number; heightPx: number; box: { x0: number; y0: number; x1: number; y1: number } } {
  const part = clip ?? { x0: 0, y0: 0, x1: page.width, y1: page.height };
  const long = Math.max(1, part.x1 - part.x0, part.y1 - part.y0);
  let scale = LINE_TONE_PX / long;
  const over = Math.sqrt((page.width * page.height * scale * scale) / LINE_TONE_MAX_PX);
  if (over > 1) scale /= over;
  const widthPx = Math.max(1, Math.round(page.width * scale));
  const heightPx = Math.max(1, Math.round(page.height * scale));
  const at = (value: number, max: number): number => Math.min(max, Math.max(0, Math.round(value * scale)));
  return { scale, widthPx, heightPx, box: { x0: at(part.x0, widthPx), y0: at(part.y0, heightPx), x1: at(part.x1, widthPx), y1: at(part.y1, heightPx) } };
}

/** The line tone of a box of an RGBA (or RGB) raster `widthPx` wide. */
export function lineToneOfPixels(
  pixels: ArrayLike<number>,
  widthPx: number,
  box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number },
  step: 3 | 4 = 4,
): number {
  const histogram = new Float64Array(256);
  for (let y = box.y0; y < box.y1; y += 1) {
    for (let i = (y * widthPx + box.x0) * step, end = (y * widthPx + box.x1) * step; i < end; i += step) {
      if (step === 4 && pixels[i + 3]! < 16) continue;
      histogram[Math.min(255, Math.max(0, Math.round(underlayLuma(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!))))]! += 1;
    }
  }
  return measureLineTone(histogram);
}

/**
 * The plan's own line tone, from a count of its pixels' lightness: the levels
 * a new Underlay starts with. Each ink pixel counts by its darkness squared,
 * so thin dark lines outweigh wide pale room fills, and the tone is where
 * `LINE_TONE_SHARE` of that weight is darker. A black line drawing gives 0
 * (no stretch); a plan in mid grey gives about 0.5.
 */
const LINE_TONE_SHARE = 0.5;

export function measureLineTone(histogram: ArrayLike<number>): number {
  let total = 0;
  const weight = (luma: number): number => (histogram[luma] ?? 0) * (1 - luma / 255) ** 2;
  for (let luma = 0; luma < PAPER_LUMA; luma += 1) {
    total += weight(luma);
  }
  if (!(total > 0)) {
    return 0;
  }
  let run = 0;
  for (let luma = 0; luma < PAPER_LUMA; luma += 1) {
    run += weight(luma);
    if (run >= total * LINE_TONE_SHARE) {
      const tone = luma / 255;
      // Under a twelfth the plan is black enough: leave it as drawn.
      return tone < 0.08 ? 0 : clampUnderlayLevels(tone);
    }
  }
  return 0;
}

/** A pixel's lightness (0 to 1) after the levels stretch: `levels` lands on 0, 1 stays 1. */
export function stretchLuma(luma: number, levels: number): number {
  return levels > 0 ? Math.min(1, Math.max(0, (luma - levels) / (1 - levels))) : luma;
}

/**
 * The levels stretch as a color matrix: every channel becomes the stretched
 * lightness (the filter clamps below 0). The Faded matrix runs after it; over
 * gray the two give what the Faded matrix alone gives a black line drawing.
 * At 0 it is the identity, so a plan with no stretch paints as it always did.
 */
export function underlayLevelsMatrix(levels: number): string {
  const t = clampUnderlayLevels(levels);
  if (t <= 0) {
    return "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0";
  }
  const k = 1 / (1 - t);
  const row = `${(0.2126 * k).toFixed(4)} ${(0.7152 * k).toFixed(4)} ${(0.0722 * k).toFixed(4)} 0 ${(-t * k).toFixed(4)}`;
  return `${row} ${row} ${row} 0 0 0 1 0`;
}

/** The white casing each side of a drawn line over a Color Underlay, paper inches. */
export const PLAN_CASING_IN = 0.02;

/** The white plate's margin round a Device's glyph over a Color Underlay, paper inches. */
export const DEVICE_PLATE_PAD_IN = 0.03;

/**
 * True when the Sheet shows a visible Underlay in Color. Then drawn lines,
 * Devices and Markers put on a white casing, so they read over dark roofs and
 * asphalt as well as over paper.
 *
 * On the issued PDF (`forPrint`), a photo he hid for print (trace.ts) is not
 * there, so the black lines print on white paper with no casing.
 */
export function planNeedsCasing(sheet: Sheet, forPrint = false): boolean {
  const underlay = sheet.viewport.underlay;
  if (!underlay || isLayerHidden(sheet.layerStates, underlay.layerId)) {
    return false;
  }
  if (forPrint && underlay.trace?.hideOnPrint === true) {
    return false;
  }

  return underlayDisplayOf(underlay).tone === "color";
}

/**
 * The Faded tone as a color matrix over sRGB: each pixel's darkness onto
 * Underlay Gray at 55% over white; white stays white. The desk's SVG filter
 * uses it; the PDF reaches the same colors with a /Decode array or two blend
 * fills (print.ts, print-underlay-pdf.ts).
 */
export const UNDERLAY_FADED_MATRIX = [
  "0.0605 0.2036 0.0206 0 0.7153",
  "0.0573 0.1928 0.0195 0 0.7304",
  "0.0509 0.1712 0.0173 0 0.7606",
  "0 0 0 1 0",
].join(" ");

/** The white wash the PDF lays over the Underlay so it matches CSS opacity on white paper. */
export function underlayWashAlpha(display: UnderlayDisplay): number {
  return Math.round((1 - clampUnderlayOpacity(display.opacity)) * 1000) / 1000;
}
