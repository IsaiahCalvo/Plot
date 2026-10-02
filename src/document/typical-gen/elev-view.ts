import { TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import { floorDim, inkBounds, keyAt, type ViewOut } from "./av-view-parts.ts";
import { productModel, placeStencilView } from "./symbols/products/index.ts";
import type { ElevView, PartSpec } from "./types.ts";

/**
 * A front elevation (a wall seen from the room) or a building section (floor
 * to roof), drawn from data: each part at its own height above the floor and
 * its own place along the wall, as its maker's stencil at the view's one
 * true scale (`view.scale`, paper inches per inch). Floor-to-centre height
 * dimensions on the parts the view names, key bubbles beside each part,
 * square-routed runs (coax, ground wire) between parts. Used by M6 (intrusion
 * alarm) and M7 (cellular booster).
 */

const bi = { bold: true, italic: true } as const;
const MAST_W = 2;

/** A part's art at the view's scale: stencil view, a mast pipe, or its outline. */
function art(p: PartSpec, cx: number, cy: number, s: number, roofY: number): Prim[] {
  const tag = `part:${p.id}`;
  if (p.art === "mast") {
    const top = cy - (p.size.h * s) / 2;
    const w = MAST_W * s;
    return [{ t: "rect", x: cx - w / 2, y: top, w, h: roofY - top, sw: WEIGHT.box, fill: "#fff", tag }];
  }
  if (p.stencil) {
    const v = productModel(p.stencil.model).views[p.stencil.view];
    if (v) {
      const x = cx - (v.size[0] * s) / 2;
      const y = cy - (v.size[1] * s) / 2;
      return placeStencilView(v, x, y, s).map((q): Prim => ({ t: "path", segs: q.segs, w: q.w, tag }));
    }
  }
  const w = p.size.w * s;
  const h = p.size.h * s;
  return [{ t: "rect", x: cx - w / 2, y: cy - h / 2, w, h, sw: WEIGHT.box, fill: p.art === "backboard" ? undefined : "#fff", tag }];
}

/** Paper size of a part's art. */
function artSize(p: PartSpec, s: number): [number, number] {
  const v = p.stencil ? productModel(p.stencil.model).views[p.stencil.view] : undefined;
  return v ? [v.size[0] * s, v.size[1] * s] : [p.size.w * s, p.size.h * s];
}

export function elevView(view: ElevView, all: PartSpec[], aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number): ViewOut {
  const s = view.scale;
  const parts = view.parts.map((id) => all.find((p) => p.id === id)).filter((p): p is PartSpec => !!p);
  const highest = Math.max(view.roofIn ?? view.ceilingIn, ...parts.map((p) => (aff[p.id] ?? 0) + p.size.h / 2));
  const floorY = top + pt(22) + (highest + 6) * s;
  const X = (xIn: number) => x0 + pt(40) + xIn * s;
  const Y = (hIn: number) => floorY - hIn * s;
  const left = X(0);
  const right = X(view.widthIn);
  const out: Prim[] = [{ t: "text", x: (left + right) / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: "view:elev" }];
  // Floor and ceiling; the roof deck on a section.
  out.push({ t: "line", x1: left, y1: floorY, x2: right, y2: floorY, w: WEIGHT.frame, tag: "floor" });
  out.push({ t: "text", x: left, y: floorY + pt(7), s: "Finished Floor", size: TEXT.body, ...bi, tag: "floorLabel" });
  const ceilY = Y(view.ceilingIn);
  out.push({ t: "line", x1: left, y1: ceilY, x2: right, y2: ceilY, w: WEIGHT.thin, dash: [3, 2], tag: "ceiling" });
  out.push({ t: "text", x: left, y: ceilY - pt(2.5), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  const roofY = view.roofIn !== undefined ? Y(view.roofIn) : ceilY;
  if (view.roofIn !== undefined) {
    const deck = 6 * s;
    out.push({ t: "rect", x: left, y: roofY, w: right - left, h: deck, sw: WEIGHT.box, fill: "#fff", tag: "roof" });
    for (let x = left + pt(6); x < right; x += pt(6)) out.push({ t: "line", x1: x, y1: roofY + deck, x2: Math.min(right, x + deck), y2: roofY, w: WEIGHT.thin, tag: "roofHatch" });
    out.push({ t: "text", x: left, y: roofY - pt(2.5), s: "Roof", size: TEXT.body, ...bi, tag: "roofLabel" });
  }
  if (view.door) {
    const d = view.door;
    out.push({ t: "poly", pts: [[X(d.xIn), floorY], [X(d.xIn), Y(d.hIn)], [X(d.xIn + d.wIn), Y(d.hIn)], [X(d.xIn + d.wIn), floorY]], w: WEIGHT.frame, tag: "door" });
    out.push({ t: "text", x: X(d.xIn + d.wIn / 2), y: Y(d.hIn / 2), s: "Door", size: TEXT.body, anchor: "middle", italic: true, tag: "doorLabel" });
  }
  const at = (p: PartSpec): [number, number] => [X(view.at[p.id] ?? 0), Y(aff[p.id] ?? 0)];
  // Runs first, so the parts draw over their ends.
  for (const r of view.runs ?? []) {
    const a = parts.find((p) => p.id === r.from);
    const b = parts.find((p) => p.id === r.to);
    if (!a || !b) continue;
    const [ax, ay] = at(a);
    const [bx, by] = at(b);
    const knee: [number, number] = r.across ? [bx, ay] : [ax, by];
    out.push({ t: "poly", pts: [[ax, ay], knee, [bx, by]], w: WEIGHT.box, dash: r.dash ? [2, 1.5] : undefined, tag: `run:${r.from}-${r.to}` });
    // Words beside the run's vertical leg.
    const vx = r.across ? bx : ax;
    (r.words ?? []).forEach((w, i) => out.push({ t: "text", x: vx + pt(2.5), y: (ay + by) / 2 + i * pt(5.5), s: w, size: TEXT.body, tag: "runWords" }));
  }
  // Backboards behind, then the devices.
  const order = [...parts].sort((p, q) => Number(q.art === "backboard") - Number(p.art === "backboard"));
  for (const p of order) {
    const [cx, cy] = at(p);
    out.push(...art(p, cx, cy, s, roofY));
    const [w, h] = artSize(p, s);
    const k = keys.get(p.id);
    if (k && p.art !== "mast") out.push(...keyAt(cx + w / 2, cy - h / 2, k, pt(8), -pt(6)));
    if (k && p.art === "mast") out.push(...keyAt(cx + w / 2, (cy + roofY) / 2, k, pt(8), 0));
    if (view.dims?.includes(p.id)) out.push(...floorDim(cx - w / 2 - pt(12), cx - w / 2, cy, floorY, aff[p.id] ?? 0));
  }
  const ink = inkBounds(out);
  return { prims: out, w: ink.x + ink.w - x0 + pt(4), h: ink.y + ink.h - top + pt(4) };
}
