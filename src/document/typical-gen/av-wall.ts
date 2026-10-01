import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import { ADA } from "./heights.ts";
import { floorDim, keyColumn, partFront, type Keyed, type ViewOut } from "./av-view-parts.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Wall elevations for AV parts (wall speakers, horns, strobes, call switches,
 * attenuators) and the head-end backboard: floor, ceiling, each part drawn
 * face-on at its resolved height on one centre line with its back box dashed
 * behind it, a floor dimension to each dimensioned part (to the centre, or
 * to the bottom of a part deeper than 4 in, which ADA 307.2 measures), key
 * numbers on the right, and the field cable rising to the ceiling.
 */

/** Paper inches per real inch: 1:48. */
export const AV_WALL = 1 / 48;
const S = AV_WALL;
/** Wall shown above the ceiling line, inches. */
const ABOVE = 14;
const DIM_STEP = pt(17);

export function wallView(view: AvView, ctx: AvContext, parts: PartSpec[], aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const outdoor = view.mount === "outdoor";
  const widthIn = view.widthIn ?? 48;
  const w = widthIn * S;
  const dims = parts.filter((p) => p.dimension);
  const left = x0 + Math.max(0, dims.length * DIM_STEP + pt(8) - w * 0.3);
  const cx = left + w / 2;
  const y0 = top + pt(14);
  const floorY = y0 + (ctx.ceilingIn + ABOVE) * S;
  const yAt = (inches: number) => floorY - inches * S;
  out.push({ t: "text", x: cx, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push({ t: "line", x1: left, y1: floorY, x2: left + w, y2: floorY, w: WEIGHT.frame, tag: "floor" });
  out.push({ t: "text", x: left + w, y: floorY + pt(7), s: outdoor ? "Finished Grade" : "Finished Floor", size: TEXT.body, anchor: "end", italic: true, tag: "floorLabel" });
  const ceilY = yAt(ctx.ceilingIn);
  if (!outdoor) {
    out.push({ t: "line", x1: left, y1: ceilY, x2: left + w, y2: ceilY, w: WEIGHT.thin, tag: "ceiling" });
    out.push({ t: "text", x: left + w, y: ceilY + pt(6.5), s: "Ceiling", size: TEXT.body, anchor: "end", italic: true, tag: "ceilingLabel" });
  }
  const keyed: Keyed[] = [];
  // Hardware first (dashed, behind), then the devices over it.
  const order = [...parts].sort((a, b) => Number(!a.art) - Number(!b.art));
  for (const p of order) {
    const y = yAt(aff[p.id] ?? 0);
    out.push(...partFront(p, cx, y, S));
    const right = cx + (p.size.w * S) / 2;
    keyed.push({ id: p.id, x: p.art ? right : right, y: p.art ? y + (p.size.h * S) / 2 - pt(2) : y });
  }
  dims.forEach((p, i) => {
    const deep = p.size.d > ADA.protrusionMaxIn;
    const at = (aff[p.id] ?? 0) - (deep ? p.size.h / 2 : 0);
    const dx = cx - (p.size.w * S) / 2 - pt(10) - i * DIM_STEP;
    out.push(...floorDim(dx, cx - (p.size.w * S) / 2, yAt(at), floorY, at));
  });
  // Field cable: up from the top box to the ceiling (outdoor: into the building).
  const topPart = [...parts].sort((a, b) => (aff[b.id] ?? 0) + b.size.h / 2 - ((aff[a.id] ?? 0) + a.size.h / 2))[0];
  if (topPart && view.mount !== "backboard") {
    const yTop = yAt((aff[topPart.id] ?? 0) + topPart.size.h / 2);
    const xr = cx + pt(1.5);
    const yEnd = outdoor ? y0 + pt(4) : ceilY - (ABOVE - 4) * S;
    out.push({ t: "line", x1: xr, y1: yTop, x2: xr, y2: yEnd, w: WEIGHT.box, tag: "fieldCable" });
    out.push({ t: "line", x1: xr - pt(2.25), y1: yEnd + pt(1.12), x2: xr + pt(2.25), y2: yEnd - pt(1.13), w: WEIGHT.box });
    (ctx.cableCallout ?? []).forEach((s, i) => out.push({ t: "text", x: xr + pt(4), y: yEnd + pt(2) + i * pt(6), s, size: TEXT.body, tag: "callout" }));
  }
  const keyX = Math.max(cx + w / 2 + pt(10), ...parts.map((p) => cx + (p.size.w * S) / 2 + pt(12)));
  out.push(...keyColumn(keyed, keys, keyX));
  return { prims: out, w: keyX + pt(8) - x0, h: floorY + pt(10) - top };
}
