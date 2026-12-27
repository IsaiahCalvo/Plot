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
    // In order: fold, close the gaps, take the strip's words (KAL-1021), and only then a second row.
    expect(fit).toMatch(/dock\.classList\.add\("is-fold"\);[\s\S]*if \(dock\.scrollWidth > dock\.clientWidth \+ 1\) dock\.classList\.add\("is-snug"\);\s*\/\/[^\n]*\n\s*if \(dock\.scrollWidth > dock\.clientWidth \+ 1\) tightenStrip\(dock\);\s*\/\/[^\n]*\n\s*if \(dock\.scrollWidth > dock\.clientWidth \+ 1\) \{\s*dock\.classList\.add\("is-wrap"\);/);
  });

  it("closes the gaps between its groups before one button takes a second row (KAL-972)", () => {
    expect(chrome).toMatch(/\.dock\.is-fold\.is-snug:not\(\.is-wrap\) \.dock-sep \{\s*flex-basis: 2px;\s*min-width: 2px;/);
  });

  it("lets its gaps give before it wraps, so a longer scale in the strip doesn't flip it to two rows (KAL-972)", () => {
    const chrome = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
    expect(chrome).toMatch(/\.dock\.is-fold \.dock-sep \{\s*flex: 0 1 8px;\s*min-width: 4px;/);
  });

  it("goes with a split's active pane, and stands above the strip where the two don't fit side by side (KAL-972)", () => {
    const bars = readFileSync("src/shell/bind-chrome.ts", "utf8");
    expect(bars).toMatch(/const under = stripBox\.left < roomBox\.right && stripBox\.top < roomBox\.bottom;/);
    expect(bars).toContain('frame.style.setProperty("--dock-lift", `${lift}px`)');
    expect(split.match(/margin-bottom: calc\([^;]*var\(--dock-lift, 0px\)/g)?.length).toBe(2);
    // Two panes of one size: nothing the desk's observer watches changes, so the split asks for it.
    const panes = readFileSync("src/shell/split-view.ts", "utf8");
    expect(panes).toMatch(/--split-l", `\$\{next\.left\}px`\);[^}]*placeBars\.peek\(\)\?\.\(\);/);
  });

  it("fits the paper again when a split changes only one edge of the pane, which is not a docked table (KAL-972)", () => {
    const desk = readFileSync("src/sheet/desk.ts", "utf8");
    expect(desk.match(/return was\.split === now\.split && /g)?.length).toBe(2);
    expect(desk).toMatch(/windowHeight: window\.innerHeight, split \};/);
  });
});
