import { TEXT, WEIGHT, bounds, pt, textWidth, type Box, type Prim } from "./geometry.ts";
import { textBox } from "./collisions.ts";
import { arrowHead, keyBubbleScale } from "./annotate.ts";
import { BUBBLE_R, bubble } from "./door-view.ts";
import { formatHeight } from "./parts.ts";
import { placeSymbol } from "./symbols/index.ts";
import type { Callout } from "./camera-callouts.ts";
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
  if (!dx && !dy) return avBubble(x, y, key);
  const bx = x + dx;
  const by = y + dy;
  const d = Math.hypot(dx, dy);
  const r = BUBBLE_R * keyBubbleScale(key);
  return [{ t: "line", x1: bx - (dx / d) * r, y1: by - (dy / d) * r, x2: x, y2: y, w: WEIGHT.thin, tag: "keyLeader" }, ...avBubble(bx, by, key)];
}

/** Schneider's bubble, grown to its number when it has two digits (keyBubbleScale). */
function avBubble(x: number, y: number, key: number): Prim[] {
  const k = keyBubbleScale(key);
  if (k === 1) return bubble(x, y, key);
  return [...placeSymbol("keyBubble", x, y, { tag: "bubble", scale: k }), ...bubble(x, y, key).filter((p) => p.t === "text")];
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

/** Ink extent of a view, words included at their real width (geometry's bounds counts a word as its anchor point). */
export function inkBounds(prims: Prim[]): Box {
  const boxes = [bounds(prims.filter((p) => p.t !== "text")), ...prims.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text").map((p) => textBox(p, "arial"))];
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

/** Width the dimension's words take left of its line. */
export const dimWordsW = (aff: number) => textWidth(formatHeight(aff), TEXT.body) + pt(2.5);

/**
 * Callouts stacked in one column the way SE-011 N1 and N2 space them: words
 * in a column beside the drawing, each block at least `gap` under the one
 * above (in target order, so no two leaders cross), a 4.5 pt stub, then a
 * straight angled leader to the part, ending in a tap circle or an arrowhead.
 * `dy` sets a block above (−) or below (+) its target; `knee` shortens the stub where room is tight.
 */
export function stackCallouts(callouts: (Callout & { dy?: number; knee?: number })[], columnX: number, gap = pt(14)): Prim[] {
  const out: Prim[] = [];
  let next = -Infinity;
  for (const c of [...callouts].sort((a, b) => a.target[1] - b.target[1])) {
    const n = c.lines.length;
    const y = Math.max(c.target[1] + (c.dy ?? 0), next);
    c.lines.forEach((s, i) => out.push({ t: "text", x: columnX, y: y + pt(1.25) - (n - 1) * pt(2.5) + i * pt(5.01), s, size: TEXT.body, anchor: c.side > 0 ? "start" : "end", tag: "callout" }));
    const stub: [number, number] = [columnX - c.side * (c.side > 0 ? pt(2.03) : pt(3.39)), y];
    const knee: [number, number] = [stub[0] - c.side * (c.knee ?? pt(4.5)), y];
    out.push({ t: "poly", pts: [stub, knee, c.target], w: WEIGHT.thin, tag: "leader" });
    if (c.end === "tap") out.push(...placeSymbol("conduitTap", c.target[0], c.target[1], { tag: "tap" }));
    else if (c.end === "arrow") {
      const deg = (Math.atan2(c.target[1] - knee[1], c.target[0] - knee[0]) * 180) / Math.PI;
      out.push(...placeSymbol("calloutArrow", c.target[0], c.target[1], { rotate: deg - 114.8, tag: "arrow" }));
    }
    next = y + (n - 1) * pt(5.01) + gap;
  }
  return out;
}
