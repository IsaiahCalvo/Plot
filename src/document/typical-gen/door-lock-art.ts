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
  // Schlage LE data sheet 111389 p.2 (stencil schlage/LE, Addison trim): outside 2.125 x 9.53, inside 3.000 x 10.747,
  // lever hub on each escutcheon's centre line, at the lever's middle; mortise lock, 2-3/4" backset (same sheet).
  "schlage/LE": { hub: { front: [1.06, 7.23], back: [4.61, 8.41] }, lever: { front: 1, back: -1 }, backsetIn: 2.75 },
  // Schlage NDE data sheet (stencil schlage/NDE): outside 3.66 x 4.94, inside 3.59 x 7.20, lever hub read off the
  // stencil at the rose's centre; 2-3/4" standard backset (same sheet). Montgomery CC, hub job 81 gap 2.
  "schlage/NDE": { hub: { front: [4.58, 3.08], back: [1.8, 2.78] }, lever: { front: -1, back: 1 }, backsetIn: 2.75 },
};

/**
 * The stencil a lock's trim is drawn from: its own, else the one its product names. A job's
 * own wireless lock Typical made before the stencils (Manchester HS's C1, "Schlage LEB") has
 * none, and its elevation drew only key circles on a blank door (Nov 9 audit C6, Hillsdale gap 20).
 */
export function trimModelOf(part: PartSpec | undefined): string | null {
  if (!part) return null;
  if (part.stencil && part.stencil.model in TRIMS) return part.stencil.model;
  if (part.stencil || (part.kind !== "lock" && part.slot !== "latchEdge")) return null;
  const words = `${part.productId ?? ""} ${part.keyText ?? ""}`;
  if (!/schlage/i.test(words)) return null;
  if (/\bAD-?400\b/i.test(words)) return "schlage/AD-400";
  if (/\bNDE(B|BSi)?\b/.test(words)) return "schlage/NDE";
  if (/\bLE[BM]?\b/.test(words)) return "schlage/LE";
  return null;
}

/** True when the lock draws its own trim, so the door leaves off Schneider's plain lever. */
export function hasTrimArt(part: PartSpec | undefined): boolean {
  return trimModelOf(part) !== null;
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
  const model = trimModelOf(part);
  if (!model) return [];
  const trim = TRIMS[model]!;
  const face = v.face === "entry" ? "front" : "back";
  const view = productModel(model).views[face];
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
  const model = trimModelOf(part);
  if (!model) return 0;
  return TRIMS[model]!.hub[v.face === "entry" ? "front" : "back"][1] * v.scale;
}
