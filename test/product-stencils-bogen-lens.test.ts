import { describe, expect, it } from "vitest";
import { PRODUCT_STENCILS, productModel, productStencil } from "../src/document/typical-gen/symbols/products/index.ts";

/** Bogen paging and LENS stencils (docs/ui/build-v3/stencils/bogen-lens.md). */

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.02);

describe("Bogen and LENS stencils", () => {
  it("cover the paging and LENS parts EDC installs", () => {
    for (const id of [
      "bogen/S86T725PG8WBR", "bogen/S810T725PG8W", "bogen/NQ-S1810CT-G3", "bogen/RE84", "bogen/TB8", "bogen/CSD2X2",
      "bogen/WBS8T725BR", "bogen/MB8TSQ", "bogen/MB8TSL", "bogen/NQ-S1810WT-G3", "bogen/NQ-S1810WBC", "bogen/SPT15A",
      "bogen/NQ-E7020", "lens/SS2470LD-EN", "lens/RECT37", "lens/EADV3", "algo/8180", "algo/8186",
    ]) expect(productModel(id).stencil.id, id).toBeTruthy();
  });

  it("are drawn at true scale (published sizes)", () => {
    near(productStencil("bogen/ceiling-s86").views.bottom!.size[0], 13);
    near(productStencil("bogen/ceiling-s86").views.side!.size[1], 3.25);
    const wbs = productStencil("bogen/WBS8").views;
    near(wbs.rear!.size[0], 9.5);
    near(wbs.side!.size[0], 5.25);
    near(productStencil("bogen/nq-s1810wbc").views.front!.size[1], 13.8);
    near(productStencil("bogen/MB8TSL").views.side!.size[0], 5.375);
    near(productStencil("bogen/SPT15A").views.front!.size[0], 9);
    near(productStencil("bogen/NQ-E7020").views.front!.size[1], 4.5);
    near(productStencil("lens/RECT37").views.front!.size[0], 7.23);
    near(productStencil("lens/EADV3").views.front!.size[0], 20.8125);
    near(productStencil("algo/8180").views.front!.size[1], 7);
  });

  it("one look per set of models that look alike", () => {
    const s86 = ["S86T725PG8W", "S86T725PG8WBR", "S810T725PG8W", "S86T725PG8U"].map((m) => productModel(`bogen/${m}`).stencil.id);
    expect(new Set(s86)).toEqual(new Set(["bogen/ceiling-s86"]));
    expect(productModel("bogen/MB8TSQ").stencil.id).not.toBe(productModel("bogen/MB8TSL").stencil.id);
    expect(productModel("bogen/NQ-S1810WT-G3").stencil.id).not.toBe(productModel("bogen/NQ-S1810WBC").stencil.id);
  });

  it("carry no maker logos as text", () => {
    for (const s of PRODUCT_STENCILS.filter((x) => /^(bogen|lens|algo)\//.test(x.id))) {
      expect(s.views, s.id).toBeTruthy();
      for (const v of Object.values(s.views)) for (const p of v.prims) expect(p.t).toBe("path");
    }
  });
});
