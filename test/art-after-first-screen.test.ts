// Bughunt 11, left item 4: the test site loads the drawing art after its first screen.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artGeneration, artReady, loadArt } from "../src/document/typical-gen/art.ts";
import { ART } from "../src/document/typical-gen/art-bundle.ts";
import { BUNDLED_ART } from "../src/document/typical-gen/art-now-site.ts";
import { SCENES } from "../src/document/typical-gen/scenes/index.ts";
import { PRODUCT_MODELS, PRODUCT_STENCILS, productStencil } from "../src/document/typical-gen/symbols/products/index.ts";
import { symbolAsset } from "../src/document/typical-gen/symbols/index.ts";

describe("the drawing art", () => {
  it("is here at once in the desk, plot and the tests, and every registry holds it", async () => {
    expect(artReady()).toBe(true);
    expect(artGeneration()).toBe(1);
    await loadArt();
    expect(artGeneration()).toBe(1);
    expect(Object.keys(SCENES)).toHaveLength(new Set(ART.scenes.map((scene) => scene.id)).size);
    expect(PRODUCT_STENCILS).toEqual(ART.stencils);
    expect(PRODUCT_MODELS.size).toBeGreaterThan(PRODUCT_STENCILS.length / 2);
    expect(productStencil(ART.stencils[0]!.id)).toBe(ART.stencils[0]);
    for (const id of Object.keys(ART.symbols).slice(0, 20)) expect(symbolAsset(id)).toBe(ART.symbols[id]);
  });

  it("is left out of the test site's first scripts and fetched after", () => {
    expect(BUNDLED_ART).toBeNull();
    const config = readFileSync("vite.site.config.ts", "utf8");
    // #698 added browserActionCatalog() after them (#843).
    expect(config).toContain("plugins: [artAfterFirstScreen(), prefetchArt(), browserActionCatalog()]");
    expect(config).toContain("art-now-site.ts");
    const entry = readFileSync("src/demo/site-entry.ts", "utf8");
    expect(entry.indexOf("loadArt()")).toBeGreaterThan(entry.indexOf('await import("../main.ts")'));
    expect(entry).toContain("noteUntilArt(art)");
    // The Issue waits for the art, so a PDF never prints without it.
    expect(readFileSync("src/main.ts", "utf8")).toContain("await Promise.all([vendorArtReady(), loadArt()]);");
  });

  it("says the drawings are loading, without holding clicks or keys", async () => {
    const gate = readFileSync("src/demo/art-gate.ts", "utf8");
    expect(gate).toContain('"Loading the drawings…"');
    expect(gate).toContain("pointer-events: none");
    expect(gate).not.toContain("addEventListener");
    expect(readFileSync("src/sheet/detail-sheet-view.ts", "utf8")).toContain("Loading the drawings…");
    expect(readFileSync("site.html", "utf8")).toContain("The first visit downloads about 5 MB");
  });
});
