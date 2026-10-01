import type { Box } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";

/**
 * Rayon's smart guides: while a pick is dragged, its left, center and right
 * (and top, middle and bottom) pull onto the same lines of the other work on
 * the Sheet, and a magenta line with tick marks shows each alignment.
 * Pure geometry in inches; the pull distance comes in already in inches.
 */

export type GuideLine = {
  readonly axis: "x" | "y";
  /** Where the guide runs: an x for a vertical guide, a y for a horizontal one. */
  readonly at: number;
  readonly from: number;
  readonly to: number;
  /** The aligned points along the guide, where the ticks go. */
  readonly ticks: readonly number[];
};

export type GuideResult = { readonly dx: number; readonly dy: number; readonly lines: readonly GuideLine[] };

function stops(box: Box, axis: "x" | "y"): number[] {
  const start = axis === "x" ? box.xIn : box.yIn;
  const size = axis === "x" ? box.widthIn : box.heightIn;
  return [start, start + size / 2, start + size];
}

function span(box: Box, axis: "x" | "y"): [number, number] {
  return axis === "x" ? [box.yIn, box.yIn + box.heightIn] : [box.xIn, box.xIn + box.widthIn];
}

function pull(moving: Box, targets: readonly Box[], axis: "x" | "y", tolIn: number): { d: number; at: number[] } | null {
  let best: { d: number; at: number[] } | null = null;
  for (const target of targets) {
    for (const mine of stops(moving, axis)) {
      for (const theirs of stops(target, axis)) {
        const d = theirs - mine;
        if (Math.abs(d) > tolIn) {
          continue;
        }
        if (!best || Math.abs(d) < Math.abs(best.d) - 1e-9) {
          best = { d, at: [theirs] };
        } else if (Math.abs(d - best.d) < 1e-9 && !best.at.includes(theirs)) {
          best.at.push(theirs);
        }
      }
    }
  }
  return best;
}

/** How far to nudge `moving` so it lands on the nearest alignments, and the guides to draw. */
export function alignGuides(moving: Box, targets: readonly Box[], tolIn: number): GuideResult {
  const px = pull(moving, targets, "x", tolIn);
  const py = pull(moving, targets, "y", tolIn);
  const dx = px?.d ?? 0;
  const dy = py?.d ?? 0;
  const moved: Box = { ...moving, xIn: moving.xIn + dx, yIn: moving.yIn + dy };
  const lines: GuideLine[] = [];
  const build = (axis: "x" | "y", at: readonly number[]): void => {
    for (const line of at) {
      const hits = targets.filter((target) => stops(target, axis).some((stop) => Math.abs(stop - line) < 1e-6));
      const [m0, m1] = span(moved, axis);
      let from = m0;
      let to = m1;
      const ticks = [m0, m1];
      for (const hit of hits) {
        const [t0, t1] = span(hit, axis);
        from = Math.min(from, t0);
        to = Math.max(to, t1);
        ticks.push(t0, t1);
      }
      lines.push({ axis, at: line, from, to, ticks });
    }
  };
  build("x", px?.at ?? []);
  build("y", py?.at ?? []);
  return { dx, dy, lines };
}

/** The guides as SVG in the overlay's user units. `scale` is screen px per user unit. */
export function guidesSvg(lines: readonly GuideLine[], scale: number): string {
  const one = 1 / Math.max(scale, 0.01);
  const tick = 3 * one;
  return lines
    .map((line) => {
      const at = line.at * PX_PER_IN;
      const a = line.from * PX_PER_IN;
      const b = line.to * PX_PER_IN;
      const body =
        line.axis === "x"
          ? `<line class="guide-line" x1="${at}" y1="${a}" x2="${at}" y2="${b}" stroke-width="${one}" />`
          : `<line class="guide-line" x1="${a}" y1="${at}" x2="${b}" y2="${at}" stroke-width="${one}" />`;
      const marks = line.ticks
        .map((t) => {
          const [x, y] = line.axis === "x" ? [at, t * PX_PER_IN] : [t * PX_PER_IN, at];
          return `<path class="guide-tick" stroke-width="${one}" d="M${x - tick} ${y - tick} L${x + tick} ${y + tick} M${x + tick} ${y - tick} L${x - tick} ${y + tick}" />`;
        })
        .join("");
      return body + marks;
    })
    .join("");
}
