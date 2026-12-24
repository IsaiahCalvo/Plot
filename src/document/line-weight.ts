import { MAX_WEIGHT_IN, type StrokeStyle } from "./shapes.ts";

/**
 * A line's thickness as Survey says it: in points, 72 to the inch. The job file
 * keeps inches. Survey's twelve picks (AnnotationSizeControl.jsx), and its
 * slider's scale, where the thin widths take most of the track.
 */
export const WEIGHTS_PT: readonly number[] = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 32, 50];
/** Thinner than Survey's 1 pt: a drawing's own hairlines are 0.6 pt. */
export const MIN_WEIGHT_PT = 0.5;
export const MAX_WEIGHT_PT = Math.round(MAX_WEIGHT_IN * 72);

/** 0.0278 in reads "2"; 0.015 in reads "1.1". */
export function weightPt(weightIn: number): number {
  return Math.round(weightIn * 72 * 10) / 10;
}

export function weightLabel(weightIn: number): string {
  return `${weightPt(weightIn)} pt`;
}

export function weightInOf(pt: number): number {
  return pt / 72;
}

/** A typed thickness ("2", "2.5 pt"), kept inside Plot's limits; null when it is no number. */
export function readWeightPt(text: string): number | null {
  const raw = text.trim().replace(/\s*(pt|points?)$/i, "");
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(raw)) return null;
  return Math.min(MAX_WEIGHT_PT, Math.max(MIN_WEIGHT_PT, Math.round(Number(raw) * 10) / 10));
}

const LO = WEIGHTS_PT[0]!;
const HI = WEIGHTS_PT[WEIGHTS_PT.length - 1]!;

/** Survey's `sizeSliderValueAt`: half points under 10, whole points above. */
export function sliderPtAt(at: number): number {
  const raw = LO * (HI / LO) ** Math.min(1, Math.max(0, at));
  const step = raw < 10 ? 0.5 : 1;
  return Math.min(HI, Math.max(LO, Math.round(raw / step) * step));
}

/** Where a thickness sits on the slider, 0 to 1. */
export function sliderAtPt(pt: number): number {
  return Math.log(Math.min(HI, Math.max(LO, pt)) / LO) / Math.log(HI / LO);
}

/** The next thickness an arrow key gives. */
export function stepPt(pt: number, by: 1 | -1): number {
  const step = (by > 0 ? pt : pt - 0.5) < 10 ? 0.5 : 1;
  return Math.min(MAX_WEIGHT_PT, Math.max(MIN_WEIGHT_PT, Math.round((pt + by * step) * 10) / 10));
}

/** One thickness for the lot, or null when they differ. */
export function commonPt(strokes: readonly StrokeStyle[]): number | null {
  const first = strokes[0] ? weightPt(strokes[0].weightIn) : null;
  return strokes.every((stroke) => weightPt(stroke.weightIn) === first) ? first : null;
}
