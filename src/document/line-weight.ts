import type { StrokeStyle } from "./shapes.ts";

/**
 * A line's thickness as Survey says it: in points, 72 to the inch of the printed
 * page. The job file keeps inches of the 36 x 24 Page. Survey's twelve picks (AnnotationSizeControl.jsx), and its
 * slider's scale, where the thin widths take most of the track.
 */
export const WEIGHTS_PT: readonly number[] = [1, 2, 3, 4, 6, 8, 10, 12, 16, 20, 32, 50];
/** Thinner than Survey's 1 pt: a drawing's own hairlines are 0.6 pt. */
export const MIN_WEIGHT_PT = 0.5;
/** Survey's thickest. */
export const MAX_WEIGHT_PT = 50;

/** Page inches to one printed inch: 1 on Arch D, 24/11 on 11x17. Set with the zoom's (shell/real-size.ts). */
let perPrinted = 1;

export function setWeightPaper(pagePerPrinted: number): void {
  perPrinted = pagePerPrinted;
}

/** A printed length as the Page's own inches: what "2 pt" is on this job's paper. */
export function onThisPaper(printedIn: number): number {
  return printedIn * perPrinted;
}

export function asPrinted(pageIn: number): number {
  return pageIn / perPrinted;
}

/** 0.0278 in reads "2" on Arch D; on 11x17 it takes 0.0606 in to print 2 pt. */
export function weightPt(weightIn: number): number {
  return Math.round(asPrinted(weightIn) * 72 * 10) / 10;
}

export function weightLabel(weightIn: number): string {
  return `${weightPt(weightIn)} pt`;
}

export function weightInOf(pt: number): number {
  return onThisPaper(pt / 72);
}

/** A typed thickness ("2", "2.5 pt"), kept inside Plot's limits; null when it is no number. */
export function readWeightPt(text: string): number | null {
  const raw = text.trim().replace(/\s*(pt|points?)$/i, "");
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(raw)) return null;
  return Math.min(MAX_WEIGHT_PT, Math.max(MIN_WEIGHT_PT, Math.round(Number(raw) * 10) / 10));
}

/** The eraser's picks, Survey's; only whole points. */
export const ERASE_SIZES_PT: readonly number[] = [1, 4, 8, 12, 16, 24, 32, 48, 64, 80, 100];

/** Survey's `sizeSliderValueAt`: half points under 10, whole points above. The eraser's are all whole. */
export function sliderPtAt(at: number, picks: readonly number[] = WEIGHTS_PT, whole = false): number {
  const lo = picks[0]!;
  const hi = picks.at(-1)!;
  const raw = lo * (hi / lo) ** Math.min(1, Math.max(0, at));
  const step = raw < 10 && !whole ? 0.5 : 1;
  return Math.min(hi, Math.max(lo, Math.round(raw / step) * step));
}

/** Where a thickness sits on the slider, 0 to 1. */
export function sliderAtPt(pt: number, picks: readonly number[] = WEIGHTS_PT): number {
  const lo = picks[0]!;
  const hi = picks.at(-1)!;
  return Math.log(Math.min(hi, Math.max(lo, pt)) / lo) / Math.log(hi / lo);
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
