import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import type { CableSpec, TypicalSpec } from "./types.ts";

/**
 * The cords inside a rack that join two named ports (the fiber jumper into
 * the switch's SFP+ port, the switches' line cords to the PDU, the PDU's cord
 * to the UPS) and the UPS's own cord to its receptacle. Schneider's rack
 * sheets (SE-014) draw none of them; Plot draws each so the installer sees
 * every cord the typical lists, and so the circuit check finds every
 * conductor drawn. Patch cords stay off: the Patching Schedule is theirs.
 *
 * Each cord leaves its item's left end, runs in its own lane left of the
 * rack and returns to the other item; the longest run takes the lane nearest
 * the rack so no cord crosses another's words. Its name sits left of the
 * lanes at the run's middle with a short tick to its lane.
 */

const LANE = pt(6);

export interface RackCordLayout {
  cords: CableSpec[];
  /** Width the lanes need, inches. */
  lanesW: number;
  /** Width the words need left of the lanes, inches. */
  wordsW: number;
}

const words = (c: CableSpec): string[] => [c.tickText ?? c.code, ...(c.home ? [c.home] : [])];

/** The cords with conductors that live in the rack, and the room they need. */
export function rackCordLayout(spec: TypicalSpec): RackCordLayout {
  const cords = spec.cables.filter((c) => c.inRack && c.conductors.length > 0);
  const wordsW = cords.length ? Math.max(...cords.flatMap((c) => words(c).map((s) => textWidth(s, TEXT.body)))) + pt(8) : 0;
  return { cords, lanesW: cords.length * LANE, wordsW };
}

export interface ItemBox {
  y: number;
  h: number;
}

/**
 * Draw the cords. `lanesLeft` is the left edge of the lanes, `itemLeft` the
 * x where a cord meets an item (its bar's left end), `floorY` where a cord to
 * a receptacle ends. Each poly carries the tag `cord:<cable id>`.
 */
export function rackCords(layout: RackCordLayout, items: Map<string, ItemBox>, lanesLeft: number, itemLeft: number, floorY: number): Prim[] {
  const out: Prim[] = [];
  const ends = (c: CableSpec) => c.conductors[0]!.to.map((r) => r.part).filter((p) => items.has(p));
  const midY = (p: string) => items.get(p)!.y + items.get(p)!.h / 2;
  const span = (c: CableSpec) => {
    const ys = ends(c).map(midY);
    return ys.length > 1 ? Math.abs(ys[0]! - ys[1]!) : floorY - (ys[0] ?? floorY);
  };
  // Shortest outermost (index 0), longest next to the rack.
  const order = [...layout.cords].filter((c) => ends(c).length > 0).sort((a, b) => span(a) - span(b));
  // Several cords on one item land a little apart.
  const uses = new Map<string, number>();
  const total = new Map<string, number>();
  for (const c of order) for (const p of ends(c)) total.set(p, (total.get(p) ?? 0) + 1);
  const portY = (p: string): number => {
    const k = uses.get(p) ?? 0;
    uses.set(p, k + 1);
    const n = total.get(p)!;
    const gap = Math.min(pt(2), items.get(p)!.h / (n + 1));
    return midY(p) + (k - (n - 1) / 2) * gap;
  };
  const runs = order.map((c, i) => {
    const lx = lanesLeft + (i + 0.5) * LANE;
    const [a, b] = ends(c);
    const y1 = portY(a!);
    const y2 = b ? portY(b) : floorY;
    const pts: [number, number][] = b ? [[itemLeft, y1], [lx, y1], [lx, y2], [itemLeft, y2]] : [[itemLeft, y1], [lx, y1], [lx, y2]];
    out.push({ t: "poly", pts, w: WEIGHT.thin, tag: `cord:${c.id}` });
    if (!b) out.push({ t: "poly", pts: [[lx - pt(1.2), y2 - pt(3)], [lx + pt(1.2), y2 - pt(3)], [lx, y2]], w: WEIGHT.thin, closed: true, fill: "#000", tag: `cordEnd:${c.id}` });
    return { c, lx, lo: Math.min(y1, y2), hi: Math.max(y1, y2) };
  });
  // Names top to bottom, left of the lanes at each run's middle, clear of the one above and on the run.
  const wordsRight = lanesLeft - pt(4);
  let lastY = -Infinity;
  for (const r of [...runs].sort((p, q) => p.lo + p.hi - (q.lo + q.hi))) {
    const lines = words(r.c);
    const y = Math.min(Math.max((r.lo + r.hi) / 2, lastY + pt(7)), r.hi);
    lastY = y + (lines.length - 1) * pt(6);
    out.push({ t: "line", x1: wordsRight + pt(1.5), y1: y, x2: r.lx, y2: y, w: WEIGHT.thin, tag: `cordTick:${r.c.id}` });
    out.push({ t: "circle", cx: r.lx, cy: y, r: pt(0.8), sw: WEIGHT.thin, fill: "#000", tag: `cordTick:${r.c.id}` });
    lines.forEach((t, k) => out.push({ t: "text", x: wordsRight, y: y + pt(1.8) + k * pt(6), s: t, size: TEXT.body, anchor: "end", tag: `cordWords:${r.c.id}` }));
  }
  return out;
}
