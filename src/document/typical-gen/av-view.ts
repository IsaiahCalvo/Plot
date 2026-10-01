import { pt, type Prim } from "./geometry.ts";
import { keyNumbers } from "./parts.ts";
import { ceilingView } from "./av-section.ts";
import { wallView } from "./av-wall.ts";
import { rackView } from "./av-rack.ts";
import type { AvContext, AvView, PartSpec, TypicalSpec } from "./types.ts";

/**
 * The AV views of a typical, side by side the way SE-011 sets N1's two
 * mounting views: ceiling sections and wall elevations from one parts list.
 */

export interface AvViewsOut {
  prims: Prim[];
  width: number;
  /** Bottom of the tallest view, from the views' top. */
  height: number;
}

const GAP = pt(18);

/** The parts a view shows: its own list, or every part whose slot suits it. */
export function viewParts(spec: TypicalSpec, view: AvView): PartSpec[] {
  if (view.parts) return view.parts.map((id) => spec.parts.find((p) => p.id === id)).filter((p): p is PartSpec => !!p);
  const ceiling = view.mount === "tile" || view.mount === "hardLid";
  const head = view.mount === "backboard" || view.mount === "rack";
  return spec.parts.filter((p) => p.role !== "remote" && (ceiling ? p.slot === "ceiling" : head ? p.slot === "backboard" : p.slot === "wall"));
}

export function avViews(spec: TypicalSpec, ctx: AvContext, aff: Record<string, number>): AvViewsOut {
  const keys = keyNumbers(spec);
  // A part keyed as another (the far-end MVP130BG and rack) shows that part's number.
  for (const p of spec.parts) if (p.keyAs && keys.has(p.keyAs)) keys.set(p.id, keys.get(p.keyAs)!);
  const prims: Prim[] = [];
  let x = 0;
  let height = 0;
  for (const view of ctx.views) {
    const parts = viewParts(spec, view);
    const v = view.mount === "tile" || view.mount === "hardLid"
      ? ceilingView(view, ctx, parts, keys, x, 0)
      : view.mount === "rack"
        ? rackView(view, parts, aff, keys, x, 0)
        : wallView(view, ctx, parts, aff, keys, x, 0);
    prims.push(...v.prims);
    x += v.w + GAP;
    height = Math.max(height, v.h);
  }
  return { prims, width: x - GAP, height };
}
