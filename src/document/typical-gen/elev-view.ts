import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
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
 * alarm) and M7 (cellular booster). A pole view (M10, the solar camera pole)
 * stands the pole on finished grade with no ceiling: the pole draws its full
 * height at its own diameter, behind everything strapped to it, and a solar
 * panel draws its cells.
 */

const bi = { bold: true, italic: true } as const;
const MAST_W = 2;

/** A part's art at the view's scale: stencil view, a mast pipe, or its outline. */
function art(p: PartSpec, cx: number, cy: number, s: number, roofY: number, pole: boolean): Prim[] {
  const tag = `part:${p.id}`;
  if (p.art === "mast") {
    const top = cy - (p.size.h * s) / 2;
    // A pole on grade is its own diameter, top to grade; a roof mast is a pipe down to the deck.
    const w = (pole ? p.size.w : MAST_W) * s;
    const foot = pole ? cy + (p.size.h * s) / 2 : roofY;
    return [{ t: "rect", x: cx - w / 2, y: top, w, h: foot - top, sw: WEIGHT.box, fill: "#fff", tag }];
  }
  if (p.art === "solarPanel") {
    // The panel's face, framed, its cells in a grid (a 100 W Verkada panel and a Gridless pair both read as a framed grid).
    const w = p.size.w * s;
    const h = p.size.h * s;
    const x = cx - w / 2;
    const y = cy - h / 2;
    const out: Prim[] = [{ t: "rect", x, y, w, h, sw: WEIGHT.box, fill: "#fff", tag }];
    const cols = Math.max(2, Math.round(p.size.w / 6));
    const rows = Math.max(2, Math.round(p.size.h / 6));
    for (let i = 1; i < cols; i++) out.push({ t: "line", x1: x + (w * i) / cols, y1: y, x2: x + (w * i) / cols, y2: y + h, w: WEIGHT.thin, tag });
    for (let j = 1; j < rows; j++) out.push({ t: "line", x1: x, y1: y + (h * j) / rows, x2: x + w, y2: y + (h * j) / rows, w: WEIGHT.thin, tag });
    return out;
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
  const highest = Math.max(view.mount === "pole" ? 0 : view.roofIn ?? view.ceilingIn, ...parts.map((p) => (aff[p.id] ?? 0) + p.size.h / 2));
  const floorY = top + pt(22) + (highest + 6) * s;
  const X = (xIn: number) => x0 + pt(40) + xIn * s;
  const Y = (hIn: number) => floorY - hIn * s;
  const left = X(0);
  const right = X(view.widthIn);
  const pole = view.mount === "pole";
  const out: Prim[] = [{ t: "text", x: (left + right) / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: "view:elev" }];
  // Floor and ceiling; the roof deck on a section; open ground on a pole view.
  out.push({ t: "line", x1: left, y1: floorY, x2: right, y2: floorY, w: WEIGHT.frame, tag: "floor" });
  if (pole) {
    // Earth hatch under grade, as a site section draws it.
    for (let x = left; x < right - pt(1); x += pt(6)) out.push({ t: "line", x1: x, y1: floorY + pt(4), x2: Math.min(right, x + pt(4)), y2: floorY, w: WEIGHT.thin, tag: "gradeHatch" });
  }
  out.push({ t: "text", x: left, y: floorY + pt(pole ? 11 : 7), s: pole ? "Finished Grade" : "Finished Floor", size: TEXT.body, ...bi, tag: "floorLabel" });
  const ceilY = Y(view.ceilingIn);
  if (!pole) {
    out.push({ t: "line", x1: left, y1: ceilY, x2: right, y2: ceilY, w: WEIGHT.thin, dash: [3, 2], tag: "ceiling" });
    out.push({ t: "text", x: left, y: ceilY - pt(2.5), s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  }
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
  // Backboards behind, then a pole (the gear is strapped to its face) and its mounts, then the devices.
  // On a pole the mount kits (straps, a panel's pole mount) sit behind the gear they hold, as the pole does.
  const back = (p: PartSpec): number => (p.art === "backboard" ? 3 : pole && p.art === "mast" ? 2 : pole && p.kind === "mountKit" ? 1 : 0);
  const order = [...parts].sort((p, q) => back(q) - back(p));
  // On a pole, gear in front hides the mounts behind it: their key bubbles draw last so none is covered.
  const marks: Prim[] = [];
  const over = pole ? marks : out;
  const taken: [number, number][] = [];
  for (const p of order) {
    const [cx, cy] = at(p);
    out.push(...art(p, cx, cy, s, roofY, pole));
    const [w, h] = artSize(p, s);
    const k = keys.get(p.id);
    if (k && p.art !== "mast") {
      // Top right of the part; a part in front of another (a plug-in transformer on its receptacle) takes the first corner left free.
      const corners = [[1, -1], [1, 1], [-1, -1], [-1, 1]] as const;
      const spot = ([sx, sy]: readonly [number, number]): [number, number] => [cx + sx * (w / 2 + pt(8)), cy + sy * (h / 2 + pt(6))];
      const free = corners.find((c) => taken.every(([tx, ty]) => Math.hypot(spot(c)[0] - tx, spot(c)[1] - ty) > pt(9))) ?? corners[0];
      taken.push(spot(free));
      over.push(...keyAt(cx + (free[0] * w) / 2, cy + (free[1] * h) / 2, k, free[0] * pt(8), free[1] * pt(6)));
    }
    if (k && p.art === "mast") over.push(...keyAt(cx + w / 2, pole ? floorY - pt(14) : (cy + roofY) / 2, k, pt(8), 0));
    if (view.dims?.includes(p.id)) over.push(...floorDim(cx - w / 2 - pt(12), cx - w / 2, cy, floorY, aff[p.id] ?? 0));
  }
  out.push(...marks);
  clearWords(out);
  const ink = inkBounds(out);
  return { prims: out, w: ink.x + ink.w - x0 + pt(4), h: ink.y + ink.h - top + pt(4) };
}

/** The up-and-down legs of the view's runs and dimensions. */
const legsOf = (prims: Prim[]): [x: number, y0: number, y1: number][] =>
  prims.flatMap((p) => {
    if (p.t === "line" && p.tag === "dimLine" && Math.abs(p.x1 - p.x2) < 1e-6) return [[p.x1, Math.min(p.y1, p.y2), Math.max(p.y1, p.y2)]] as [number, number, number][];
    if (p.t !== "poly" || !p.tag?.startsWith("run:")) return [];
    return p.pts.slice(1).flatMap(([x, y], i): [number, number, number][] => (Math.abs(x - p.pts[i]![0]) < 1e-6 ? [[x, Math.min(y, p.pts[i]![1]), Math.max(y, p.pts[i]![1])]] : []));
  });

/** Words never sit on a leg: a run's words go to its other side, a ceiling, roof or floor label slides along past it. */
function clearWords(prims: Prim[]): void {
  const legs = legsOf(prims);
  for (const p of prims) {
    if (p.t !== "text" || (p.tag !== "runWords" && !p.tag?.endsWith("Label"))) continue;
    const w = textWidth(p.s, p.size, { bold: p.bold, italic: p.italic });
    const on = (x: number) => legs.filter(([lx, y0, y1]) => lx > x - pt(1) && lx < x + w + pt(1) && y1 > p.y - pt(5) && y0 < p.y + pt(1));
    if (p.anchor === "middle" || !on(p.x).length) continue;
    if (p.tag === "runWords") {
      const left = p.x - pt(5) - w;
      if (!on(left).length) p.x = left;
      continue;
    }
    for (let i = 0; i < 6 && on(p.x).length; i++) p.x = Math.max(...on(p.x).map(([lx]) => lx)) + pt(3);
  }
}
