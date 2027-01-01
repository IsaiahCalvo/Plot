import { isLayerHidden } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import type { Underlay, UnderlayKind } from "./underlay.ts";

/**
 * How the Underlay is shown under Isaiah's work, on the desk and on the issued
 * PDF alike.
 *
 * Faded is the xref fade every line drawing gets: black lands on Underlay Gray
 * #7B8290 at 55% over the paper and white stays white. Photo is for a Google
 * Earth view of the building or any other photograph: Faded would press its
 * dark roofs, trees and water into one flat gray, so Photo keeps the whole
 * range of light and dark, mutes the colors and lifts the picture toward the
 * paper, and the roofs, roads and lawns still read under black line work.
 * Color shows the file as it is, for a colored zone map. Opacity then mixes
 * any of them toward the white paper, so "Color, faded" is Color at a lower
 * opacity.
 */
export type UnderlayTone = "faded" | "photo" | "color";

export function isUnderlayTone(value: unknown): value is UnderlayTone {
  return value === "faded" || value === "photo" || value === "color";
}

export type UnderlayDisplay = {
  readonly tone: UnderlayTone;
  /** 0.1 to 1: how much of the toned Underlay shows over the paper. */
  readonly opacity: number;
  /**
   * 0 to 0.9, Faded only: the plan's own line tone, as lightness (0 is black).
   * Before the fade, the plan's levels stretch so this tone lands on black and
   * white stays white. A plan drawn in gray, a scan or a pre-screened PDF then
   * fades to the same Underlay Gray a black line drawing does, instead of to
   * near white. Measured once when the plan is placed (`measureLineTone`); the
   * Contrast slider overrides it. Absent on older jobs: 0, the plain fade.
   */
  readonly levels?: number;
  /**
   * Plot has looked at this plan's pixels (or he set its tone or Contrast
   * himself), so opening the job does not measure it again. Absent on a job
   * from before Contrast: its plans are measured once, the first time the job
   * opens (`settleUnmeasured`), and saved.
   */
  readonly measured?: true;
  /**
   * 0 to 2, PDF plans only: points added to every line of the plan on the
   * printed sheet. An architect's plan plotted in hairlines (CPC High Point:
   * a bare outline, no room names) is at the right gray and still too faint
   * to read under the Devices; this is the plot style's line weight he never
   * had a say in. The plan is drawn again half this far to each side and the
   * darkest of the drawings is kept, so a line grows by this much and white
   * stays white. Absent: 0, the plan as drawn.
   */
  readonly weight?: number;
};

export const MAX_UNDERLAY_WEIGHT_PT = 2;

export function clampUnderlayWeight(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }
  return Math.round(Math.min(MAX_UNDERLAY_WEIGHT_PT, Math.max(0, value)) * 100) / 100;
}

/** The added line weight in use, in points on the printed sheet: 0 for a picture plan, whose lines are pixels already. */
export function underlayWeightOf(underlay: Underlay | null | undefined): number {
  return underlay?.source.kind === "pdf" ? clampUnderlayWeight(underlayDisplayOf(underlay).weight) : 0;
}

/** Where the plan is drawn again for an added weight: half the weight to each side, in the weight's own unit. */
export function underlayWeightOffsets(weight: number): readonly (readonly [number, number])[] {
  const r = weight / 2;
  return r > 0 ? [[r, 0], [-r, 0], [0, r], [0, -r]] : [];
}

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
  const record = value as { tone?: unknown; opacity?: unknown; levels?: unknown; measured?: unknown; weight?: unknown };
  // Jobs saved before the American spelling stored "colour"; read it as Color and save "color".
  const tone: UnderlayTone = record.tone === "color" || record.tone === "colour" ? "color" : record.tone === "photo" ? "photo" : "faded";
  const opacity = typeof record.opacity === "number" ? clampUnderlayOpacity(record.opacity) : 1;
  const levels = clampUnderlayLevels(record.levels);
  const weight = clampUnderlayWeight(record.weight);
  return { tone, opacity, ...(levels > 0 ? { levels } : {}), ...(record.measured === true ? { measured: true as const } : {}), ...(weight > 0 ? { weight } : {}) };
}

export function underlayDisplayOf(underlay: Underlay | null | undefined): UnderlayDisplay {
  return parseUnderlayDisplay(underlay?.display) ?? FADED_DISPLAY;
}

export function withUnderlayDisplay(underlay: Underlay, patch: Partial<UnderlayDisplay>): Underlay {
  const was = underlayDisplayOf(underlay);
  const tone = isUnderlayTone(patch.tone) ? patch.tone : was.tone;
  const opacity = patch.opacity === undefined ? was.opacity : clampUnderlayOpacity(patch.opacity);
  const levels = clampUnderlayLevels(patch.levels === undefined ? was.levels : patch.levels);
  // A tone or a Contrast set by hand or from a measure settles the plan: opening the job leaves it be.
  const measured = was.measured || patch.measured === true || patch.tone !== undefined || patch.levels !== undefined;
  const weight = clampUnderlayWeight(patch.weight === undefined ? was.weight : patch.weight);
  return { ...underlay, display: { tone, opacity, ...(levels > 0 ? { levels } : {}), ...(measured ? { measured: true as const } : {}), ...(weight > 0 ? { weight } : {}) } };
}

/**
 * The tone a new Underlay starts in when nobody has measured it. A PDF is a
 * line drawing and fades. A picture fades too when its pixels read as a
 * scanned plan (nearly all white paper, no color), and shows in Color
 * otherwise. The desk and the command line measure the page first
 * (`toneForLook`), which also tells a photo from a colored plan.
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

/** The tone a measured plan starts in: a line drawing fades, a photo takes Photo, a colored plan keeps its colors. */
export function toneForLook(look: PlanLook): UnderlayTone {
  return look === "photo" ? "photo" : look === "colored" ? "color" : "faded";
}

/** On tinted paper, Contrast from here up turns the paper itself gray. */
const WASHED_OUT_LEVELS = 0.8;

/**
 * A plan that may have been measured before tinted paper was told from ink (`tintedPaper`), and so shows as one flat
 * gray: opening the job looks at its paper. On white paper a Contrast this strong stays, his own or measured.
 */
export function worthMeasuringAgain(display: UnderlayDisplay): boolean {
  return display.tone === "faded" && clampUnderlayLevels(display.levels) >= WASHED_OUT_LEVELS;
}

/**
 * What opening a job does to a plan nobody has measured (a job from before
 * Contrast): a Faded photo takes Photo, a Faded line drawing with no Contrast
 * takes its measured line tone, and Color is left as he set it. Every case
 * comes back marked measured. `measure` null (the page can't be drawn) marks
 * it too, so a file Plot can't read is not tried on every open.
 */
export function settleUnmeasured(display: UnderlayDisplay, measure: PlanMeasure | null): UnderlayDisplay {
  if (display.measured) return measure?.tinted && worthMeasuringAgain(display) ? { ...display, levels: measure.levels } : display;
  const settled = { tone: display.tone, opacity: display.opacity, ...(display.levels ? { levels: display.levels } : {}), measured: true as const };
  if (!measure || display.tone !== "faded") return settled;
  if (measure.look === "photo") return { tone: "photo", opacity: display.opacity, measured: true };
  const levels = clampUnderlayLevels(display.levels) > 0 ? clampUnderlayLevels(display.levels) : measure.levels;
  return { tone: "faded", opacity: display.opacity, ...(levels > 0 ? { levels } : {}), measured: true };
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

/**
 * What a plan's pixels read as. A line drawing is mostly white paper; a photo
 * (a Google Earth aerial, a site picture, a floor plan drawn over an aerial)
 * holds a wide spread of mid tones and true darks; a colored plan is paper
 * with colored zones on it.
 */
export type PlanLook = "line" | "photo" | "colored";

/** A plan as measured: its look, and its line tone (the Contrast a Faded plan would take; Photo does not use it). */
export type PlanMeasure = { readonly look: PlanLook; readonly levels: number; /** The paper is not white: a scan of an old print. */ readonly tinted?: true };

/**
 * A photo, by its pixels. Over the 28 jobs rebuilt from ClickUp (Nov 9): a
 * line drawing, scans and pre-screened PDFs among them, is at most 18% mid
 * tones; a floor plan drawn over an aerial (South Amboy) starts at 20%, and an
 * aerial alone at 28%. A photo also has true darks, which a colored zone map
 * (Watchung: up to 60% mid tones, no darks) has none of. A page with almost
 * no paper at all is a photo whatever its tones.
 */
const PHOTO_PAPER_SHARE = 0.15;
const PHOTO_MID_SHARE = 0.185;
const PHOTO_DARK_SHARE = 0.03;
/** Over this share of colored pixels, a page that is mostly paper is a colored plan. */
const COLORED_SHARE = 0.05;

/** The look and line tone of a box of an RGBA (or RGB) raster `widthPx` wide. */
export function planMeasureOfPixels(
  pixels: ArrayLike<number>,
  widthPx: number,
  box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number },
  step: 3 | 4 = 4,
): PlanMeasure {
  const histogram = new Float64Array(256);
  let count = 0;
  let paper = 0;
  let colored = 0;
  for (let y = box.y0; y < box.y1; y += 1) {
    for (let i = (y * widthPx + box.x0) * step, end = (y * widthPx + box.x1) * step; i < end; i += step) {
      if (step === 4 && pixels[i + 3]! < 16) continue;
      const r = pixels[i]!;
      const g = pixels[i + 1]!;
      const b = pixels[i + 2]!;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      count += 1;
      if (min > 215) paper += 1;
      if (max - min > 40) colored += 1;
      histogram[Math.min(255, Math.max(0, Math.round(underlayLuma(r, g, b))))]! += 1;
    }
  }
  if (count === 0) return { look: "line", levels: 0 };
  let mid = 0;
  let dark = 0;
  for (let luma = 0; luma <= 215; luma += 1) {
    if (luma < 70) dark += histogram[luma]!;
    else mid += histogram[luma]!;
  }
  const photo = paper / count < PHOTO_PAPER_SHARE || (mid / count > PHOTO_MID_SHARE && dark / count > PHOTO_DARK_SHARE);
  const look: PlanLook = photo ? "photo" : colored / count > COLORED_SHARE ? "colored" : "line";
  return { look, levels: measureLineTone(histogram), ...(tintedPaper(histogram) ? { tinted: true as const } : {}) };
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
 * so thin dark lines outweigh wide pale room fills. A black line drawing gives
 * 0 (no stretch); a plan in mid gray gives about 0.5.
 *
 * Two reads. The first is the tone where half the weighted ink is darker
 * (`LINE_TONE_SHARE`): under a twelfth, the plan is black and stays as drawn.
 * A plan that is not black is seldom one gray: Saddle River's walls are at
 * 0.5 and its room names, doors and dimensions lighter still, and landing
 * only the walls on black left the other half of the drawing pale (the
 * re-issued sets, Nov 9). So the grayer the plan, the more of its ink the
 * tone takes in, up to `GRAY_PLAN_SHARE` once the first read is past 0.28.
 */
const LINE_TONE_SHARE = 0.5;
const GRAY_PLAN_SHARE = 0.8;
const BLACK_PLAN_TONE = 0.08;
const GRAY_PLAN_TONE = 0.28;

/**
 * A flat fill, such as the gray an architect lays over the rooms outside the work: one tone over this share of the
 * page (thin lines never cover so much), with darker ink over it. It is not the plan's line tone: landing it on black
 * turned the walls and room names on it the same gray as the fill, and no one could read them (New Citizens Center, A-110).
 */
const FILL_SHARE = 0.05;
const FILL_INK_SHARE = 0.005;
const FILL_INK_DARKER = 64;
/** On a fill this light, ink this much darker is already the drawing: a page plotted pale on a gray sheet. */
const PALE_FILL = 200;
const PALE_INK_DARKER = 24;

function flatFills(histogram: ArrayLike<number>): Set<number> {
  const at = (luma: number): number => histogram[luma] ?? 0;
  /** `upTo[n]`: the pixels of tone n or darker. */
  const upTo: number[] = [];
  for (let luma = 0, sum = 0; luma < 256; luma += 1) upTo.push((sum += at(luma)));
  const count = upTo[255]!;
  const fills = new Set<number>();
  for (let luma = FILL_INK_DARKER; luma < PAPER_LUMA; luma += 1) {
    const darker = upTo[luma - (luma >= PALE_FILL ? PALE_INK_DARKER : FILL_INK_DARKER)]!;
    if (darker < count * FILL_INK_SHARE || at(luma - 1) + at(luma) + at(luma + 1) < count * FILL_SHARE) continue;
    for (const near of [luma - 1, luma, luma + 1]) fills.add(near);
  }
  return fills;
}

/**
 * Paper that is not white: a scan of an old print, gray or cream all over. Read as ink, it was the page's biggest tone,
 * so the stretch landed the paper itself on black and the whole plan showed as one flat gray (Dec 31).
 * `paper` is its most common tone and `ink` where the ink begins, under the paper's own grain. Null on a white page.
 */
const TINT_FROM = 200;
const TINT_SHARE = 0.4;
const TINT_REACH = 8;
const TINT_GRAIN_MAX = 60;

function tintedPaper(histogram: ArrayLike<number>): { readonly paper: number; readonly ink: number } | null {
  const at = (luma: number): number => histogram[luma] ?? 0;
  let count = 0;
  let paper = TINT_FROM;
  for (let luma = 0; luma < 256; luma += 1) {
    count += at(luma);
    if (luma >= TINT_FROM && luma < PAPER_LUMA && at(luma) > at(paper)) paper = luma;
  }
  let tinted = 0;
  for (let luma = paper - TINT_REACH; luma <= paper + TINT_REACH && luma < PAPER_LUMA; luma += 1) tinted += at(luma);
  if (tinted < count * TINT_SHARE) return null;
  let ink = paper;
  while (ink > paper - TINT_GRAIN_MAX && at(ink - 1) > at(paper) * 0.02) ink -= 1;
  return { paper, ink: ink - 4 };
}

/** How light tinted paper stays after the stretch (0 to 1): a light gray under the Faded tone, with pale ink clear on it. */
const TINTED_PAPER_KEEPS = 0.65;

/** The most the levels may stretch before paper of this lightness (0 to 1) turns gray. */
function levelsPaperBears(paper: number): number {
  return Math.max(0, (paper - TINTED_PAPER_KEEPS) / (1 - TINTED_PAPER_KEEPS));
}

export function measureLineTone(histogram: ArrayLike<number>): number {
  const tint = tintedPaper(histogram);
  const levels = inkTone(histogram, tint?.ink ?? PAPER_LUMA);
  return tint ? Math.min(levels, Math.floor(levelsPaperBears(tint.paper / 255) * 100) / 100) : levels;
}

/** The tone of everything darker than `paper`. */
function inkTone(histogram: ArrayLike<number>, paper: number): number {
  let total = 0;
  const fills = flatFills(histogram);
  const weight = (luma: number): number => (fills.has(luma) ? 0 : (histogram[luma] ?? 0) * (1 - luma / 255) ** 2);
  for (let luma = 0; luma < paper; luma += 1) {
    total += weight(luma);
  }
  if (!(total > 0)) {
    return 0;
  }
  const toneAt = (share: number): number => {
    let run = 0;
    for (let luma = 0; luma < paper; luma += 1) {
      run += weight(luma);
      if (run >= total * share) return luma / 255;
    }
    return 0;
  };
  const first = toneAt(LINE_TONE_SHARE);
  if (first < BLACK_PLAN_TONE) return 0;
  const gray = Math.min(1, (first - BLACK_PLAN_TONE) / (GRAY_PLAN_TONE - BLACK_PLAN_TONE));
  return clampUnderlayLevels(toneAt(LINE_TONE_SHARE + (GRAY_PLAN_SHARE - LINE_TONE_SHARE) * gray));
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

/** The white casing round a Device's glyph over a Color Underlay, each side of its ink, paper inches. */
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

  // Photo too: a muted aerial is still roofs and asphalt under the line work.
  return underlayDisplayOf(underlay).tone !== "faded";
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

/**
 * The Photo tone, as two numbers every painter shares. `UNDERLAY_PHOTO_MUTE`
 * of each pixel's color goes to its own gray, then the picture lifts toward
 * the paper so its black lands on `UNDERLAY_PHOTO_LIFT` and white stays
 * white. Faded lifts black to 0.73, which leaves a photo a quarter of its
 * range; this leaves it over half, so a dark roof, a lawn and a road are
 * still three tones, and nothing in the picture is darker than mid gray, so
 * black line work and Device symbols read over all of it.
 */
export const UNDERLAY_PHOTO_MUTE = 0.6;
export const UNDERLAY_PHOTO_LIFT = 0.42;

/** The gray of a color as the PDF Saturation blend takes it, so the desk and the issued PDF mute a photo alike. */
const PHOTO_GRAY = [0.3, 0.59, 0.11] as const;

/** The Photo tone as a color matrix over sRGB, for the desk's filter and its baked canvases. */
export const UNDERLAY_PHOTO_MATRIX = [0, 1, 2]
  .map((row) => {
    const keep = 1 - UNDERLAY_PHOTO_LIFT;
    const cells = PHOTO_GRAY.map((gray, column) => keep * (UNDERLAY_PHOTO_MUTE * gray + (column === row ? 1 - UNDERLAY_PHOTO_MUTE : 0)));
    return `${cells.map((value) => value.toFixed(4)).join(" ")} 0 ${UNDERLAY_PHOTO_LIFT.toFixed(4)}`;
  })
  .concat("0 0 0 1 0")
  .join(" ");

/** The color matrix of a tone the desk paints itself; Color has none. */
export function underlayToneMatrix(tone: UnderlayTone): string | null {
  return tone === "faded" ? UNDERLAY_FADED_MATRIX : tone === "photo" ? UNDERLAY_PHOTO_MATRIX : null;
}

/** The white wash the PDF lays over the Underlay so it matches CSS opacity on white paper. */
export function underlayWashAlpha(display: UnderlayDisplay): number {
  return Math.round((1 - clampUnderlayOpacity(display.opacity)) * 1000) / 1000;
}
