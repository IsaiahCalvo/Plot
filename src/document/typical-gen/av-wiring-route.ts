import { TEXT, pt } from "./geometry.ts";
import { SE } from "./se011.ts";
import { dot } from "./symbols.ts";
import type { Pen } from "./wiring.ts";
import { fanSeg } from "./av-wiring-draw.ts";
import type { CableSpec } from "./types.ts";

/**
 * Conductors routed inside a Junction Box, the way SE-011 SEC-M01 M3 draws
 * its 6062 module: each cable opens into its conductors in the box (a small
 * fork), every conductor runs square (down, across, down), and where two
 * must cross they cross once, plainly, on straight runs inside the box. Below
 * the box each conductor drops straight onto its screw, so the fans onto the
 * device are clean. A flying lead is spliced (dot) in the box instead.
 */

export interface BoxEnd {
  cable: CableSpec;
  net: string;
  /** Where the cable comes down into the box. */
  x: number;
  /** Per conductor: the screw or lead it lands on (undefined: not landed here), and whether that is a flying lead. */
  pins: (number | undefined)[];
  leads: boolean[];
  key: (i: number) => string;
}

export interface BoxBands {
  /** Where cables open, the lowest level a conductor may run across at, the splice row, and the device top. */
  cab: number;
  levelMax: number;
  splice: number;
  devTop: number;
}

/** Second wire under one screw, clear of the first wire's color word (as the plain fan). */
const SECOND = pt(3.4);
const FORK = pt(3);

interface Route {
  net: string;
  color: string;
  sx: number;
  tx: number;
  /** Final x on the screw (a second wire meets the screw from beside it). */
  px: number;
  end: number;
  lead: boolean;
  second: boolean;
  /** Runs straight across into an already used splice, at the splice row. */
  flat: boolean;
}

type Seg = [number, number, number, number];

function segsOf(r: Route, level: number, cab: number): Seg[] {
  const y = r.flat ? r.end : level;
  return [
    [r.sx, cab + FORK, r.sx, y],
    [r.sx, y, r.tx, y],
    [r.tx, y, r.tx, r.end],
  ];
}

/** Proper crossings and overlaps between two routes (overlaps cost more: they would read as one wire). */
function cost(a: Seg[], b: Seg[]): number {
  let n = 0;
  for (const [ax1, ay1, ax2, ay2] of a) {
    for (const [bx1, by1, bx2, by2] of b) {
      const aV = ax1 === ax2;
      const bV = bx1 === bx2;
      if (aV && !bV) n += cross(ax1, ay1, ay2, by1, bx1, bx2);
      else if (!aV && bV) n += cross(bx1, by1, by2, ay1, ax1, ax2);
      else if (aV && bV && Math.abs(ax1 - bx1) < 1e-6 && overlap(ay1, ay2, by1, by2)) n += 10;
      else if (!aV && !bV && Math.abs(ay1 - by1) < 1e-6 && overlap(ax1, ax2, bx1, bx2)) n += 10;
    }
  }
  return n;
}
const between = (v: number, a: number, b: number) => v > Math.min(a, b) + 1e-6 && v < Math.max(a, b) - 1e-6;
const cross = (vx: number, vy1: number, vy2: number, hy: number, hx1: number, hx2: number) => (between(vx, hx1, hx2) && between(hy, vy1, vy2) ? 1 : 0);
const overlap = (a1: number, a2: number, b1: number, b2: number) => Math.min(Math.max(a1, a2), Math.max(b1, b2)) - Math.max(Math.min(a1, a2), Math.min(b1, b2)) > 1e-6;

function* perms(n: number): Generator<number[]> {
  const a = [...Array(n).keys()];
  const go = function* (k: number): Generator<number[]> {
    if (k === n) yield [...a];
    for (let i = k; i < n; i++) {
      [a[k], a[i]] = [a[i]!, a[k]!];
      yield* go(k + 1);
      [a[k], a[i]] = [a[i]!, a[k]!];
    }
  };
  yield* go(0);
}

/** Route every conductor of the cables that open in one device's Junction Box. */
export function routeInBox(pen: Pen, ends: BoxEnd[], b: BoxBands, landed: Set<string>): void {
  const routes: Route[] = [];
  const spliced = new Set<number>();
  for (const e of ends) {
    const used = e.cable.conductors.map((_, i) => i).filter((i) => e.pins[i] !== undefined);
    // The fork keeps the conductors in the order of their screws, so no two of one cable cross.
    const order = [...used].sort((i, j) => e.pins[i]! - e.pins[j]!);
    order.forEach((i, k) => {
      const px = e.pins[i]!;
      const id = e.key(i);
      const second = !e.leads[i] && landed.has(id);
      landed.add(id);
      const flat = e.leads[i]! && spliced.has(px);
      if (e.leads[i]) spliced.add(px);
      routes.push({
        net: `${e.net}#${i}`, color: e.cable.conductors[i]!.color, sx: e.x + (k - (order.length - 1) / 2) * SE.pitch,
        tx: second ? px + SECOND : px, px, end: e.leads[i] ? b.splice : second ? b.devTop - pt(3) : b.devTop, lead: !!e.leads[i], second, flat,
      });
    });
  }
  const n = routes.length;
  const step = n > 1 ? Math.min(pt(7), (b.levelMax - b.cab - FORK - pt(4)) / (n - 1)) : 0;
  const levelAt = (k: number) => b.cab + FORK + pt(4) + k * step;
  let best: number[] = [...Array(n).keys()];
  let bestCost = Infinity;
  if (n <= 7) {
    for (const p of perms(n)) {
      const segs = routes.map((r, i) => segsOf(r, levelAt(p[i]!), b.cab));
      let c = 0;
      for (let i = 0; i < n && c < bestCost; i++) for (let j = i + 1; j < n; j++) c += cost(segs[i]!, segs[j]!);
      if (c < bestCost) [bestCost, best] = [c, p];
    }
  }
  routes.forEach((r, i) => {
    const [v1, h, v2] = segsOf(r, levelAt(best[i]!), b.cab);
    fanSeg(pen, r.net, endsX(ends, r), b.cab, r.sx, b.cab + FORK);
    for (const s of [v1!, h!, v2!]) if (s[0] !== s[2] || s[1] !== s[3]) fanSeg(pen, r.net, ...s);
    if (r.lead) {
      pen.prims.push(dot(r.px, b.splice));
      // The lead itself runs on down to the device, once per lead.
      if (!r.flat) pen.seg(`${r.net}~lead`, r.px, b.splice, r.px, b.devTop);
      return;
    }
    if (r.second) {
      fanSeg(pen, r.net, r.tx, b.devTop - pt(3), r.px + pt(0.6), b.devTop);
      // The out-cable's conductor is named too (M3 names every fanned conductor), higher on its drop than the in-cable's word.
      pen.prims.push({ t: "text", x: r.tx + SE.colorDx, y: b.levelMax + (b.devTop - b.levelMax) * 0.28, s: r.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
      return;
    }
    // Color word on the drop below the box, as on a plain fan.
    pen.prims.push({ t: "text", x: r.px + SE.colorDx, y: b.levelMax + (b.devTop - b.levelMax) * 0.62, s: r.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
  });
  // Spliced conductors carry their color on their longer run in the box (Schneider names every conductor).
  routes.forEach((r, i) => {
    if (!r.lead) return;
    const y = r.flat ? r.end : levelAt(best[i]!);
    const [x, a, z] = y - (b.cab + FORK) >= r.end - y ? [r.sx, b.cab + FORK, y] : [r.tx, y, r.end];
    pen.prims.push({ t: "text", x: x + SE.colorDx, y: (a + z) / 2, s: r.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
  });
}

/** The cable's own x for a route (the fork starts there). */
function endsX(ends: BoxEnd[], r: Route): number {
  const e = ends.find((q) => r.net.startsWith(`${q.net}#`));
  return e ? e.x : r.sx;
}
