import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  PRODUCT_MODELS,
  parseVendorArt,
  productModel,
  productStencil,
  registerVendorArt,
  unregisterVendorArt,
  vendorBundles,
  VENDOR_ART_FORMAT,
} from "../src/document/typical-gen/symbols/products/index.ts";
import { readVendorArt, vendorArtDir } from "../src/node/vendor-art.ts";

/** Vendor stencil art (scripts/typical-gen/extract-vendor.py, docs/ui/build-v3/stencils/vendor-import.md). */

const ROOT = join(import.meta.dirname, "..");

function bundle(maker = "acme", extra: Record<string, unknown> = {}) {
  const view = { size: [19, 1.75], prims: [{ t: "path", w: 0.35, segs: [["M", 0, 0], ["L", 19, 0], ["L", 19, 1.75], ["L", 0, 1.75], ["Z"]] }] };
  return {
    format: VENDOR_ART_FORMAT, maker, makerName: "Acme", license: "test", source: "https://example.com",
    stencils: [{
      id: `${maker}/panel-24`, maker: "Acme", model: "P24 / P24-B", name: "Patch panel 24", kind: "patch-panel", method: "vector",
      source: { url: "https://example.com", note: "test" }, published: { w: 19, h: 1.75 },
      views: { front: view, rear: view },
      models: [{ model: "P24", name: "P24", published: { w: 19, h: 1.75 } }, { model: "P24-B", name: "P24-B", published: { w: 19, h: 1.75 } }],
    }],
    ...extra,
  };
}

afterEach(() => unregisterVendorArt("acme"));

describe("vendor art", () => {
  it("registers a bundle and resolves its looks and models like built-in ones", () => {
    expect(() => productModel("acme/P24")).toThrow();
    expect(registerVendorArt(bundle())).toBe(1);
    expect(productStencil("acme/panel-24").kind).toBe("patch-panel");
    const m = productModel("acme/P24-B");
    expect(m.stencil.id).toBe("acme/panel-24");
    expect(m.views.front!.size).toEqual([19, 1.75]);
    expect(vendorBundles().map((b) => b.maker)).toContain("acme");
    expect(PRODUCT_MODELS.has("acme/P24")).toBe(false); // the shipped table stays vendor-free
    unregisterVendorArt("acme");
    expect(() => productStencil("acme/panel-24")).toThrow();
  });

  it("rejects malformed bundles", () => {
    expect(() => parseVendorArt({ ...bundle(), format: "x" })).toThrow();
    expect(() => parseVendorArt(bundle("Bad Maker"))).toThrow();
    const b = bundle();
    (b.stencils[0]!.views.front.prims[0] as Record<string, unknown>).fill = "#000";
    expect(() => parseVendorArt(b)).toThrow(/line work/);
    const c = bundle();
    c.stencils[0]!.models[0]!.model = "FG-60/61F";
    expect(() => parseVendorArt(c)).toThrow(/bad model/);
    const d = bundle();
    d.stencils[0]!.id = "other/panel-24";
    expect(() => parseVendorArt(d)).toThrow();
  });

  it("reads bundles from the PLOT_VENDOR_ART folder and reports broken files", () => {
    const dir = mkdtempSync(join(tmpdir(), "plot-vendor-"));
    writeFileSync(join(dir, "acme.json"), JSON.stringify(bundle()));
    writeFileSync(join(dir, "broken.json"), "{");
    expect(vendorArtDir({ PLOT_VENDOR_ART: dir })).toBe(dir);
    expect(vendorArtDir({})).toBeNull();
    expect(vendorArtDir({ PLOT_VENDOR_ART: join(dir, "missing") })).toBeNull();
    const { bundles, errors } = readVendorArt(dir);
    expect(bundles.map((x) => x.maker)).toEqual(["acme"]);
    expect(errors).toHaveLength(1);
    expect(readVendorArt(null)).toEqual({ bundles: [], errors: [] });
  });

  it("keeps the makers' art out of the repo: source lists hold names and sizes, never line work", () => {
    const dir = join(ROOT, "scripts/typical-gen/vendor-sources");
    for (const f of readdirSync(dir)) {
      const text = readFileSync(join(dir, f), "utf8");
      expect(text, f).not.toMatch(/"prims"|"segs"|data:image|base64/);
      const cfg = JSON.parse(text) as { maker: string; license: string; looks: { models: { model: string }[] }[] };
      expect(cfg.license.length, f).toBeGreaterThan(10);
      for (const l of cfg.looks) for (const m of l.models) expect(m.model, f).not.toContain("/");
    }
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      if (n === "node_modules" || n.startsWith(".")) return [];
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
    for (const p of [...walk(join(ROOT, "src")), ...walk(join(ROOT, "scripts")), ...walk(join(ROOT, "docs"))]) {
      if (p.endsWith(".json")) expect(readFileSync(p, "utf8").includes(VENDOR_ART_FORMAT), p).toBe(false);
    }
  });

  it("every bundle in PLOT_VENDOR_ART (when set) parses, with line work inside each view", () => {
    const { bundles, errors } = readVendorArt(vendorArtDir());
    expect(errors).toEqual([]);
    for (const b of bundles) {
      const ids = new Set<string>();
      for (const s of b.stencils) {
        for (const m of s.models) {
          const key = `${b.maker}/${m.model}`;
          expect(ids.has(key), key).toBe(false);
          ids.add(key);
        }
        for (const [name, v] of Object.entries(s.views)) {
          const tol = 0.05 * Math.max(...v.size) + 0.02;
          for (const p of v.prims) for (const sg of p.segs) for (let i = 1; i + 1 < sg.length; i += 2) {
            expect(sg[i] as number, `${s.id} ${name}`).toBeGreaterThanOrEqual(-tol);
            expect(sg[i] as number, `${s.id} ${name}`).toBeLessThanOrEqual(v.size[0] + tol);
            expect(sg[i + 1] as number, `${s.id} ${name}`).toBeLessThanOrEqual(v.size[1] + tol);
          }
        }
      }
    }
  }, 120_000);
});
