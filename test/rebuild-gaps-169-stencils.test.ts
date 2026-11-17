import { describe, expect, it } from "vitest";
import { productModel } from "../src/document/typical-gen/symbols/products/index.ts";
import { builtinLibraryParts } from "../src/document/typicals-builtin-wiring.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { TAP_7DB } from "../src/document/typical-gen/presets/cellular-parts.ts";
import type { PartSpec } from "../src/document/typical-gen/types.ts";

/** Why a part's named stencil does not draw, or null when it does. */
function missing(part: PartSpec): string | null {
  if (!part.stencil) return null;
  try {
    const model = productModel(part.stencil.model);
    return model.views[part.stencil.view] ? null : `${part.stencil.model} has no ${part.stencil.view} view`;
  } catch (error) {
    return (error as Error).message;
  }
}

/** ClickUp rebuild job 169 (Black Horse Pike): the library's -7 dB tap named a stencil Plot did not have. */
describe("rebuild gap 169: every library part's stencil exists", () => {
  it("the -7 dB taps 859120 and 859114 draw as Wilson's tap", () => {
    expect(missing(TAP_7DB)).toBeNull();
    expect(productModel("wilson/859120").stencil.id).toBe(productModel("wilson/859119").stencil.id);
    expect(productModel("wilson/859114").stencil.id).toBe(productModel("wilson/859119").stencil.id);
  });

  it("every library part names a stencil model and view that exist", () => {
    const broken = builtinLibraryParts().flatMap((one) => {
      const why = missing(one.part);
      return why ? [`${one.id}: ${why}`] : [];
    });
    expect(broken).toEqual([]);
  });

  it("every part of every library Typical names a stencil model and view that exist", () => {
    const broken = builtinTypicalsLibrary().typicals.flatMap((t) =>
      (t.wiring?.parts ?? []).flatMap((part) => {
        const why = missing(part);
        return why ? [`${t.family}${t.number} ${part.id}: ${why}`] : [];
      }),
    );
    expect(broken).toEqual([]);
  });
});
