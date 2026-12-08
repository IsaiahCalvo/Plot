import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(__dirname, "..", "src/styles/chrome.css"), "utf8");

/** Issue 756: the File menu's Nightly sentence wrapped onto three short lines between the badge and Turn off. */
describe("the File menu's Nightly row", () => {
  it("puts Nightly and Turn off on one line, with what it is underneath", () => {
    expect(css).toMatch(/\.menu-nightly \{\s*display: grid;\s*grid-template-columns: auto 1fr auto;/);
    expect(css).toMatch(/\.menu-nightly > \.nightly-tag \{\s*grid-area: 1 \/ 1;/);
    expect(css).toMatch(/\.menu-nightly > \[data-nightly-off\] \{\s*grid-area: 1 \/ 3;/);
    expect(css).toMatch(/\.menu-nightly > span:nth-child\(2\) \{\s*grid-area: 2 \/ 1 \/ 3 \/ 4;/);
  });
});
