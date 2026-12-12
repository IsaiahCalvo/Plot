/**
 * The scale a drawing's graphic scale bar shows, read off the numbers printed under it (blind test 5 job 01: the
 * Red Bank bid set's layout page prints "GRAPHIC SCALE" over 40, 0, 20, 40, 80 and "1 inch = 40 ft." with the 40
 * in its own word box, so no scale note reads whole). A civil set draws the bar as lines, but its numbers sit on one
 * baseline, spaced by the feet they mark: 80 ft over 143.5 pt is 1 inch = 40 ft.
 */

export type ScaleWords = { readonly text: string; readonly cx: number; readonly cy: number; readonly size: number };

/** Feet an inch on an engineer's scale: a bar that reads within 4 % of one snaps to it. */
const ENGINEER_FEET = [5, 10, 20, 30, 40, 50, 60, 80, 100, 200, 300, 400, 500, 1000];

const NUMBER = /^\d+(?:\.\d+)?$/;

/**
 * Paper inches per real inch from a graphic scale bar, or null when the page shows none Plot can read. The bar is a
 * "GRAPHIC SCALE" (or "SCALE") label with a 0 and at least two larger numbers on one baseline near it; the numbers
 * right of the 0 must fall in a straight line, a set number of feet a point.
 */
export function graphicScaleOf(lines: readonly ScaleWords[]): number | null {
  const labels = lines.filter((line) => /^(?:graphic\s+)?scale$/i.test(line.text.trim()));
  const numbers = lines.filter((line) => NUMBER.test(line.text.trim()));
  for (const label of labels) {
    const reach = Math.max(label.size, 6) * 12;
    const near = numbers.filter((n) => Math.abs(n.cy - label.cy) <= reach && Math.abs(n.cx - label.cx) <= reach * 3);
    for (const zero of near.filter((n) => Number(n.text) === 0)) {
      const row = near
        .filter((n) => Math.abs(n.cy - zero.cy) <= Math.max(zero.size, n.size) * 0.4 && n.cx > zero.cx && Number(n.text) > 0)
        .sort((a, b) => a.cx - b.cx);
      if (row.length < 2) continue;
      const rising = row.every((n, i) => i === 0 || Number(n.text) > Number(row[i - 1]!.text));
      if (!rising) continue;
      const last = row[row.length - 1]!;
      const feetPerPt = Number(last.text) / (last.cx - zero.cx);
      if (!(feetPerPt > 0) || !Number.isFinite(feetPerPt)) continue;
      // Every mark must sit where the line through 0 and the last one puts it (within 6 % of the bar).
      const span = last.cx - zero.cx;
      if (!row.every((n) => Math.abs((n.cx - zero.cx) - Number(n.text) / feetPerPt) <= span * 0.06)) continue;
      const feetPerInch = feetPerPt * 72;
      const snapped = ENGINEER_FEET.find((feet) => Math.abs(feet - feetPerInch) / feet <= 0.04) ?? feetPerInch;
      return 1 / (snapped * 12);
    }
  }
  return null;
}
