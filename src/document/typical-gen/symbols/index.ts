import type { PathSeg, Prim } from "../geometry.ts";
import { SCHNEIDER_SYMBOLS } from "./schneider-symbols.ts";
import type { SymbolAsset } from "./types.ts";

/**
 * Schneider's symbols as data. Each asset was lifted from the SE-011 vector
 * PDF by scripts/typical-gen/extract-symbols.py; the generator places them
 * instead of drawing its own guesses.
 */

export type SymbolId = keyof typeof SCHNEIDER_SYMBOLS & string;

export interface Placement {
  /** Mirror left-right about the origin. */
  flipX?: boolean;
  /** Rotation in degrees about the origin, clockwise on paper (y down). */
  rotate?: number;
  /** Stretch x only (a coil across a wider pin span). */
  scaleX?: number;
  tag?: string;
}

export function symbolAsset(id: string): SymbolAsset {
  const s = SCHNEIDER_SYMBOLS[id];
  if (!s) throw new Error(`No Schneider symbol "${id}"`);
  return s;
}

function mapper(x: number, y: number, o: Placement) {
  const a = ((o.rotate ?? 0) * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const sx = (o.scaleX ?? 1) * (o.flipX ? -1 : 1);
  return (px: number, py: number): [number, number] => {
    const u = px * sx;
    return [x + u * c - py * s, y + u * s + py * c];
  };
}

/** Where a named anchor of a symbol lands once placed at (x, y). */
export function anchorAt(id: string, name: string, x: number, y: number, o: Placement = {}): [number, number] {
  const a = symbolAsset(id).anchors[name];
  if (!a) throw new Error(`Symbol "${id}" has no anchor "${name}"`);
  return mapper(x, y, o)(a[0], a[1]);
}

/** The symbol's primitives placed with its origin at (x, y). */
export function placeSymbol(id: string, x: number, y: number, o: Placement = {}): Prim[] {
  const m = mapper(x, y, o);
  const tag = o.tag ?? `symbol:${id}`;
  const simple = !o.rotate && !o.flipX && (o.scaleX ?? 1) === 1;
  return symbolAsset(id).prims.map((p): Prim => {
    if (p.t === "image") {
      if (!simple) throw new Error(`Symbol "${id}": pictures place without transforms`);
      return { t: "image", x: x + p.x, y: y + p.y, w: p.w, h: p.h, href: p.href, tag };
    }
    const segs = p.segs.map((sg): PathSeg => {
      if (sg[0] === "Z") return sg;
      if (sg[0] === "C") {
        const [a, b] = m(sg[1], sg[2]);
        const [c, d] = m(sg[3], sg[4]);
        const [e, f] = m(sg[5], sg[6]);
        return ["C", a, b, c, d, e, f];
      }
      const [a, b] = m(sg[1], sg[2]);
      return [sg[0], a, b];
    });
    return { t: "path", segs, w: p.w, fill: p.fill, dash: p.dash, tag };
  });
}
