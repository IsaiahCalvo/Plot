import { pt, type Prim } from "./geometry.ts";
import { keyNumbers } from "./parts.ts";
import type { ViewOut } from "./av-view-parts.ts";
import { netSection } from "./net-section.ts";
import { netWall } from "./net-wall.ts";
import { netCeilingOutlet } from "./net-ceiling-outlet.ts";
import { netRack } from "./net-rack.ts";
import type { NetContext, NetView, PartSpec, TypicalSpec } from "./types.ts";

/**
 * The network views of a typical, side by side the way SE-011 sets N1's two
 * mounting views: ceiling sections for access points and ceiling outlets
 * (net-section.ts), the wall outlet's elevation and enlarged section
 * (net-wall.ts), and rack elevations (net-rack.ts).
 */

export interface NetViewsOut {
  prims: Prim[];
  width: number;
  height: number;
}

const GAP = pt(24);

export function netViewParts(spec: TypicalSpec, view: NetView): PartSpec[] {
  if (view.parts) return view.parts.map((id) => spec.parts.find((p) => p.id === id)).filter((p): p is PartSpec => !!p);
  return spec.parts.filter((p) => p.role !== "remote");
}

export function netViews(spec: TypicalSpec, ctx: NetContext, aff: Record<string, number>): NetViewsOut {
  const keys = keyNumbers(spec);
  // The patch cord's words follow the cable it plugs from (CAT6 on A1, CAT6A on A4).
  const cord = spec.cables.find((c) => c.tickText && /patch cord/i.test(c.tickText))?.tickText ?? "CAT6 Patch Cord";
  const prims: Prim[] = [];
  let x = 0;
  let height = 0;
  for (const view of ctx.views) {
    const parts = netViewParts(spec, view);
    const v: ViewOut =
      view.mount === "rack2" || view.mount === "rack4"
        ? netRack(spec, view, parts, keys, x, 0)
        : view.mount === "outletWall"
          ? netWall(view, ctx, parts, aff, keys, x, 0, cord, spec.parts.find((p) => p.id === "DEV"))
          : view.mount === "outletCeiling" || view.mount === "outletSurface"
            ? netCeilingOutlet(view, ctx, parts, keys, x, 0, cord)
            : netSection(view, ctx, parts, keys, x, 0, cord);
    prims.push(...v.prims);
    x += v.w + GAP;
    height = Math.max(height, v.h);
  }
  return { prims, width: Math.max(0, x - GAP), height };
}
