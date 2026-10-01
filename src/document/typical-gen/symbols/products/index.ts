import type { PathSeg, SymbolPrim } from "../types.ts";
import type { ProductStencil, StencilView } from "./types.ts";
import { STENCILS as VERKADA } from "./verkada/index.ts";
import { STENCILS as SCHLAGE } from "./schlage/index.ts";
import { STENCILS as ALLEGION } from "./allegion/index.ts";
import { STENCILS as ASSA_ABLOY } from "./assa-abloy/index.ts";
import { STENCILS as MISC } from "./misc/index.ts";

export type { ProductStencil, StencilView, PublishedSize } from "./types.ts";

/**
 * Product stencils: front, side (and sometimes top) views of the products EDC
 * installs, at full size in inches. Lifted from the makers' public vector
 * drawings by scripts/typical-gen/extract-products.py, or drawn from published
 * dimensions where no vector drawing exists. Catalog:
 * docs/reference/products/stencil-library.md.
 */
export const PRODUCT_STENCILS: ProductStencil[] = [...VERKADA, ...SCHLAGE, ...ALLEGION, ...ASSA_ABLOY, ...MISC];

const BY_ID = new Map(PRODUCT_STENCILS.map((s) => [s.id, s]));

export function productStencil(id: string): ProductStencil {
  const s = BY_ID.get(id);
  if (!s) throw new Error(`No product stencil "${id}"`);
  return s;
}

/** A view scaled to paper inches (scale 0.25 = 1:4), origin moved to (x, y). */
export function placeStencilView(view: StencilView, x: number, y: number, scale: number): SymbolPrim[] {
  return view.prims.map((p) => ({
    ...p,
    segs: p.segs.map((sg): PathSeg => {
      if (sg[0] === "Z") return sg;
      const v = (sg.slice(1) as number[]).map((n, i) => (i % 2 === 0 ? x + n * scale : y + n * scale));
      return [sg[0], ...v] as PathSeg;
    }),
  }));
}
