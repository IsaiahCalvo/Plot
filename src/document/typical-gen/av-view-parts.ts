import { DASH, TEXT, WEIGHT, pt, type Prim } from "./geometry.ts";
import { arrowHead } from "./annotate.ts";
import { BUBBLE_R, bubble } from "./door-view.ts";
import { formatHeight } from "./parts.ts";
import type { PartSpec } from "./types.ts";

/**
 * Shared pieces of the AV views: the key-number column with leaders, the
 * front-elevation picture of each wall part, and a floor-to-part dimension
 * (SE-011's arrowheads, the height written on the line on a white knockout).
 */

export interface ViewOut {
  prims: Prim[];
  /** Paper width and height of the view, from its own origin and top. */
  w: number;
  h: number;
}

/** A keyed part's leader target, paper inches. */
export interface Keyed {
  id: string;
  x: number;
  y: number;
}

/** SE-011 rows of key bubbles sit at least this far apart. */
const KEY_STEP = pt(9);

/** Key bubbles in one column at `x`, each with a leader to its part; spread so none overlap. */
export function keyColumn(items: Keyed[], keys: Map<string, number>, x: number): Prim[] {
  const rows = items.filter((k) => keys.has(k.id)).sort((a, b) => a.y - b.y);
  const ys = rows.map((r) => r.y);
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i]!, ys[i - 1]! + KEY_STEP);
  const drift = ys.reduce((s, y, i) => s + (y - rows[i]!.y), 0) / Math.max(ys.length, 1);
  const out: Prim[] = [];
  rows.forEach((r, i) => {
    const y = ys[i]! - drift / 2;
    out.push({ t: "line", x1: x - BUBBLE_R, y1: y, x2: r.x, y2: r.y, w: WEIGHT.thin, tag: "keyLeader" });
    out.push(...bubble(x, y, keys.get(r.id)!));
  });
  return out;
}

/** Front-elevation picture of a wall part, centered at (cx, cy), `s` paper inches per real inch. */
export function partFront(p: PartSpec, cx: number, cy: number, s: number): Prim[] {
  const w = p.size.w * s;
  const h = p.size.h * s;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const tag = `part:${p.id}`;
  const box: Prim = { t: "rect", x, y, w, h, sw: WEIGHT.box, tag };
  const circle = (r: number, dy = 0): Prim => ({ t: "circle", cx, cy: cy + dy, r, sw: WEIGHT.thin, tag });
  if (p.art === "backBox" || p.art === "weatherBox") return [{ t: "rect", x, y, w, h, sw: WEIGHT.thin, dash: DASH, tag }];
  if (p.art === "backboard") return [{ t: "rect", x, y, w, h, sw: WEIGHT.thin, tag }];
  switch (p.kind) {
    case "speaker":
      return [box, circle(Math.min(w, h) * 0.4), circle(Math.min(w, h) * 0.12)];
    case "horn":
    case "siren":
      return [{ t: "circle", cx, cy, r: Math.min(w, h) / 2, sw: WEIGHT.box, tag }, circle(Math.min(w, h) * 0.22)];
    case "strobe":
      return [box, { t: "rect", x: x + w * 0.2, y: y + h * 0.15, w: w * 0.6, h: h * 0.35, sw: WEIGHT.thin, tag }];
    case "callSwitch":
      return [box, { t: "rect", x: x + w * 0.25, y: y + h * 0.2, w: w * 0.5, h: h * 0.6, sw: WEIGHT.thin, tag }];
    case "attenuator":
      return [box, circle(Math.min(w, h) * 0.22)];
    default:
      return [box];
  }
}

/**
 * Floor-to-part dimension on the left of the part at `dx`: to the center, or
 * to the bottom for a part that sticks out more than 4 in (ADA 307.2 measures
 * its leading edge). Returns the height written.
 */
export function floorDim(dx: number, partX: number, yTo: number, floorY: number, aff: number): Prim[] {
  return [
    { t: "line", x1: dx - pt(5), y1: yTo, x2: partX - pt(2), y2: yTo, w: WEIGHT.thin, tag: "dimExt" },
    { t: "line", x1: dx, y1: yTo + pt(4.65), x2: dx, y2: floorY - pt(4.65), w: WEIGHT.thin, tag: "dimLine" },
    ...arrowHead(dx, floorY - 0.1, dx, yTo),
    ...arrowHead(dx, yTo + 0.1, dx, floorY),
    { t: "text", x: dx, y: (yTo + floorY) / 2 + pt(2.21), s: formatHeight(aff), size: TEXT.body, anchor: "middle", halo: true, tag: "dimension" },
  ];
}
