import { describe, expect, it } from "vitest";
import { createProject, parsePlot, serializePlot } from "../src/document/model.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { PRODUCT_STENCILS, STENCIL_ALIASES, productModel, productStencil } from "../src/document/typical-gen/symbols/products/index.ts";
import type { StencilView } from "../src/document/typical-gen/symbols/products/index.ts";

/**
 * Isaiah: CD43 to CD63-E share one stencil, and he does not want the CD63's
 * vertical lines. Stencil fix round 3 split `verkada/dome-cd63` out; it is
 * merged back into `verkada/dome-cd43`, and old files naming it still draw.
 */

const FAMILY = ["CD43", "CD43-E", "CD53", "CD53-E", "CD63", "CD63-E"];

/** Straight vertical segments longer than `min` inches (the CD63 art's lens-bracket lines ran 1.5 to 1.9 in). */
function verticals(view: StencilView, min: number): number {
  let n = 0;
  for (const p of view.prims) {
    let at: [number, number] | null = null;
    for (const sg of p.segs) {
      if (sg[0] === "Z") continue;
      const x = sg[sg.length - 2] as number;
      const y = sg[sg.length - 1] as number;
      if (sg[0] === "L" && at && Math.abs(x - at[0]) < 0.01 && Math.abs(y - at[1]) > min) n++;
      at = [x, y];
    }
  }
  return n;
}

describe("CD43 to CD63-E share one dome stencil", () => {
  it("every model in the family resolves to dome-cd43", () => {
    for (const m of FAMILY) expect(productModel(`verkada/${m}`).stencil.id, m).toBe("verkada/dome-cd43");
    expect(PRODUCT_STENCILS.some((s) => s.id === "verkada/dome-cd63")).toBe(false);
  });

  it("the shared stencil has no vertical lines in the dome", () => {
    for (const m of FAMILY) {
      for (const [name, v] of Object.entries(productModel(`verkada/${m}`).views)) expect(verticals(v, 0.5), `${m} ${name}`).toBe(0);
    }
  });

  it("the old dome-cd63 id maps to the shared stencil", () => {
    expect(STENCIL_ALIASES["verkada/dome-cd63"]).toBe("verkada/dome-cd43");
    expect(productStencil("verkada/dome-cd63")).toBe(productStencil("verkada/dome-cd43"));
    const old = productModel("verkada/dome-cd63");
    expect(old.stencil.id).toBe("verkada/dome-cd43");
    expect(old.views.front!.size[1]).toBeCloseTo(productModel("verkada/CD63").views.front!.size[1], 6);
  });

  it("an old job whose typical names dome-cd63 still opens and draws", () => {
    const m6 = builtinTypicalsLibrary().typicals.find((t) => `${t.family}${t.number}` === "M6");
    expect(m6?.wiring).toBeTruthy();
    const withStencil = m6!.wiring!.parts.filter((p) => p.stencil);
    expect(withStencil.length).toBeGreaterThan(1);
    // A file saved while dome-cd63 existed: one part names the old look, one names CD63-E.
    const raw = JSON.parse(serializePlot(createProject({ name: "Old dome job" })));
    const old = JSON.parse(JSON.stringify(m6));
    const ids = new Set(withStencil.slice(0, 2).map((p) => p.id));
    let i = 0;
    old.wiring.parts = old.wiring.parts.map((p: { id: string; stencil?: unknown }) =>
      ids.has(p.id) ? { ...p, stencil: { model: i++ === 0 ? "verkada/dome-cd63" : "verkada/CD63-E", view: "front" } } : p);
    raw.typicals = [...(raw.typicals ?? []), old];
    const doc = parsePlot(JSON.stringify(raw));
    const typical = doc.typicals.find((t) => t.id === m6!.id)!;
    expect(typical.wiring!.parts.filter((p) => p.stencil?.model.startsWith("verkada/")).map((p) => p.stencil!.model).sort())
      .toEqual(["verkada/CD63-E", "verkada/dome-cd63"]);
    const col = generatedColumn(typical);
    expect(col?.ok, col && !col.ok ? col.reason : "").toBe(true);
  });
});
