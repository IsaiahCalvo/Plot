import { CLOUD_SCALLOP_IN } from "./cloud.ts";
import { asPrinted, onThisPaper } from "./line-weight.ts";
import type { StrokeStyle } from "./shapes.ts";

/**
 * A cloud line's bump size as Survey says it (cloudBorderGeometry.js): a number from 1,
 * each step 14 pt of the printed page, never wider than 80 pt. A new cloud starts at 2.
 */
const STEP_PT = 14;
const WIDEST_PT = 80;
/** From here on every number draws the same bump, so the field stops at it. */
export const MAX_BUMP = Math.ceil(WIDEST_PT / STEP_PT);

export function bumpInOf(level: number): number {
  return onThisPaper(Math.min(WIDEST_PT, STEP_PT * level) / 72);
}

export function bumpLevel(stroke: Pick<StrokeStyle, "bumpIn">): number {
  return Math.min(MAX_BUMP, Math.max(1, Math.round((asPrinted(stroke.bumpIn ?? CLOUD_SCALLOP_IN) * 72) / STEP_PT)));
}

/** A typed bump size; null when it is no number. */
export function readBump(text: string): number | null {
  const raw = text.trim();
  return /^\d+$/.test(raw) && Number(raw) > 0 ? Math.min(MAX_BUMP, Number(raw)) : null;
}

/** A cloud just made: the bump it already carries, else Survey's own size on this paper. */
export function withCloudBump<T extends Partial<StrokeStyle>>(stroke: T): T {
  return stroke.bumpIn === undefined ? { ...stroke, bumpIn: bumpInOf(2) } : stroke;
}
