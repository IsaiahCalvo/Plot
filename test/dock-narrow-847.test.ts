import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Issue 847: in a window narrower than about 1100 px the folded dock wraps (dock-fit.ts adds is-wrap).
 * The desk's one-row height held it, so the extra rows hung off the bottom of the window.
 * Checked at 1024 and 768 wide: every tool on screen, the rows stacked upward from the dock's foot.
 */
describe("A wrapped dock in a narrow window", () => {
  const chrome = readFileSync("src/styles/chrome.css", "utf8");
  const split = readFileSync("src/styles/split-view.css", "utf8");

  it("grows as tall as its rows, over the desk's one-row height", () => {
    // The one-row height it must beat.
    expect(chrome).toMatch(/#app \.desk-stack:not\(\.is-phone\) \.dock\.is-fold \{\s*height: var\(--bars-h\);/);
    // The same weight plus is-wrap, set to auto.
    expect(split).toMatch(/#app \.desk-stack:not\(\.is-phone\) \.dock\.is-fold\.is-wrap \{\s*flex-wrap: wrap;[^}]*height: auto;/);
  });

  it("wraps only after folding, when the folded dock is still too wide", () => {
    const fit = readFileSync("src/shell/dock-fit.ts", "utf8");
    expect(fit).toMatch(/dock\.classList\.add\("is-fold"\);\s*\/\/[^\n]*\n\s*if \(dock\.scrollWidth > dock\.clientWidth \+ 1\) dock\.classList\.add\("is-wrap"\);/);
  });

  it("lets its gaps give before it wraps, so a longer scale in the strip doesn't flip it to two rows (KAL-972)", () => {
    const chrome = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
    expect(chrome).toMatch(/\.dock\.is-fold \.dock-sep \{\s*flex: 0 1 8px;\s*min-width: 4px;/);
  });
});
