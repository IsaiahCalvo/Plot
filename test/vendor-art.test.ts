import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  markPrints,
  PRODUCT_MODELS,
  PRODUCT_STENCILS,
  parseVendorArt,
  productModel,
  productStencil,
  registerVendorArt,
  unregisterVendorArt,
  vendorBundles,
  VENDOR_ART_FORMAT,
} from "../src/document/typical-gen/symbols/products/index.ts";
import type { ProductStencil } from "../src/document/typical-gen/symbols/products/index.ts";
import { readVendorArt, REPO_VENDOR_ART, vendorArtDir } from "../src/node/vendor-art.ts";

/** Vendor stencil art (scripts/typical-gen/extract-vendor.py, docs/ui/build-v3/stencils/vendor-import.md). */

const ROOT = join(import.meta.dirname, "..");
/** Prints (markPrints) of logo marks the first vendor build let through: hashes, never the art. */
const KNOWN_MARKS = JSON.parse(readFileSync(join(import.meta.dirname, "vendor-logo-marks.json"), "utf8")) as { marks: Record<string, string> };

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

  it("reads bundles from the PLOT_VENDOR_ART folder (the repo's vendor-art/ when unset) and reports broken files", () => {
    const dir = mkdtempSync(join(tmpdir(), "plot-vendor-"));
    writeFileSync(join(dir, "acme.json"), JSON.stringify(bundle()));
    writeFileSync(join(dir, "broken.json"), "{");
    expect(vendorArtDir({ PLOT_VENDOR_ART: dir })).toBe(dir);
    expect(vendorArtDir({})).toBe(REPO_VENDOR_ART);
    expect(vendorArtDir({ PLOT_VENDOR_ART: "  " })).toBe(REPO_VENDOR_ART);
    expect(vendorArtDir({ PLOT_VENDOR_ART: join(dir, "missing") })).toBeNull();
    const { bundles, errors } = readVendorArt(dir);
    expect(bundles.map((x) => x.maker)).toEqual(["acme"]);
    expect(errors).toHaveLength(1);
    expect(readVendorArt(null)).toEqual({ bundles: [], errors: [] });
  });

  it("keeps the makers' art in vendor-art/ only: source lists hold names and sizes, never line work", () => {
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
    // One bundle per source list, each well under GitHub's 50 MB warning (100 MB hard limit, no LFS here).
    const makers = readdirSync(dir).map((f) => f.replace(/\.json$/, "")).sort();
    expect(readdirSync(REPO_VENDOR_ART).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort()).toEqual(makers);
    for (const m of makers) expect(statSync(join(REPO_VENDOR_ART, `${m}.json`)).size, m).toBeLessThan(40 * 1024 * 1024);
  });

  it("every bundle in the art folder parses, with line work inside each view", () => {
    const { bundles, errors } = readVendorArt(vendorArtDir());
    expect(errors).toEqual([]);
    if (!process.env.PLOT_VENDOR_ART?.trim()) expect(bundles.length).toBeGreaterThanOrEqual(6);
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

  it("finds a known logo mark or a wordmark text in a look", () => {
    const looks = bundle().stencils as unknown as ProductStencil[];
    const mark = markPrints(looks[0]!.views.front!)[0]!;
    expect(mark).toMatch(/^1900x175\/4\/[0-9a-f]+$/);
    expect(logoFindings(looks, new Map())).toEqual([]);
    expect(logoFindings(looks, new Map([[mark, "test mark"]]))).toHaveLength(2); // front and rear
    const text = bundle();
    (text.stencils[0]!.views.rear as { prims: unknown[] }).prims.push({ t: "text", text: "PANDUIT", w: 0, segs: [] });
    expect(logoFindings(text.stencils as unknown as ProductStencil[], new Map()).join()).toMatch(/PANDUIT/);
  });

  it("no maker logo or wordmark in any look: built-in, and every bundle in the art folder", () => {
    const known = new Map(Object.entries(KNOWN_MARKS.marks));
    expect(known.size).toBeGreaterThan(10);
    const { bundles } = readVendorArt(vendorArtDir());
    const looks = [...PRODUCT_STENCILS, ...bundles.flatMap((b) => b.stencils)];
    expect(logoFindings(looks, known)).toEqual([]);
  }, 120_000);
});

/** Wordmarks of the makers whose art Plot draws. A prim carrying one of these as text is a logo. */
const WORDMARK = /\b(aruba|hpe|hewlett|fortinet|forti\w+|leviton|panduit|apc|schneider|instant\s*on|cisco|meraki|verkada|axis|schlage|allegion|bogen|algo)\b/i;

/** Every logo mark or wordmark text in these looks, as "<look> <view>: what". */
function logoFindings(looks: ProductStencil[], known: Map<string, string>): string[] {
  const out: string[] = [];
  for (const s of looks) {
    for (const [name, v] of Object.entries(s.views)) {
      for (const p of v.prims as unknown as Record<string, unknown>[]) {
        if (p.t !== "path") out.push(`${s.id} ${name}: a ${String(p.t)} prim`);
        for (const [k, val] of Object.entries(p)) {
          if (k !== "t" && typeof val === "string" && WORDMARK.test(val)) out.push(`${s.id} ${name}: text "${val}"`);
        }
      }
      for (const m of markPrints(v)) if (known.has(m)) out.push(`${s.id} ${name}: ${known.get(m)} (${m})`);
    }
  }
  return out;
}
