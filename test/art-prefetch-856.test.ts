import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * PR 856: the hosted site asks for the drawing art as the page opens, at the lowest priority, instead of
 * after the app's scripts run. artAfterFirstScreen() brings prefetchArt() with it, so the site's plugin
 * list is unchanged.
 */
describe("the site prefetches the drawing art", () => {
  const config = readFileSync("vite.site.config.ts", "utf8");

  it("brings prefetchArt() in with artAfterFirstScreen()", () => {
    expect(config).toContain("function artAfterFirstScreen(): Plugin[] {");
    expect(config).toContain("}, prefetchArt()];");
    expect(config).toContain("plugins: [artAfterFirstScreen(), browserActionCatalog()]");
  });

  it("adds one prefetch link for the art file to the page's head, in the build only", () => {
    expect(config).toContain('name: "plot-prefetch-art",');
    expect(config).toContain('apply: "build",');
    expect(config).toContain('const link = `<link rel="prefetch" as="script" crossorigin href="./${art.fileName}">`;');
    expect(config).toContain('page.source = page.source.replace("</head>", `  ${link}\\n</head>`);');
  });
});
