import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const stencil = readFileSync(path.join(__dirname, "..", "src/sheet/stencil.ts"), "utf8");

/** Issue 750: the Template pane's import row said Stencil, a word the rest of the app does not use. */
describe("the Template pane's import row", () => {
  it("says it brings in Blocks, from Visio or CAD", () => {
    expect(stencil).toContain(">Import Blocks from Visio or CAD<input");
    expect(stencil).toContain('aria-label="Import Blocks from Visio or CAD"');
    expect(stencil).not.toContain("Import Stencil");
  });
});
