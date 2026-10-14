import { parseTypedLength } from "./canvas-feedback.ts";

/**
 * Lengths for Walls and Openings, said the way the Sheet measures them. With a
 * Drawing Scale it is the building: feet and inches to the eighth, as a plan is
 * dimensioned. Without one it is paper inches, labeled so.
 */

function eighths(inches: number): string {
  const total = Math.round(inches * 8);
  const whole = Math.floor(total / 8);
  const frac = total % 8;
  if (frac === 0) {
    return `${whole}`;
  }
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(frac, 8);
  return whole === 0 ? `${frac / d}/${8 / d}` : `${whole} ${frac / d}/${8 / d}`;
}

/** A thickness: `6"` or `4 7/8"` of building, or `0.125"` of paper. */
export function formatThickness(paperIn: number, scale: number | null): string {
  if (scale && scale > 0) {
    return `${eighths(paperIn / scale)}"`;
  }
  return `${Number(paperIn.toFixed(3))}"`;
}

/** A length along a wall: `12'-6"` of building, or `2.50"` of paper. */
export function formatSpan(paperIn: number, scale: number | null): string {
  if (scale && scale > 0) {
    const world = Math.max(0, paperIn / scale);
    const feet = Math.floor(world / 12 + 1e-9);
    const rest = world - feet * 12;
    const shown = eighths(rest);
    // 1'-0 7/8", not 1'-7/8", as the Drawing Scale label is written (bug hunt 10; UI audit 41).
    return shown === "12" ? `${feet + 1}'-0"` : `${feet}'-${shown.includes(" ") || !shown.includes("/") ? shown : `0 ${shown}`}"`;
  }
  return `${paperIn.toFixed(2)}"`;
}

/**
 * A Shape's run for the panel (critique 6, finding 10): on a scaled Sheet the
 * building length first, the way a contractor counts cable, then the paper
 * length; on a No scale Sheet the paper length alone.
 */
export function formatRunLength(paperIn: number, scale: number | null): string {
  const paper = `${Number(paperIn.toFixed(2))} in`;
  return scale && scale > 0 ? `${formatSpan(paperIn, scale)} (${paper})` : paper;
}

/**
 * A typed thickness in paper inches. A bare number is inches here (a wall is
 * 6, not 6 feet); `0'-6"`, `6"` and `6 in` read as a tape does. Null when it is
 * not a length.
 */
export function parseThickness(text: string, scale: number | null): number | null {
  const raw = text.trim();
  const fraction = /^(\d+)?\s*(\d+)\/(\d+)\s*(?:"|in)?$/i.exec(raw);
  let inches: number | null = null;
  if (/^\d+(?:\.\d+)?\s*(?:"|in)?$/i.test(raw)) {
    inches = Number.parseFloat(raw);
  } else if (fraction && Number(fraction[3]) > 0) {
    inches = Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  } else {
    return parseTypedLength(raw, scale);
  }
  if (!Number.isFinite(inches) || inches <= 0) {
    return null;
  }
  return scale && scale > 0 ? inches * scale : inches;
}

/** A typed span (length, width, offset) in paper inches: the Distance pill's rules. */
export function parseSpan(text: string, scale: number | null): number | null {
  return parseTypedLength(text, scale);
}

export function unitWord(scale: number | null, thickness = false): string {
  if (scale && scale > 0) {
    return thickness ? "in" : "ft/in";
  }
  return "in";
}
