import type { Point } from "./geom.ts";
import type { Underlay, UnderlayPlacement, UnderlaySource } from "./underlay.ts";

/**
 * Crop plan: AutoCAD's XCLIP / PDFCLIP on the floor plan. An architect's page
 * carries a title block, key plan, code boxes and notes around the plan; a
 * rectangular boundary hides everything outside it, on the desk and in print.
 *
 * The boundary is kept in the page's own units (PDF points, or an image's
 * pixels), from the top left of the page as it shows (after /Rotate), so it
 * holds when the plan is moved, scaled or placed again. Nothing about the
 * plan's placement changes: the page stays where it was, only less of it shows.
 */
export type UnderlayClip = {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
};

/** The smallest boundary, as a share of the page's side: a stray click is not a crop. */
const MIN_SHARE = 0.01;
/** A boundary this close to the page's edges is the whole page: no crop. */
const WHOLE = 1e-4;

/** The boundary in order and on the page; throws when it is too small to keep. */
export function normalizeClip(clip: UnderlayClip, source: Pick<UnderlaySource, "width" | "height">): UnderlayClip | null {
  const values = [clip.x0, clip.y0, clip.x1, clip.y1];
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    throw new Error("The crop needs four numbers: x0, y0, x1, y1.");
  }
  const clamp = (value: number, max: number): number => Math.min(max, Math.max(0, value));
  const x0 = clamp(Math.min(clip.x0, clip.x1), source.width);
  const x1 = clamp(Math.max(clip.x0, clip.x1), source.width);
  const y0 = clamp(Math.min(clip.y0, clip.y1), source.height);
  const y1 = clamp(Math.max(clip.y0, clip.y1), source.height);
  if (x1 - x0 < source.width * MIN_SHARE || y1 - y0 < source.height * MIN_SHARE) {
    throw new Error("Pick two corners farther apart, on the floor plan.");
  }
  const whole = x0 <= source.width * WHOLE && y0 <= source.height * WHOLE && x1 >= source.width * (1 - WHOLE) && y1 >= source.height * (1 - WHOLE);
  return whole ? null : { x0, y0, x1, y1 };
}

/** A stored boundary, or undefined when it is missing or damaged (an older job has none). */
export function parseUnderlayClip(value: unknown, source: Pick<UnderlaySource, "width" | "height">): UnderlayClip | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  try {
    return normalizeClip({ x0: record.x0 as number, y0: record.y0 as number, x1: record.x1 as number, y1: record.y1 as number }, source) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The Underlay with this boundary, or with none for null. */
export function withUnderlayClip(underlay: Underlay, clip: UnderlayClip | null): Underlay {
  const { clip: _old, ...rest } = underlay;
  const next = clip ? normalizeClip(clip, underlay.source) : null;
  return next ? { ...rest, clip: next } : rest;
}

/** The boundary as shares of the page, 0 to 1 each way; the whole page with no crop. */
export function clipUv(underlay: Underlay): { u0: number; v0: number; u1: number; v1: number } {
  const clip = underlay.clip;
  const { width, height } = underlay.source;
  if (!clip || !(width > 0) || !(height > 0)) return { u0: 0, v0: 0, u1: 1, v1: 1 };
  return { u0: clip.x0 / width, v0: clip.y0 / height, u1: clip.x1 / width, v1: clip.y1 / height };
}

/** The part of the plan that shows, in Viewport inches: the placement itself with no crop. */
export function shownPlacement(underlay: Underlay): UnderlayPlacement {
  const p = underlay.placement;
  if (!underlay.clip) return p;
  const r = clipUv(underlay);
  return { xIn: p.xIn + r.u0 * p.widthIn, yIn: p.yIn + r.v0 * p.heightIn, widthIn: (r.u1 - r.u0) * p.widthIn, heightIn: (r.v1 - r.v0) * p.heightIn };
}

/** Two corners picked on the desk (Viewport inches) as a boundary in the page's units. */
export function clipFromPoints(underlay: Underlay, a: Point, b: Point): UnderlayClip {
  const p = underlay.placement;
  const { width, height } = underlay.source;
  const u = (xIn: number): number => ((xIn - p.xIn) / p.widthIn) * width;
  const v = (yIn: number): number => ((yIn - p.yIn) / p.heightIn) * height;
  return { x0: u(a.xIn), y0: v(a.yIn), x1: u(b.xIn), y1: v(b.yIn) };
}

/** True when the two corners frame some of the page at all. */
export function cornersTouchPlan(underlay: Underlay, a: Point, b: Point): boolean {
  const p = underlay.placement;
  const x0 = Math.min(a.xIn, b.xIn), x1 = Math.max(a.xIn, b.xIn), y0 = Math.min(a.yIn, b.yIn), y1 = Math.max(a.yIn, b.yIn);
  return x1 > p.xIn && x0 < p.xIn + p.widthIn && y1 > p.yIn && y0 < p.yIn + p.heightIn;
}
