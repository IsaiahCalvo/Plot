import type { Underlay, UnderlayPageScale } from "./underlay.ts";

/**
 * Replacing an Underlay, the way Bluebeam's Replace Page keeps a calibration:
 * when the new page is the same size as the old one, it sits in the same
 * place at the same size and keeps the Drawing Scale and its look. A page of another size
 * keeps it only when he says so (`keepScale`), or when the same PDF already
 * carries a scale for that page (calibrated with "all pages").
 *
 * The scale holds because the paper inches per PDF unit stay the same: the
 * new page is placed at the old page's inches-per-unit, from the old corner.
 */

const SAME_SIZE = 0.005;

export function sameUnderlaySize(a: { width: number; height: number }, b: { width: number; height: number }): boolean {
  return Math.abs(a.width - b.width) <= a.width * SAME_SIZE && Math.abs(a.height - b.height) <= a.height * SAME_SIZE;
}

/** The same page drawn at another size: a half-size print, or a scan with more pixels. */
export function sameUnderlayShape(a: { width: number; height: number }, b: { width: number; height: number }): boolean {
  return Math.abs((a.width * b.height) / (a.height * b.width) - 1) <= SAME_SIZE;
}

/** `next` in the old plan's box, with its scale, crop and look: every spot on the plan stays where it is on the paper. */
export function inOldBox(old: Underlay, next: Underlay): Underlay {
  const scale = scaleFor(old, old.source.page);
  const x = next.source.width / old.source.width, y = next.source.height / old.source.height;
  return {
    ...next, placement: old.placement, layerId: old.layerId, pageScales: scale ? [{ ...scale, page: next.source.page }] : [],
    ...(old.display ? { display: old.display } : {}),
    ...(old.clip ? { clip: { x0: old.clip.x0 * x, y0: old.clip.y0 * y, x1: old.clip.x1 * x, y1: old.clip.y1 * y } } : {}),
  };
}

function scaleFor(underlay: Underlay, page: number): UnderlayPageScale | null {
  return underlay.pageScales.find((scale) => scale.page === page) ?? null;
}

/** The old page's scale, if replacing it with `next` could keep one. For the "keep it?" question. */
export function carriedScaleLabel(old: Underlay, next: { width: number; height: number }): { label: string; sameSize: boolean } | null {
  const scale = scaleFor(old, old.source.page);
  return scale ? { label: scale.label, sameSize: sameUnderlaySize(old.source, next) } : null;
}

/** The scale's two points, in paper inches on the placed plan. */
function spanOn(placement: { widthIn: number; heightIn: number }, scale: UnderlayPageScale): number {
  return Math.hypot((scale.b.u - scale.a.u) * placement.widthIn, (scale.b.v - scale.a.v) * placement.heightIn);
}

export function carryUnderlayScale(
  old: Underlay,
  next: Underlay,
  keepScale?: boolean,
): { drawingScale: string | null; underlay: Underlay } | null {
  const sameFile = old.source.bytesBase64 === next.source.bytesBase64 && old.source.kind === next.source.kind;
  const known = sameFile ? scaleFor(old, next.source.page) : null;
  const current = scaleFor(old, old.source.page);
  const sameSize = sameUnderlaySize(old.source, next.source);
  const k = old.placement.widthIn / old.source.width;
  const placement = {
    xIn: old.placement.xIn,
    yIn: old.placement.yIn,
    widthIn: next.source.width * k,
    heightIn: next.source.height * k,
  };
  // A same-size page keeps how the old one was set to look (Faded, Photo, Color, contrast): a cleaned copy of a
  // scan is the same drawing.
  const look = sameSize && old.display ? { display: old.display } : {};
  // A picture with no scale (a scan nobody calibrated) still keeps its place and size when the new file is the
  // same size: a levelled copy of Avon's scan was fitted afresh and every Device sat off its room (look pass 12).
  if (keepScale !== false && !known && !current && sameSize) {
    return { drawingScale: null, underlay: { ...next, ...look, placement, pageScales: [], layerId: old.layerId } };
  }
  if (keepScale === false || (!known && !current) || (!known && !sameSize && keepScale !== true)) {
    return null;
  }
  const kept = sameFile ? old.pageScales.filter((scale) => scale.page !== next.source.page) : [];
  const scale = known ?? { ...current!, page: next.source.page, ...(sameSize ? {} : { worldInches: spanOn(placement, current!) / current!.paperInPerWorldIn }) };
  return {
    drawingScale: scale.label,
    underlay: { ...next, ...look, placement, pageScales: [...kept, scale], layerId: old.layerId },
  };
}
