import type { PathSeg } from "../typical-gen/symbols/types.ts";
import type { Prim } from "../typical-gen/geometry.ts";

/**
 * A maker's board front at real size (inches, y down, origin at the art's top
 * left), as verkada-board-art.ts holds it: each shape (a printed letter, a
 * screw ring, a block outline) once, placed by `marks` [shape, x, y]. Width 0
 * is a filled shape (the printed words); others are lines of that weight in
 * points. `terminals` names each screw as panel-layout/catalog.ts does
 * ("Door 1 D0", "12V+ (AUX)").
 */
export interface BoardArt {
  readonly size: readonly [number, number];
  readonly shapes: readonly { readonly w: number; readonly segs: readonly (readonly (string | number)[])[] }[];
  readonly marks: readonly (readonly [number, number, number])[];
  readonly terminals: Readonly<Record<string, readonly [number, number]>>;
}

/** The board's line work and words as sheet prims, its top left at (x, y), `k` sheet inches per real inch. */
export function boardPrims(art: BoardArt, x: number, y: number, k: number): Prim[] {
  const byW = new Map<number, PathSeg[]>();
  for (const [i, mx, my] of art.marks) {
    const shape = art.shapes[i];
    if (!shape) continue;
    const out = byW.get(shape.w) ?? [];
    for (const s of shape.segs) {
      const seg = s.map((v, j) => (j === 0 ? v : j % 2 ? x + (mx + (v as number)) * k : y + (my + (v as number)) * k));
      out.push(seg as PathSeg);
    }
    byW.set(shape.w, out);
  }
  return [...byW.entries()].map(([w, segs]): Prim => (w === 0 ? { t: "path", segs, w: 0, fill: "#000000" } : { t: "path", segs, w }));
}

/** "Door 1 −" or "Door 1 -": the sheets print a true minus, the art's names a hyphen. */
const plain = (s: string): string => s.replace(/−/g, "-");

/** Where a terminal sits on the sheet, or null when the board has no screw of that name. */
export function boardTerminal(art: BoardArt, name: string, x: number, y: number, k: number): [number, number] | null {
  const at = art.terminals[plain(name)];
  return at ? [x + at[0] * k, y + at[1] * k] : null;
}
