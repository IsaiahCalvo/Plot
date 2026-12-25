import type { PlanLine } from "./plan-text.ts";

/**
 * Lines of words that a `page render --crop` box cuts through at its left or right edge. A wrapped table cell's short
 * last line ("hardware.") can sit wholly left of a crop that starts inside its column, while the longer lines above it
 * cross the edge: the picture then shows the row a line short. Blind test 01 rounds 3 and 4 read that as a cut-off row
 * (`--crop 8,1,4,5` on A03, whose RFI Description column starts at 7.4 in). The reply names the cut lines and the
 * crop that shows them whole, so nobody reads a picture's edge as a page fault.
 */
export type Crop = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
export type CropCuts = { readonly left: number; readonly right: number; readonly lines: readonly string[]; readonly wider: Crop };

const PT = 72;
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Null when no line crosses a side edge of the crop. `lines` are in page points from the top left, as plan-text gives them. */
export function cropCuts(lines: readonly PlanLine[], crop: Crop, paper: { readonly widthIn: number; readonly heightIn: number }): CropCuts | null {
  const right = crop.x + crop.w;
  const bottom = crop.y + crop.h;
  const inBand = (line: PlanLine) => {
    const base = line.y / PT;
    const top = base - line.size / PT;
    return base > crop.y && top < bottom;
  };
  const span = (line: PlanLine) => ({ from: line.x / PT, to: (line.x + line.w) / PT });
  const leftCut = lines.filter((line) => inBand(line) && span(line).from < crop.x - 0.005 && span(line).to > crop.x + 0.005);
  const rightCut = lines.filter((line) => inBand(line) && span(line).from < right - 0.005 && span(line).to > right + 0.005);
  if (leftCut.length === 0 && rightCut.length === 0) return null;
  const x = Math.max(0, Math.min(crop.x, ...leftCut.map((line) => span(line).from - 0.05)));
  const end = Math.min(paper.widthIn, Math.max(right, ...rightCut.map((line) => span(line).to + 0.05)));
  const seen = [...new Set([...leftCut, ...rightCut].map((line) => line.text.trim()))];
  return { left: leftCut.length, right: rightCut.length, lines: seen.slice(0, 5), wider: { x: round2(x), y: crop.y, w: round2(end - x), h: crop.h } };
}

/** "3 lines run past the crop's left edge, so the picture cuts their words. To see them whole: --crop 7.36,1,4.64,5." */
export function cropCutsNote(cuts: CropCuts): string {
  const n = cuts.left + cuts.right;
  const edge = cuts.left > 0 && cuts.right > 0 ? "left and right edges" : cuts.left > 0 ? "left edge" : "right edge";
  const box = `${cuts.wider.x},${cuts.wider.y},${cuts.wider.w},${cuts.wider.h}`;
  return `${n} line${n === 1 ? " runs" : "s run"} past the crop's ${edge}, so the picture cuts ${n === 1 ? "its" : "their"} words. A wrapped cell's last line can sit wholly outside the crop. To see them whole: --crop ${box}.`;
}
