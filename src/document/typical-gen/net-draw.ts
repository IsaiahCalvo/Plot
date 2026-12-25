import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import { keyAt, stackCallouts, inkBounds, type ViewOut } from "./av-view-parts.ts";

/** Drawing pieces the network views share (net-section.ts, net-wall.ts, net-rack.ts). */

export const bi = { bold: true, italic: true } as const;

/** A concrete slab with Schneider's 45° hatch (SE-011 N1). */
export function slab(x: number, y: number, w: number, h = pt(4.5)): Prim[] {
  const out: Prim[] = [{ t: "rect", x, y, w, h, sw: WEIGHT.thin, tag: "slab" }];
  for (let hx = x - pt(1.42); hx < x + w; hx += pt(6)) {
    const a = Math.max(hx, x);
    const b = Math.min(hx + h, x + w);
    if (b <= a) continue;
    const yAt = (px: number) => y + h - ((px - hx) / h) * h;
    out.push({ t: "line", x1: a, y1: yAt(a), x2: b, y2: yAt(b), w: 0.55, tag: "hatch" });
  }
  return out;
}

export const rect = (x: number, y: number, w: number, h: number, tag: string, sw: number = WEIGHT.thin, fill?: string): Prim =>
  ({ t: "rect", x, y, w, h, sw, tag, ...(fill ? { fill } : {}) });

export const caption = (x: number, y: number, s: string, tag: string): Prim => ({ t: "text", x, y, s, size: TEXT.body, anchor: "middle", bold: true, tag });

/** Key bubbles for the parts that have numbers. */
export function keysFor(keyed: { id: string; x: number; y: number; dx?: number; dy?: number }[], keys: Map<string, number>): Prim[] {
  return keyed.filter((k) => keys.has(k.id)).flatMap((k) => keyAt(k.x, k.y, keys.get(k.id)!, k.dx, k.dy));
}

/** Words left and right of a view in N1's columns; the view moves right when words reach left of `x0`. */
export function finish(out: Prim[], callouts: Parameters<typeof stackCallouts>[0], x0: number, left: number, right: number, minW: number, h: number): ViewOut {
  out.push(...stackCallouts(callouts.filter((c) => c.side > 0), right, pt(12)));
  out.push(...stackCallouts(callouts.filter((c) => c.side < 0), left, pt(12)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: Math.max(minW, all.x + all.w - x0) + dx, h };
}
