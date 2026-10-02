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
};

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
  const record = value as { tone?: unknown; opacity?: unknown };
  // Jobs saved before the American spelling stored "colour"; read it as Color and save "color".
  const tone: UnderlayTone = record.tone === "color" || record.tone === "colour" ? "color" : "faded";
  const opacity = typeof record.opacity === "number" ? clampUnderlayOpacity(record.opacity) : 1;
  return { tone, opacity };
}

export function underlayDisplayOf(underlay: Underlay | null | undefined): UnderlayDisplay {
  return parseUnderlayDisplay(underlay?.display) ?? FADED_DISPLAY;
}

export function withUnderlayDisplay(underlay: Underlay, patch: Partial<UnderlayDisplay>): Underlay {
  const was = underlayDisplayOf(underlay);
  const tone = patch.tone === "color" || patch.tone === "faded" ? patch.tone : was.tone;
  const opacity = patch.opacity === undefined ? was.opacity : clampUnderlayOpacity(patch.opacity);
  return { ...underlay, display: { tone, opacity } };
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
