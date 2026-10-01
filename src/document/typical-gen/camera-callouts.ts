import { TEXT, WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { segmentEntersBox } from "./check.ts";
import { segmentsOf, textBox } from "./collisions.ts";
import { placeSymbol } from "./symbols/index.ts";

/**
 * Callouts for the camera mounting views, Schneider's way (SE-011 SEC-O01):
 * words in a column beside the drawing, a 4.5 pt stub, then a straight
 * leader to the part, ending in an open tap circle (cables, conduits) or a
 * filled arrowhead (boxes). Placement is collision-free by construction:
 * each block slides up or down from level with its target, then outward,
 * until its words cross no line of the view and no other words, and its
 * leader crosses no other words.
 */

export interface Callout {
  lines: string[];
  target: [number, number];
  /** Words to the right (+1) or left (-1) of the drawing. */
  side: -1 | 1;
  end?: "tap" | "arrow" | "none";
  /** What it names (so a view's extra callouts can point at the same spot). */
  what?: string;
}

const LINE = pt(5.01);
const STEP = pt(1.5);

function block(c: Callout, textX: number, y: number): { texts: Prim[]; stub: [number, number] } {
  const n = c.lines.length;
  const stubX = textX - c.side * (c.side > 0 ? pt(2.03) : pt(3.39));
  const texts: Prim[] = c.lines.map((s, i) => ({
    t: "text",
    x: textX,
    y: y + pt(1.25) - (n - 1) * pt(2.5) + i * LINE,
    s,
    size: TEXT.body,
    anchor: c.side > 0 ? "start" : "end",
    tag: "callout",
  }));
  return { texts, stub: [stubX, y] };
}

const grow = (b: Box, d: number): Box => ({ x: b.x - d, y: b.y - d, w: b.w + 2 * d, h: b.h + 2 * d });
const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Place every callout beside `art` (the ink box of the drawing they describe),
 * avoiding every line in `scene` and every word already in `scene`.
 */
export function placeCallouts(scene: Prim[], art: Box, callouts: Callout[], limits: { top: number; bottom: number }): Prim[] {
  const segs = scene.flatMap(segmentsOf);
  const words: Box[] = scene.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text").map((p) => textBox(p, "arial"));
  const leaders: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const out: Prim[] = [];
  const order = [...callouts].sort((a, b) => a.target[1] - b.target[1]);
  for (const c of order) {
    let done = false;
    for (let push = 0; push < 12 && !done; push++) {
      // The column stands beyond the drawing and beyond the target, so the leader never runs back through its words.
      const textX = c.side > 0 ? Math.max(art.x + art.w, c.target[0]) + pt(16) + push * pt(10) : Math.min(art.x, c.target[0]) - pt(16) - push * pt(10);
      for (let k = 0; k < 160 && !done; k++) {
        const dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * STEP;
        const y = c.target[1] + dy;
        if (y < limits.top || y > limits.bottom) continue;
        const { texts, stub } = block(c, textX, y);
        const boxes = texts.map((t) => grow(textBox(t as Extract<Prim, { t: "text" }>, "arial"), pt(0.6)));
        if (boxes.some((b) => segs.some((s) => segmentEntersBox(s, b)))) continue;
        if (boxes.some((b) => words.some((w) => meets(b, w)))) continue;
        if (boxes.some((b) => leaders.some((l) => segmentEntersBox({ net: "", ...l }, b)))) continue;
        const knee: [number, number] = [stub[0] - c.side * pt(4.5), stub[1]];
        const legs = [
          { x1: stub[0], y1: stub[1], x2: knee[0], y2: knee[1] },
          { x1: knee[0], y1: knee[1], x2: c.target[0], y2: c.target[1] },
        ];
        if (legs.some((l) => words.some((w) => segmentEntersBox({ net: "", ...l }, grow(w, pt(0.3)))))) continue;
        out.push(...texts, { t: "poly", pts: [stub, knee, c.target], w: WEIGHT.thin, tag: "leader" });
        if (c.end === "tap") out.push(...placeSymbol("conduitTap", c.target[0], c.target[1], { tag: "tap" }));
        else if (c.end === "arrow") {
          const deg = (Math.atan2(c.target[1] - knee[1], c.target[0] - knee[0]) * 180) / Math.PI;
          out.push(...placeSymbol("calloutArrow", c.target[0], c.target[1], { rotate: deg - 114.8, tag: "arrow" }));
        }
        words.push(...boxes);
        leaders.push(...legs);
        done = true;
      }
    }
    if (!done) throw new Error(`No room for the callout "${c.lines.join(" ")}"`);
  }
  return out;
}
