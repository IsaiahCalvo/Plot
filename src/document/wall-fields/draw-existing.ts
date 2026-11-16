import { DASH, TEXT, WEIGHT, pt, textWidth, type Prim } from "../typical-gen/geometry.ts";
import { rect } from "../typical-gen/net-draw.ts";
import { R, WALL_WEIGHT, sizeText } from "./draw-wall.ts";
import type { GearItem } from "./gear.ts";
import { feetInches, fitOnWall, tracedWall, type Rect, type WallPhoto } from "./wall-photo.ts";

/**
 * An existing wall drawn from its traced photo (KAL-499): the wall to scale,
 * what is already on it hatched and marked (E), and EDC's boxes where they fit.
 * The boxes Plot could not fit are named under it, so the installer knows
 * before the walk that the panel goes on another wall, in another room or
 * above the ceiling (decision 1).
 */

/** The widest a traced wall draws, paper inches: two tables wide. Wider walls draw at a smaller scale. */
const MAX_W = pt(460);
const HATCH_STEP = pt(5);

export type ExistingWallDrawing = { readonly prims: Prim[]; readonly misfit: readonly GearItem[]; readonly placed: number };

/** 45 degree hatch lines inside a box, clipped to it. */
function hatch(x: number, y: number, w: number, h: number): Prim[] {
  const out: Prim[] = [];
  for (let c = HATCH_STEP; c < w + h; c += HATCH_STEP) {
    // The line x + (y - top) = left + c, from where it enters the box to where it leaves.
    const x1 = x + Math.max(0, c - h), y1 = y + Math.min(h, c);
    const x2 = x + Math.min(w, c), y2 = y + Math.max(0, c - w);
    out.push({ t: "line", x1, y1, x2, y2, w: WEIGHT.thin, tag: "existingHatch" });
  }
  return out;
}

/** The words that fit across `w`, cut with an ellipsis. */
function fitWords(s: string, w: number, size: number): string {
  if (textWidth(s, size) <= w) return s;
  let cut = s;
  while (cut.length > 1 && textWidth(`${cut}…`, size) > w) cut = cut.slice(0, -1);
  return cut.length > 1 ? `${cut}…` : "";
}

/** The items EDC hangs on this wall: its wall boxes, and a wall-hung rack. Boxes already there are not fitted. */
export function itemsToFit(wall: readonly GearItem[], rack: { readonly frame: GearItem; readonly onWall: boolean } | null): GearItem[] {
  const boxes = wall.filter((g) => g.kind !== "rack" && g.power !== "Existing" && g.size.w > 0 && g.size.h > 0);
  return rack?.onWall && !rack.frame.byOthers && rack.frame.size.w > 0 ? [...boxes, rack.frame] : boxes;
}

export function existingWallPrims(photo: WallPhoto, items: readonly GearItem[], keyOf: (g: GearItem) => number | undefined): ExistingWallDrawing | null {
  const wall = tracedWall(photo);
  if (!wall || !(wall.wIn > 0) || !(wall.hIn > 0)) return null;
  const s = Math.min(R, MAX_W / wall.wIn);
  const x0 = pt(8);
  const y0 = pt(34);
  const out: Prim[] = [];
  out.push(rect(x0, y0, wall.wIn * s, wall.hIn * s, "tracedWall", WALL_WEIGHT.plywood, "#f2f2f2"));
  const box = (r: Rect) => ({ x: x0 + r.x * s, y: y0 + r.y * s, w: r.w * s, h: r.h * s });
  for (const one of wall.boxes) {
    const b = box(one);
    out.push({ t: "rect", x: b.x, y: b.y, w: b.w, h: b.h, sw: WALL_WEIGHT.enclosure, fill: "#ffffff", dash: DASH, tag: "existingBox" });
    out.push(...hatch(b.x, b.y, b.w, b.h));
    const name = fitWords(`(E) ${one.name}`, Math.max(b.w - pt(2), pt(30)), TEXT.body);
    if (name) out.push({ t: "text", x: b.x + b.w / 2, y: b.y + Math.min(b.h / 2, pt(8)) + pt(2), s: name, size: TEXT.body, anchor: "middle", bold: true, halo: true, tag: "existingName" });
  }
  const byId = new Map(items.map((g) => [g.key, g] as const));
  const fit = fitOnWall(wall, items.map((g) => ({ id: g.key, w: g.size.w, h: g.size.h })));
  for (const spot of fit.placed) {
    const g = byId.get(spot.id)!;
    const b = box(spot);
    out.push(rect(b.x, b.y, b.w, b.h, `gear:${g.key}`, WALL_WEIGHT.enclosure, "#ffffff"));
    const key = keyOf(g);
    const tag = fitWords(`${key !== undefined ? `${key}. ` : ""}${g.tag || g.label}`, Math.max(b.w - pt(2), pt(24)), TEXT.body);
    if (tag) out.push({ t: "text", x: b.x + b.w / 2, y: b.y + Math.min(b.h / 2, pt(8)) + pt(2), s: tag, size: TEXT.body, anchor: "middle", bold: true, tag: "gearWords" });
    // Its size under the tag, when the box has the room, as the new-wall layout prints it.
    const size = sizeText(g);
    if (b.h > pt(24) && textWidth(size, TEXT.body) <= b.w - pt(3)) out.push({ t: "text", x: b.x + b.w / 2, y: b.y + Math.min(b.h / 2, pt(8)) + pt(9), s: size, size: TEXT.body, anchor: "middle", tag: "gearSize" });
  }
  // Its size over the top and down the side, as he traced it.
  const right = x0 + wall.wIn * s;
  const bottom = y0 + wall.hIn * s;
  out.push({ t: "line", x1: x0, y1: y0 - pt(6), x2: right, y2: y0 - pt(6), w: WEIGHT.thin, tag: "tracedWidth" });
  for (const x of [x0, right]) out.push({ t: "line", x1: x, y1: y0 - pt(9), x2: x, y2: y0 - pt(3), w: WEIGHT.thin, tag: "tracedWidth" });
  out.push({ t: "text", x: (x0 + right) / 2, y: y0 - pt(8), s: `About ${feetInches(wall.wIn)} wide x ${feetInches(wall.hIn)} high, traced from a site photo`, size: TEXT.body, anchor: "middle", tag: "tracedWords" });
  const misfit = fit.misfit.map((id) => byId.get(id)!).filter(Boolean);
  const legend: [string, boolean][] = [
    ["Hatched (E): existing equipment to remain.", false],
    ...(fit.placed.length ? [["Solid: EDC's equipment, in the space shown. Verify on site.", false] as [string, boolean]] : []),
    ...(misfit.length ? [[`Does not fit on this wall: ${misfit.map((g) => g.tag || g.label).join(", ")}.`, true], ["Mount it on another wall, in another room or above the ceiling.", true]] as [string, boolean][] : []),
  ];
  legend.forEach(([line, warn], k) => out.push({ t: "text", x: x0, y: bottom + pt(10) + k * pt(9), s: line, size: TEXT.body, bold: warn, tag: warn ? "misfitWords" : "existingLegend" }));
  return { prims: out, misfit, placed: fit.placed.length };
}
