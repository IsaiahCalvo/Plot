import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import siteConfig from "../vite.site.config.ts";

/** #775: the spreadsheet engine (475 KB) came down with the desk on every visit. */

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
  .map((entry) => path.join(entry.parentPath, entry.name));

describe("the spreadsheet engine waits for a schedule", () => {
  it("is asked for by one file, and that file only by a late import", () => {
    const engine: string[] = [];
    const early: string[] = [];
    for (const file of files("src")) {
      const words = readFileSync(file, "utf8");
      if (/^import (?!type )[^;]*from "(jspreadsheet-ce|jsuites)"/m.test(words)) engine.push(path.basename(file));
      if (/^(import|export) [^;]*from "[^"]*grid-engine-load\.ts"/m.test(words)) early.push(path.basename(file));
    }
    expect(engine).toEqual(["grid-engine-load.ts"]);
    expect(early).toEqual([]);
  });

  it("keeps the grid's styles out of the engine's chunk, which they would bring along", () => {
    const output = (siteConfig as { build: { rollupOptions: { output: { manualChunks: (id: string) => string | undefined } } } }).build.rollupOptions.output;
    expect(output.manualChunks("/x/node_modules/jspreadsheet-ce/dist/index.js")).toBe("vendor-grid");
    expect(output.manualChunks("/x/node_modules/jspreadsheet-ce/dist/jspreadsheet.css")).toBeUndefined();
    expect(output.manualChunks("/x/node_modules/jsuites/dist/jsuites.css")).toBeUndefined();
  });
});
