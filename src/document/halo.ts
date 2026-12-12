/**
 * The white halo every label on the plan wears, on the desk and in the PDF:
 * Device tags, dimension text, room names and areas, Marker numbers, and the
 * words of a Text box with no background. A stroke this share of the type size
 * wide, painted under the letters, so about a fifth of the size shows each side.
 */
export const HALO_RATIO = 0.4;
export const HALO_COLOR = "#ffffff";

/** The halo's stroke width in points for type of `sizePt`, never under 2 pt. */
export function haloWidthPt(sizePt: number): number {
  return Math.max(sizePt * HALO_RATIO, 2);
}
