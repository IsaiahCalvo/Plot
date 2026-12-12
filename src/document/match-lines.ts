import { distance, MIN_SEGMENT_IN, requirePoint, type Point } from "./geom.ts";
import { boldWidthIn } from "./print-text.ts";
import { drawingNumber } from "./sheet.ts";

/**
 * A match line: where one floor plan Sheet stops and the next picks up, as
 * every CAD set draws it. A thin long-dash short-dash line with a label at
 * each end, "MATCH LINE — SEE B02", naming the Sheet that carries on.
 *
 * It is a Shape (`geom.kind === "matchline"`), so move, turn, copy, mirror,
 * undo and the .plt treat it like a Line. The target is the Sheet's id, not
 * its Drawing Number, so the label follows a renumber (sheet-actions.ts remaps
 * `targetSheetId`), and a deleted target leaves the label as "MATCH LINE".
 */

/** Paper inches: 1 pt, as Schneider Electric's sets print a match line (about 1.0 pt at Arch D). */
export const MATCH_LINE_WEIGHT_IN = 1 / 72;
/** Long dash, gap, short dash, gap, paper inches: the phantom line pattern. */
export const MATCH_LINE_DASH: readonly number[] = [0.5, 0.08, 0.12, 0.08];
export const MATCH_LINE_COLOR = "#111111";
/** Paper type, bold, the size of a sheet note. */
export const MATCH_LINE_TEXT_PT = 9;
/** Paper inches between the line and the bottom of its label. */
export const MATCH_LINE_TEXT_GAP_IN = 0.05;
/** Paper inches from each end of the line to the near end of its label. */
export const MATCH_LINE_END_PAD_IN = 0.12;

export type MatchLineGeom = {
  readonly kind: "matchline";
  readonly a: Point;
  readonly b: Point;
  /** The Sheet the plan carries on to; null until he picks one. */
  readonly targetSheetId: string | null;
};

/** One label: its text centered on `at` (the baseline's middle), turned `angleDeg` clockwise. */
export type MatchLineLabel = { readonly at: Point; readonly angleDeg: number; readonly text: string };

export function parseMatchLineGeom(value: Record<string, unknown>): MatchLineGeom {
  const a = requirePoint(value.a, "Match line start");
  const b = requirePoint(value.b, "Match line end");
  const target = typeof value.targetSheetId === "string" && value.targetSheetId.trim() ? value.targetSheetId.trim() : null;
  return { kind: "matchline", a, b, targetSheetId: target };
}

/** The label's words. A missing or deleted target reads "MATCH LINE" alone. */
export function matchLineText(targetSheetId: string | null, sheetExists: (sheetId: string) => boolean): string {
  return targetSheetId && sheetExists(targetSheetId) ? `MATCH LINE — SEE ${drawingNumber(targetSheetId)}` : "MATCH LINE";
}

/**
 * The turn that runs text along a to b and keeps it upright: in [-90, 90)
 * degrees, clockwise on screen (y down). A line drawn right to left reads the
 * same as one drawn the other way, and a vertical line's words read from the
 * bottom up, from the sheet's right edge, as drafting sets them.
 */
export function uprightAngleDeg(a: Point, b: Point): number {
  let deg = (Math.atan2(b.yIn - a.yIn, b.xIn - a.xIn) * 180) / Math.PI;
  if (deg >= 90 - 1e-9) deg -= 180;
  else if (deg < -90 - 1e-9) deg += 180;
  return Math.abs(deg) < 1e-9 ? 0 : deg;
}

/**
 * Where the labels sit: one near each end, just above the line as he reads
 * it, so it never covers the dashes. A line too short for two labels gets one
 * in the middle.
 */
export function matchLineLabels(geom: Pick<MatchLineGeom, "a" | "b">, text: string, sizePt = MATCH_LINE_TEXT_PT): MatchLineLabel[] {
  const length = distance(geom.a, geom.b);
  if (length < MIN_SEGMENT_IN) return [];
  const angleDeg = uprightAngleDeg(geom.a, geom.b);
  const rad = (angleDeg * Math.PI) / 180;
  // Along the text, and "up" from it: the reader's up, which is -y turned by the angle.
  const along = { xIn: Math.cos(rad), yIn: Math.sin(rad) };
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const lift = MATCH_LINE_TEXT_GAP_IN;
  const half = boldWidthIn(text, sizePt) / 2;
  const mid = { xIn: (geom.a.xIn + geom.b.xIn) / 2, yIn: (geom.a.yIn + geom.b.yIn) / 2 };
  const at = (s: number): Point => ({ xIn: mid.xIn + along.xIn * s + up.xIn * lift, yIn: mid.yIn + along.yIn * s + up.yIn * lift });
  const reach = length / 2 - MATCH_LINE_END_PAD_IN - half;
  // Two labels need room for both with a clear stretch of line between them.
  if (reach - half < 0.25) return [{ at: at(0), angleDeg, text }];
  return [
    { at: at(-reach), angleDeg, text },
    { at: at(reach), angleDeg, text },
  ];
}
