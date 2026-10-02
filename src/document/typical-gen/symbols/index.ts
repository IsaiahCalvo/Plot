import type { PathSeg, Prim } from "../geometry.ts";
import { SCHNEIDER_SYMBOLS } from "./schneider-symbols.ts";
import { AXIS_SYMBOLS } from "./axis-symbols.ts";
import { BOGEN_SYMBOLS } from "./bogen-symbols.ts";
import { CAMERA_ART } from "./camera-art.ts";
import { CAMERA_ART_GX } from "./camera-art-gx.ts";
import { CAMERA_SHAPES } from "../camera-shape-set.ts";
import type { SymbolAsset } from "./types.ts";
import { networkSymbol } from "./network-art.ts";

/**
 * Symbols as data: Schneider's line work lifted from the SE-011 vector PDF
 * (scripts/typical-gen/extract-symbols.py) and Axis's camera and mount art
 * lifted from Axis's vector dimension drawings (extract-axis.py), and Bogen's
 * speaker, transformer and attenuator art from its connectivity drawings
 * (extract-bogen.py). The
 * generator places them instead of drawing its own guesses.
 */

const ALL: Record<string, SymbolAsset> = { ...SCHNEIDER_SYMBOLS, ...AXIS_SYMBOLS, ...CAMERA_ART, ...CAMERA_ART_GX, ...CAMERA_SHAPES, ...BOGEN_SYMBOLS };

export interface Placement {
  /** Mirror left-right about the origin. */
  flipX?: boolean;
  /** Rotation in degrees about the origin, clockwise on paper (y down). */
  rotate?: number;
  /** Stretch x only (a coil across a wider pin span). */
  scaleX?: number;
  /** Uniform scale (camera art is stored at real size, inches; a view draws it at paper scale). */
  scale?: number;
  tag?: string;
}

export function symbolAsset(id: string): SymbolAsset {
  // Network art: drawn looks, and vendor looks loaded at run time (network-art.ts).
  const s = ALL[id] ?? networkSymbol(id);
  if (!s) throw new Error(`No symbol "${id}"`);
  return s;
}

function mapper(x: number, y: number, o: Placement) {
  const a = ((o.rotate ?? 0) * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = o.scale ?? 1;
  const sx = (o.scaleX ?? 1) * (o.flipX ? -1 : 1) * k;
  return (px: number, py: number): [number, number] => {
    const u = px * sx;
    const v = py * k;
    return [x + u * c - v * s, y + u * s + v * c];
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
  return symbolAsset(id).prims.map((p): Prim => {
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
