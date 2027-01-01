import { pt, type Prim } from "./geometry.ts";
import { keyNumbers } from "./parts.ts";
import { ceilingView } from "./av-section.ts";
import { wallView } from "./av-wall.ts";
import { rackView } from "./av-rack.ts";
import { cabinetView } from "./av-cabinet.ts";
import { hungView } from "./av-hung.ts";
import { pendantView } from "./av-pendant.ts";
import { poleView } from "./av-pole.ts";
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
  const ceiling = view.mount === "tile" || view.mount === "hardLid" || view.mount === "pendant";
  const head = view.mount === "backboard" || view.mount === "rack" || view.mount === "cabinet";
  return spec.parts.filter((p) => p.role !== "remote" && (ceiling ? p.slot === "ceiling" : head ? p.slot === "backboard" : p.slot === "wall"));
}

export function avViews(spec: TypicalSpec, ctx: AvContext, aff: Record<string, number>): AvViewsOut {
  const keys = keyNumbers(spec);
  // A part keyed as another (`keyAs`) shows that part's number.
  for (const p of spec.parts) if (p.keyAs && keys.has(p.keyAs)) keys.set(p.id, keys.get(p.keyAs)!);
  const prims: Prim[] = [];
  let x = 0;
  let height = 0;
  for (const view of ctx.views) {
    const parts = viewParts(spec, view);
    const v = view.mount === "hung"
      ? hungView(view, ctx, parts, keys, x, 0)
      : view.mount === "pendant"
      ? pendantView(view, ctx, parts, keys, x, 0)
      : view.mount === "pole"
      ? poleView(view, ctx, parts, keys, x, 0)
      : view.mount === "cabinet"
      ? cabinetOf(spec, view, parts, keys, x)
      : view.mount === "tile" || view.mount === "hardLid"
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

/**
 * A cabinet view: the view's enclosure, the boards within it, and the view's
 * other parts beside or under it. With a layout, a part within the cabinet
 * that the layout leaves out (a UPS on its wall shelf) goes under it.
 */
function cabinetOf(spec: TypicalSpec, view: AvView, parts: PartSpec[], keys: Map<string, number>, x: number) {
  const cab = parts.find((p) => p.role === "enclosure") ?? spec.parts.find((p) => p.role === "enclosure");
  if (!cab) return { prims: [], w: 0, h: 0 };
  const within = spec.parts.filter((p) => p.within === cab.id && !p.art);
  const listed = new Set(view.layout?.flat().map((b) => b.part));
  const inside = view.layout ? within.filter((p) => listed.has(p.id)) : within;
  const beside = [...parts.filter((p) => p !== cab && p.within !== cab.id), ...within.filter((p) => !inside.includes(p))];
  const layout = view.layout?.map((row) => row.map((b) => {
    const part = b.part ? inside.find((p) => p.id === b.part) : undefined;
    return { words: b.words, w: b.w, h: b.h, ...(part ? { part } : {}) };
  }));
  return cabinetView(view, cab, inside, beside, keys, x, 0, layout);
}
