import type { PathSeg, SymbolPrim } from "../types.ts";
import type { ProductStencil, StencilModel, StencilView } from "./types.ts";
import { STENCILS as VERKADA } from "./verkada/index.ts";
import { STENCILS as AXIS } from "./axis/index.ts";
import { STENCILS as SCHLAGE } from "./schlage/index.ts";
import { STENCILS as ALLEGION } from "./allegion/index.ts";
import { STENCILS as ASSA_ABLOY } from "./assa-abloy/index.ts";
import { STENCILS as MISC } from "./misc/index.ts";
import { STENCILS as BOGEN } from "./bogen/index.ts";
import { STENCILS as LENS } from "./lens/index.ts";
import { STENCILS as ALGO } from "./algo/index.ts";
import { STENCILS as HONEYWELL } from "./honeywell/index.ts";
import { STENCILS as WILSON } from "./wilson/index.ts";
import { STENCILS as UBIQUITI } from "./ubiquiti/index.ts";
import { STENCILS as HAND } from "./hand/index.ts";
import { vendorModelStencil, vendorStencil } from "./vendor.ts";

export type { ProductStencil, StencilModel, StencilView, PublishedSize } from "./types.ts";
export { fetchVendorArt, markPrints, parseVendorArt, registerVendorArt, unregisterVendorArt, vendorArtGeneration, vendorArtStatus, vendorBundles, VENDOR_ART_FORMAT } from "./vendor.ts";
export type { VendorArtBundle, VendorArtStatus } from "./vendor.ts";

/**
 * Product stencils: front, side (and sometimes top) views of the products EDC
 * installs, at full size in inches. One stencil per look: models that look
 * the same share it and are sized from their published dimensions
 * (`productModel`). Lifted from the makers' public vector drawings, traced
 * from their raster drawings, or drawn from published dimensions, by
 * scripts/typical-gen/extract-products.py. Catalog:
 * docs/reference/products/stencil-library.md.
 */
export const PRODUCT_STENCILS: ProductStencil[] = [...VERKADA, ...AXIS, ...SCHLAGE, ...ALLEGION, ...ASSA_ABLOY, ...MISC, ...BOGEN, ...LENS, ...ALGO, ...HONEYWELL, ...WILSON, ...UBIQUITI, ...HAND];

const BY_ID = new Map(PRODUCT_STENCILS.map((s) => [s.id, s]));

/**
 * Looks that were merged into another look. An old job or typical that still
 * names the old id resolves to the shared one. `verkada/dome-cd63` was split
 * out in stencil fixes round 3 (with the CD63 lens bracket's vertical lines);
 * Isaiah wants CD43 to CD63-E on one clean stencil, so it maps to `dome-cd43`.
 */
export const STENCIL_ALIASES: Readonly<Record<string, string>> = {
  "verkada/dome-cd63": "verkada/dome-cd43",
};

/** A merged look's id, read as a model, means the model it was first drawn for. */
const MODEL_ALIASES: Readonly<Record<string, string>> = {
  "verkada/dome-cd63": "verkada/CD63",
};

/** A look by id: built in, or vendor art registered at run time (vendor.ts). */
export function productStencil(id: string): ProductStencil {
  const s = BY_ID.get(STENCIL_ALIASES[id] ?? id) ?? vendorStencil(id);
  if (!s) throw new Error(`No product stencil "${id}"`);
  return s;
}

/** A model, its shared stencil, and that stencil's views at the model's own size. */
export interface ProductModel {
  /** `<maker folder>/<model>`, e.g. `verkada/CD63-E`. */
  id: string;
  stencil: ProductStencil;
  model: StencilModel;
  views: Record<string, StencilView>;
}

/** Every model the library covers, model id -> its shared stencil and scale. */
export const PRODUCT_MODELS: Map<string, { stencil: ProductStencil; model: StencilModel }> = new Map(
  PRODUCT_STENCILS.flatMap((s) => s.models.map((m) => [`${s.id.split("/")[0]}/${m.model}`, { stencil: s, model: m }] as const)),
);

/** Scale a view about its top-left corner (a model sized from its look's stencil). */
export function scaleStencilView(view: StencilView, sx: number, sy: number): StencilView {
  if (sx === 1 && sy === 1) return view;
  return {
    size: [view.size[0] * sx, view.size[1] * sy],
    prims: view.prims.map((p) => ({
      ...p,
      segs: p.segs.map((sg): PathSeg => {
        if (sg[0] === "Z") return sg;
        const v = (sg.slice(1) as number[]).map((n, i) => n * (i % 2 === 0 ? sx : sy));
        return [sg[0], ...v] as PathSeg;
      }),
    })),
  };
}

/** Resolve a model (`verkada/CD63-E`) to its shared stencil, sized to that model. */
export function productModel(id: string): ProductModel {
  const vendor = vendorModelStencil(id);
  // An old look id named as a model (`verkada/dome-cd63`) draws as that look's first model, now on the shared look.
  const hit = PRODUCT_MODELS.get(id) ?? (MODEL_ALIASES[id] ? PRODUCT_MODELS.get(MODEL_ALIASES[id]) : undefined) ??
    (vendor ? { stencil: vendor, model: vendor.models.find((m) => `${id.split("/")[0]}/${m.model}` === id)! } : undefined);
  if (!hit) throw new Error(`No product model "${id}"`);
  const views: Record<string, StencilView> = {};
  for (const [name, v] of Object.entries(hit.stencil.views)) {
    const [sx, sy] = hit.model.scale?.[name] ?? [1, 1];
    views[name] = scaleStencilView(v, sx, sy);
  }
  return { id, stencil: hit.stencil, model: hit.model, views };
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
