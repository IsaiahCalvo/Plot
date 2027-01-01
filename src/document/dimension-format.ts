import type { Point } from "./geom.ts";

/**
 * How Plot says a length or an area in words: feet and inches with a tape's
 * fractions once the Sheet has a Drawing Scale, paper inches until it does.
 * `scale` is always paper inches per real inch, or null.
 */

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * A real length the way a tape and a shop drawing say it: `6'-6 3/4"`,
 * `0'-0 1/2"`, `12'-0"`. `stepIn` is the smallest step it rounds to.
 */
export function formatFeetInchesFraction(worldIn: number, stepIn = 1 / 8): string {
  const step = stepIn > 0 ? stepIn : 1 / 8;
  const denom = Math.max(1, Math.round(1 / Math.min(step, 1)));
  const units = Math.round(Math.abs(worldIn) * denom);
  const sign = worldIn < 0 && units > 0 ? "-" : "";
  const perFoot = 12 * denom;
  const feet = Math.floor(units / perFoot);
  const rest = units - feet * perFoot;
  const whole = Math.floor(rest / denom);
  const num = rest - whole * denom;
  let inches = String(whole);
  if (num > 0) {
    const g = gcd(num, denom);
    const frac = `${num / g}/${denom / g}`;
    inches = `${whole} ${frac}`;
  }
  return `${sign}${feet}'-${inches}"`;
}

/**
 * Curly and prime feet and inch marks as plain ' and ": a Mac, a phone or a
 * copy from the plan's PDF types 120’-0" (bughunt 34), and Set scale refused it.
 * Thousands commas go too (thousandsCommas).
 */
export function straightQuotes(text: string): string {
  return thousandsCommas(text.replace(/[’‘′]/g, "'").replace(/[”“″]/g, '"'));
}

/**
 * A comma before three digits as a thousands mark: a site plan's 1,200' reads
 * as 1200' (bughunt 35). Any other comma stays, so 1,5' is still refused.
 */
export function thousandsCommas(text: string): string {
  return text.replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
}

/** A tape's fractions as decimals, so `6'-6 3/4"` and `1/2"` read back: `6'-6.75"`, `0.5"`. */
export function decimalFractions(text: string): string {
  return text
    .replace(/(\d+)(?:\s+|-)(\d+)\/(\d+)/g, (_, whole: string, num: string, den: string) => String(Number(whole) + Number(num) / Number(den)))
    .replace(/(^|[^\d.])(\d+)\/(\d+)/g, (_, lead: string, num: string, den: string) => `${lead}${Number(num) / Number(den)}`);
}

export function formatDimensionLength(paperIn: number, scale: number | null, stepIn = 1 / 8): string {
  if (scale && scale > 0) {
    return formatFeetInchesFraction(paperIn / scale, stepIn);
  }
  return `${paperIn.toFixed(2)}"`;
}

/** Shoelace area of a closed outline, square paper inches. */
export function polygonAreaIn2(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!;
    const q = points[(i + 1) % points.length]!;
    sum += p.xIn * q.yIn - q.xIn * p.yIn;
  }
  return Math.abs(sum) / 2;
}

export function formatArea(paperIn2: number, scale: number | null): string {
  if (scale && scale > 0) {
    const sqft = paperIn2 / (scale * scale) / 144;
    const digits = sqft >= 100 ? 0 : 1;
    return `${sqft.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })} sq ft`;
  }
  return `${paperIn2.toFixed(2)} sq in`;
}

/** Total length of an open run of points, paper inches. */
export function runLengthIn(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i]!.xIn - points[i - 1]!.xIn, points[i]!.yIn - points[i - 1]!.yIn);
  }
  return total;
}

/** The centroid of a closed outline, for the area label. Falls back to the mean. */
export function polygonCentroid(points: readonly Point[]): Point {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!;
    const q = points[(i + 1) % points.length]!;
    const cross = p.xIn * q.yIn - q.xIn * p.yIn;
    a += cross;
    cx += (p.xIn + q.xIn) * cross;
    cy += (p.yIn + q.yIn) * cross;
  }
  if (Math.abs(a) < 1e-9) {
    const n = Math.max(points.length, 1);
    return {
      xIn: points.reduce((s, p) => s + p.xIn, 0) / n,
      yIn: points.reduce((s, p) => s + p.yIn, 0) / n,
    };
  }
  return { xIn: cx / (3 * a), yIn: cy / (3 * a) };
}
