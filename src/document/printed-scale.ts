import { formatPhysicalScale, standardScales, type StandardScale } from "./scale.ts";

/**
 * The scale an architect printed on the sheet ("SCALE: 1/4" = 1'-0"") read off
 * the PDF's text, so a plan can go on the Sheet at a standard architectural
 * scale instead of an arbitrary fit (critique 3, finding 5). Plot never trusts
 * it blindly: it offers the fit and he says yes or no.
 */

const INCH = `(?:"|”|″|''|IN\\b)`;
const FOOT = `(?:'|’|′|FT\\b)`;
/**
 * 1/4" = 1'-0", 3/16"=1', 1 1/2" = 1'-0". A mixed number's whole part is one digit with no digit before it, so a
 * zip code just before the note ("NY 11414  1/8" = 1'-0"") is not read as 11414 1/8" (OWNCS, blind test 2 job 08).
 */
const ARCH = new RegExp(`(?<![\\d.\\/])(\\d\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?)\\s*${INCH}\\s*=\\s*1\\s*${FOOT}(?:\\s*-?\\s*0\\s*${INCH}?)?`, "gi");
/** 1" = 20'-0", 1"=30'. */
const ENGINEER = new RegExp(`1\\s*${INCH}\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*${FOOT}`, "gi");

function inchesOf(text: string): number {
  const parts = text.trim().split(/\s+/);
  let total = 0;
  for (const part of parts) {
    const [n, d] = part.split("/");
    total += d ? Number(n) / Number(d) : Number(n);
  }
  return total;
}

/** The paper inches architects print a scale at: 1/16" to 3" (scale.ts's standard list). */
const ARCH_INCHES = new Set(standardScales().map((scale) => Math.round(inchesOf(scale.label.split('"')[0]!) * 1e6)));
const isArchInches = (inches: number): boolean => ARCH_INCHES.has(Math.round(inches * 1e6));

/**
 * A scale note's paper inches. A view title's number sits just before its scale ("ZONE PLAN - FIRST FLOOR 1
 * 1/16"=1'-0"", RSA's FM-E001 and PU-E001, set 9 job 04): a whole digit and a fraction that make no standard scale
 * together, where the fraction alone is one, read as the fraction. 1 1/2" = 1'-0" is a standard scale and stays.
 */
function archInches(text: string): number {
  const whole = inchesOf(text);
  const parts = text.trim().split(/\s+/);
  if (parts.length < 2 || isArchInches(whole)) return whole;
  const last = parts[parts.length - 1]!;
  const fraction = inchesOf(last);
  // A key plan's 1/32" = 1'-0" is smaller than the standard list goes: after a view number it is still the fraction
  // alone ("1  1/32" = 1'-0"" on RSA's WRR-E001, blind test set 10 job 02 page 4, read as 1" = 0'-11 5/8").
  return isArchInches(fraction) || /^1\/(32|64)$/.test(last) ? fraction : whole;
}

/**
 * Paper inches per real inch for each scale note in the text, most common
 * first. A plan sheet often notes a detail's scale too; the plan's scale is
 * the one it repeats, or the first.
 */
export function printedScalesIn(text: string): number[] {
  const counts = new Map<number, { value: number; n: number; first: number }>();
  const add = (value: number, at: number): void => {
    if (!(value > 0) || !Number.isFinite(value)) return;
    const key = Math.round(value * 1e9) / 1e9;
    const seen = counts.get(key);
    counts.set(key, seen ? { ...seen, n: seen.n + 1 } : { value, n: 1, first: at });
  };
  const flat = text.replace(/\s+/g, " ");
  for (const match of flat.matchAll(ARCH)) {
    const paperIn = archInches(match[1]!);
    // 1" = 1'-0" and bigger are details; a floor plan is never over 3" = 1'-0".
    if (paperIn > 0 && paperIn <= 3) add(paperIn / 12, match.index ?? 0);
  }
  for (const match of flat.matchAll(ENGINEER)) {
    const feet = Number(match[1]);
    if (feet > 1) add(1 / (feet * 12), match.index ?? 0);
  }
  // A metric set's ratio ("SCALE: 1:250", or a usual metric ratio alone), only when no feet-and-inches scale shows.
  if (counts.size === 0) {
    for (const match of flat.matchAll(METRIC)) {
      const n = Number(match[2]);
      if (match[1] || METRIC_USUAL.has(n)) add(1 / n, match.index ?? 0);
    }
  }
  return [...counts.values()].sort((a, b) => b.n - a.n || a.first - b.first).map((item) => item.value);
}

/** "1:250", with "Scale" before it or not; a ratio of 1:20 to 1:5000. */
const METRIC = /(\bscale\s*:?\s*)?\b1\s?:\s?(\d{2,4})\b(?![:\d])/gi;
/** The ratios metric plans are drawn at (ISO 5455): a bare one counts only from this list. */
const METRIC_USUAL = new Set([20, 25, 50, 75, 100, 125, 200, 250, 500, 1000]);

/** The scale printed on the architect's page, in its own words (physical inches, not the canvas). */
export function printedScaleLabel(paperInPerWorldIn: number): string {
  return formatPhysicalScale(paperInPerWorldIn);
}

/**
 * The largest standard architectural scale at which a page drawn at `native`
 * (paper in per real in) fits the Viewport whole. Null when none fits.
 */
export function largestFittingScale(input: {
  pageWidthIn: number;
  pageHeightIn: number;
  native: number;
  view: { w: number; h: number };
  /** The paper the set prints on: each standard scale reads true there (S11). */
  paper?: "half" | "arch-d";
}): StandardScale | null {
  const worldW = input.pageWidthIn / input.native;
  const worldH = input.pageHeightIn / input.native;
  // Architectural first; a site too big for 1/16" = 1'-0" takes an engineering scale.
  for (const kind of ["architectural", "engineering"] as const) {
    let best: StandardScale | null = null;
    for (const scale of standardScales(kind, input.paper ?? "half")) {
      if (worldW * scale.paperInPerWorldIn <= input.view.w + 1e-9 && worldH * scale.paperInPerWorldIn <= input.view.h + 1e-9) {
        if (!best || scale.paperInPerWorldIn > best.paperInPerWorldIn) best = scale;
      }
    }
    if (best) return best;
  }
  return null;
}
