import type { PathSeg } from "./symbols/types.ts";
import { productModel, placeStencilView } from "./symbols/products/index.ts";
import { edges, leafOf, px, py, type DoorView } from "./door-view.ts";
import type { Prim } from "./geometry.ts";
import type { PartSpec } from "./types.ts";

/**
 * A lock's own trim on the door elevations, drawn from the maker's stencil
 * (Hazlet gap 20: the wireless lock elevations showed only key circles on a
 * blank door). The entry face shows the outside trim (the stencil's front
 * view), the exit face the inside trim (its back view), with the lever's hub
 * at the lock height and the maker's backset in from the latch edge.
 */

type Trim = {
  /** The lever hub in each view, stencil inches from its top left, measured off the maker's drawing. */
  readonly hub: { readonly front: readonly [number, number]; readonly back: readonly [number, number] };
  /** Which way each view's lever points: -1 left, 1 right. */
  readonly lever: { readonly front: -1 | 1; readonly back: -1 | 1 };
  /** Latch edge to the lever's centre (the backset), inches. */
  readonly backsetIn: number;
};

const TRIMS: Readonly<Record<string, Trim>> = {
  // Schlage AD-400 data sheet 104446 p.2 (stencil schlage/AD-400): outside trim 3.44 x 9.46, inside 3.44 x 14.38,
  // lever hub at the escutcheon's centre line; 2-3/4" standard backset (same sheet, Cylindrical).
  "schlage/AD-400": { hub: { front: [4.94, 6.96], back: [1.72, 8.94] }, lever: { front: -1, back: 1 }, backsetIn: 2.75 },
};

/** True when the lock draws its own trim, so the door leaves off Schneider's plain lever. */
export function hasTrimArt(part: PartSpec | undefined): boolean {
  return !!part?.stencil && part.stencil.model in TRIMS;
}

/** Mirror a view's paths left to right inside its width. */
function mirrored(segs: PathSeg[], width: number): PathSeg[] {
  return segs.map((sg): PathSeg => {
    if (sg[0] === "Z") return sg;
    const v = (sg.slice(1) as number[]).map((n, i) => (i % 2 === 0 ? width - n : n));
    return [sg[0], ...v] as PathSeg;
  });
}

/** The lock's trim on one face of the door, or nothing when it has no trim art. */
export function lockTrimArt(v: DoorView, part: PartSpec, lockIn: number): Prim[] {
  if (!hasTrimArt(part)) return [];
  const trim = TRIMS[part.stencil!.model]!;
  const face = v.face === "entry" ? "front" : "back";
  const view = productModel(part.stencil!.model).views[face];
  if (!view) return [];
  const { latch, latchSign } = edges(v, leafOf(v, part));
  // The lever points away from the latch edge, toward the hinge.
  const flip = trim.lever[face] !== -latchSign;
  const width = view.size[0];
  const hub = trim.hub[face];
  const hubX = flip ? width - hub[0] : hub[0];
  const x = px(v, latch - latchSign * trim.backsetIn) - hubX * v.scale;
  const y = py(v, lockIn) - hub[1] * v.scale;
  const shown = flip ? { ...view, prims: view.prims.map((p) => ({ ...p, segs: mirrored(p.segs, width) })) } : view;
  return placeStencilView(shown, x, y, v.scale).map((q): Prim => ({ t: "path", segs: q.segs, w: q.w, ...(q.fill ? { fill: q.fill } : {}), tag: "trim" }));
}

/** Paper inches from the lever hub up to the top of the trim on this face. */
export function trimAboveIn(part: PartSpec, v: DoorView): number {
  if (!hasTrimArt(part)) return 0;
  return TRIMS[part.stencil!.model]!.hub[v.face === "entry" ? "front" : "back"][1] * v.scale;
}
