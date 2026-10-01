import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRODUCT_STENCILS, placeStencilView, productStencil } from "../src/document/typical-gen/symbols/products/index.ts";

/** Product stencil library (scripts/typical-gen/extract-products.py, docs/reference/products/stencil-library.md). */

const DIR = join(import.meta.dirname, "../src/document/typical-gen/symbols/products");

function box(segs: (string | number)[][]) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const sg of segs) for (let i = 1; i + 1 < sg.length; i += 2) { xs.push(sg[i] as number); ys.push(sg[i + 1] as number); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

describe("product stencils", () => {
  it("every maker module is listed in the library", () => {
    const makers = readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    for (const m of makers) {
      const files = readdirSync(join(DIR, m)).filter((f) => f.endsWith(".ts") && f !== "index.ts");
      const listed = PRODUCT_STENCILS.filter((s) => s.id.startsWith(`${m}/`));
      expect(listed.length, m).toBe(files.length);
    }
    expect(PRODUCT_STENCILS.length).toBeGreaterThan(60);
  });

  it("ids are unique and resolve", () => {
    const ids = PRODUCT_STENCILS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(productStencil(id).id).toBe(id);
  });

  it("every stencil parses: views with positive size, well-formed line work inside its box", () => {
    for (const s of PRODUCT_STENCILS) {
      expect(["vector", "drawn"], s.id).toContain(s.method);
      expect(s.source.url.length, s.id).toBeGreaterThan(0);
      const views = Object.entries(s.views);
      expect(views.length, s.id).toBeGreaterThan(0);
      for (const [name, v] of views) {
        const tag = `${s.id} ${name}`;
        expect(v.size[0], tag).toBeGreaterThan(0);
        expect(v.size[1], tag).toBeGreaterThan(0);
        expect(v.prims.length, tag).toBeGreaterThan(0);
        for (const p of v.prims) {
          expect(p.t, tag).toBe("path");
          expect(p.fill, tag).toBeUndefined();
          expect(p.w, tag).toBeGreaterThan(0);
          expect(p.segs[0]?.[0], tag).toBe("M");
          for (const sg of p.segs) {
            const n = { M: 3, L: 3, C: 7, Z: 1 }[sg[0]];
            expect(sg.length, tag).toBe(n);
            for (const x of sg.slice(1)) expect(Number.isFinite(x), tag).toBe(true);
          }
          const b = box(p.segs);
          const tol = 0.05 * Math.max(...v.size) + 0.02;
          expect(b.x0, tag).toBeGreaterThanOrEqual(-tol);
          expect(b.y0, tag).toBeGreaterThanOrEqual(-tol);
          expect(b.x1, tag).toBeLessThanOrEqual(v.size[0] + tol);
          expect(b.y1, tag).toBeLessThanOrEqual(v.size[1] + tol);
        }
      }
    }
  }, 60_000); // thousands of expects: allow for a busy machine running suites in parallel

  it("modules hold no raster or embedded images", () => {
    for (const m of readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      for (const f of readdirSync(join(DIR, m.name))) {
        const src = readFileSync(join(DIR, m.name, f), "utf8");
        expect(src, f).not.toMatch(/data:image|<image|base64|\.png|\.jpe?g/i);
      }
    }
  });

  it("lifted art is near the published size", () => {
    const cd43 = productStencil("verkada/CD43");
    expect(cd43.views.front!.size[0]).toBeCloseTo(6.1, 0);
    expect(productStencil("verkada/CB53-E").views.side!.size[0]).toBeCloseTo(11.85, 0);
    expect(productStencil("schlage/AD-400").views.front!.size[1]).toBeCloseTo(9.46, 2);
  });

  it("places a view at a sheet scale", () => {
    const v = productStencil("assa-abloy/M62").views.front!;
    const prims = placeStencilView(v, 1, 2, 0.25);
    const b = box(prims.flatMap((p) => p.segs));
    expect(b.x0).toBeCloseTo(1, 3);
    expect(b.x1).toBeCloseTo(1 + v.size[0] * 0.25, 2);
    expect(b.y0).toBeCloseTo(2, 3);
  });
});
