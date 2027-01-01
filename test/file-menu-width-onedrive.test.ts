import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(__dirname, "..", "src/styles/chrome.css"), "utf8");

/** Tester note on issue 756: "Import from OneDrive / SharePoint" wrapped onto two lines in a 232 px File menu. */
describe("the File menu's width", () => {
  it("leaves room for its longest row on one line", () => {
    expect(css).toMatch(/\.rail-menu \.file-popover \{\s*top: 2px;\s*left: var\(--sp-1\);\s*width: 264px;/);
  });
});
