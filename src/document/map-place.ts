import type { Point } from "./geom.ts";
import { INCHES_PER_M } from "./map-geo.ts";
import type { Footprint, Ring } from "./map-sources.ts";
import { standardScales } from "./scale.ts";

/**
 * Where a map picture and a starter outline land on the Sheet (map-sources.ts).
 * Viewport inches throughout, as every Shape is stored.
 */

/** Map width he picks, in feet; the height follows the Viewport's shape. */
export const DEFAULT_MAP_WIDTH_FT = 600;
export const MIN_MAP_WIDTH_FT = 100;
export const MAX_MAP_WIDTH_FT = 5000;

export function requireMapWidthFt(text: string): number {
  const feet = Number(String(text).replace(/[^\d.]/g, ""));
  if (!Number.isFinite(feet) || feet < MIN_MAP_WIDTH_FT || feet > MAX_MAP_WIDTH_FT) {
    throw new Error(`Type a map width from ${MIN_MAP_WIDTH_FT} to ${MAX_MAP_WIDTH_FT} feet.`);
  }
  return feet;
}

/**
 * The engineering scale a map picture snaps to: the largest standard one
 * (1" = 20'-0", 30', 40' ...) at which the picture still fits the Viewport.
 * Null when even 1" = 10'-0" leaves it smaller than the Viewport, or 1" = 100'
 * is too big: then the picture keeps its fitted size.
 */
export function mapScaleFor(viewportWidthIn: number, widthM: number): { paperInPerWorldIn: number; label: string } | null {
  const fit = viewportWidthIn / (widthM * INCHES_PER_M);
  const fitting = standardScales("engineering").filter((scale) => scale.paperInPerWorldIn <= fit + 1e-12);
  return fitting.length ? fitting.reduce((a, b) => (b.paperInPerWorldIn > a.paperInPerWorldIn ? b : a)) : null;
}

/** How meters on the ground map onto the Viewport: a middle point and inches per meter. */
export type GroundFrame = { readonly centerIn: Point; readonly inPerM: number };

export function ringToViewport(ring: Ring, frame: GroundFrame): Point[] {
  return ring.map((p) => ({ xIn: frame.centerIn.xIn + p.x * frame.inPerM, yIn: frame.centerIn.yIn + p.y * frame.inPerM }));
}

/** A footprint's box in meters: its middle and its size. */
export function footprintBox(footprint: Footprint): { mid: { x: number; y: number }; w: number; h: number } {
  const xs = footprint.outer.map((p) => p.x);
  const ys = footprint.outer.map((p) => p.y);
  return {
    mid: { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 },
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

/** The footprint measured from a new origin `dx` east and `dy` south of the old one. */
export function shiftFootprint(footprint: Footprint, dx: number, dy: number): Footprint {
  const move = (ring: Ring): Ring => ring.map((p) => ({ x: p.x - dx, y: p.y - dy }));
  return { ...footprint, outer: move(footprint.outer), inners: footprint.inners.map(move) };
}

/**
 * The map width, in meters, that shows the whole building with a margin
 * round it in a Viewport of this shape: at least what he asked for.
 */
export function mapWidthForBuilding(askedM: number, footprint: Footprint, view: { w: number; h: number }): number {
  const box = footprintBox(footprint);
  return Math.max(askedM, box.w * 1.25, box.h * 1.25 * (view.w / view.h));
}

/**
 * With no map picture: the outline in the middle of the Viewport at the
 * Sheet's Drawing Scale, or, with no scale yet, sized to 60% of it.
 */
export function frameWithoutMap(view: { w: number; h: number }, footprint: Footprint, paperInPerWorldIn: number | null): GroundFrame {
  const box = footprintBox(footprint);
  const inPerM =
    paperInPerWorldIn && paperInPerWorldIn > 0
      ? paperInPerWorldIn * INCHES_PER_M
      : Math.min((view.w * 0.6) / (box.w || 1), (view.h * 0.6) / (box.h || 1));
  return { centerIn: { xIn: view.w / 2 - box.mid.x * inPerM, yIn: view.h / 2 - box.mid.y * inPerM }, inPerM };
}

/** True when every point is inside the Viewport. */
export function insideView(points: readonly Point[], view: { w: number; h: number }): boolean {
  return points.every((p) => p.xIn >= 0 && p.yIn >= 0 && p.xIn <= view.w && p.yIn <= view.h);
}
