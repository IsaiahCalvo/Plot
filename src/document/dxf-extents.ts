import { pathPoints, type DxfPath, type DxfText, type Pt } from "./dxf-geom.ts";

/** A box in drawing units. */
export type DxfBox = { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number };

/** About how wide a word is in capital heights: Helvetica's average letter is 0.6 of its size. */
const LETTER = 0.6 / 0.718;

/** The corners a text covers, roughly: enough to keep it on the page. */
export function textCorners(text: DxfText): Pt[] {
  const tallest = text.height * Math.max(...(text.sizes ?? [1]));
  const letter = tallest * LETTER * text.widthFactor;
  const longest = Math.max(...text.lines.map((line) => line.length));
  const w = text.fit ? text.fit.across : text.wrap > 0 ? Math.min(text.wrap, longest * letter) : longest * letter;
  // MTEXT wraps each line to its box: count the lines it breaks into, so the last ones stay on the page.
  const perLine = text.wrap > 0 ? Math.max(1, Math.floor(text.wrap / letter)) : Infinity;
  const count = text.lines.reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
  const h = tallest + (count - 1) * tallest * text.spacing;
  const x0 = text.h === "left" ? 0 : text.h === "center" ? -w / 2 : -w;
  const y1 = text.v === "top" ? 0 : text.v === "middle" ? h / 2 : text.v === "bottom" ? h : tallest;
  const [c, s] = [Math.cos(text.rotation), Math.sin(text.rotation)];
  return [[x0, y1], [x0 + w, y1], [x0, y1 - h], [x0 + w, y1 - h]].map(([x, y]) => ({ x: text.at.x + x! * c - y! * s, y: text.at.y + x! * s + y! * c }));
}

function boxOf(points: readonly Pt[]): DxfBox | null {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return minX <= maxX ? { minX, minY, maxX, maxY } : null;
}

export function dxfExtents(paths: readonly DxfPath[], texts: readonly DxfText[]): DxfBox | null {
  const boxes = [...paths.map((p) => boxOf(pathPoints(p))), ...texts.map((t) => boxOf(textCorners(t)))].filter((b): b is DxfBox => b !== null);
  return boxOf(boxes.flatMap((b) => [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.maxY }]));
}

function quantile(sorted: readonly number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))]!;
}

/**
 * Leave out shapes far off the plan: a stray line a mile away (an old block, a
 * survey point) would shrink the whole floor to a dot. The plan is where nearly
 * every shape sits; a shape wholly outside that, plus half its size again, goes.
 */
export function dropFarOff(paths: DxfPath[], texts: DxfText[]): { paths: DxfPath[]; texts: DxfText[]; farOff: number } {
  const pathBoxes = paths.map((p) => boxOf(pathPoints(p)));
  const textBoxes = texts.map((t) => boxOf(textCorners(t)));
  const all = [...pathBoxes, ...textBoxes].filter((b): b is DxfBox => b !== null);
  if (all.length < 20) return { paths, texts, farOff: 0 };
  const xs = all.map((b) => (b.minX + b.maxX) / 2).sort((a, b) => a - b);
  const ys = all.map((b) => (b.minY + b.maxY) / 2).sort((a, b) => a - b);
  const [x0, x1, y0, y1] = [quantile(xs, 0.005), quantile(xs, 0.995), quantile(ys, 0.005), quantile(ys, 0.995)];
  const pad = Math.max(x1 - x0, y1 - y0) * 0.5;
  const core = { minX: x0 - pad, minY: y0 - pad, maxX: x1 + pad, maxY: y1 + pad };
  const outside = (b: DxfBox | null): boolean => !b || b.maxX < core.minX || b.minX > core.maxX || b.maxY < core.minY || b.minY > core.maxY;
  const keptPaths = paths.filter((_, i) => !outside(pathBoxes[i]!));
  const keptTexts = texts.filter((_, i) => !outside(textBoxes[i]!));
  return { paths: keptPaths, texts: keptTexts, farOff: paths.length - keptPaths.length + texts.length - keptTexts.length };
}
