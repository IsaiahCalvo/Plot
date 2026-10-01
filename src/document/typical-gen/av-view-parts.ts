import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { arrowHead } from "./annotate.ts";
import { BUBBLE_R, bubble } from "./door-view.ts";
import { formatHeight } from "./parts.ts";
import type { PartSpec } from "./types.ts";

/**
 * Shared pieces of the AV views: a key bubble on its part (SE-011 N1, M3), a
 * device seen from the side standing off its wall, and a floor-to-centre
 * dimension with the height written beside the line (SEC-L01's 42").
 */

export interface ViewOut {
  prims: Prim[];
  /** Paper width and height of the view, from its own origin and top. */
  w: number;
  h: number;
}

/** Key bubble on the part at (x, y), or set off by (dx, dy) with a leader that leaves at an angle and ends on the part. */
export function keyAt(x: number, y: number, key: number, dx = 0, dy = 0): Prim[] {
  if (!dx && !dy) return bubble(x, y, key);
  const bx = x + dx;
  const by = y + dy;
  const d = Math.hypot(dx, dy);
  return [{ t: "line", x1: bx - (dx / d) * BUBBLE_R, y1: by - (dy / d) * BUBBLE_R, x2: x, y2: y, w: WEIGHT.thin, tag: "keyLeader" }, ...bubble(bx, by, key)];
}

/**
 * A wall device from the side, its back on the wall face at `wallX`, standing
 * off into the room (to the left): `s` paper inches per real inch.
 */
export function partSide(p: PartSpec, wallX: number, cy: number, s: number): Prim[] {
  const h = p.size.h * s;
  const d = p.size.d * s;
  const y = cy - h / 2;
  const tag = `part:${p.id}`;
  const box: Prim = { t: "rect", x: wallX - d, y, w: d, h, sw: WEIGHT.box, tag };
  switch (p.kind) {
    case "horn":
    case "siren": {
      // Bell flaring out to the room, driver against the wall.
      const back = Math.min(d * 0.45, h * 0.6);
      return [
        { t: "rect", x: wallX - back, y: cy - h * 0.22, w: back, h: h * 0.44, sw: WEIGHT.box, tag },
        { t: "poly", pts: [[wallX - back, cy - h * 0.22], [wallX - d, y], [wallX - d, y + h], [wallX - back, cy + h * 0.22]], w: WEIGHT.box, tag },
      ];
    }
    case "speaker":
      return [box, { t: "line", x1: wallX - d + pt(1.2), y1: y, x2: wallX - d + pt(1.2), y2: y + h, w: WEIGHT.thin, tag }];
    case "strobe":
      return [{ t: "rect", x: wallX - d * 0.4, y, w: d * 0.4, h, sw: WEIGHT.box, tag }, { t: "rect", x: wallX - d, y: y + h * 0.15, w: d * 0.6, h: h * 0.4, sw: WEIGHT.box, tag }];
    default:
      return [box];
  }
}

/** Floor-to-centre dimension at `dx`, left of the part; the height is written left of the line, never through it. */
export function floorDim(dx: number, partX: number, yTo: number, floorY: number, aff: number): Prim[] {
  const s = formatHeight(aff);
  return [
    { t: "line", x1: dx - pt(5), y1: yTo, x2: partX - pt(2), y2: yTo, w: WEIGHT.thin, tag: "dimExt" },
    { t: "line", x1: dx, y1: yTo + pt(4.65), x2: dx, y2: floorY - pt(4.65), w: WEIGHT.thin, tag: "dimLine" },
    ...arrowHead(dx, floorY - 0.1, dx, yTo),
    ...arrowHead(dx, yTo + 0.1, dx, floorY),
    { t: "text", x: dx - pt(2.5), y: (yTo + floorY) / 2 + pt(1.8), s, size: TEXT.body, anchor: "end", tag: "dimension" },
  ];
}

/** Width the dimension's words take left of its line. */
export const dimWordsW = (aff: number) => textWidth(formatHeight(aff), TEXT.body) + pt(2.5);
