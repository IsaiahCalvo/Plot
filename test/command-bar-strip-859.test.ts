import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * #859: with the Blocks panel open at 1280, the canvas is 664 wide. The command bar kept its 578 (its
 * min-width beat the tool bar's max-width), so it couldn't slide clear of the strip, and the strip's
 * scale button sat over Done: a click on Done opened the scale menu. The bar now gives way to the strip
 * as the dock does, so its words end in "…" and Done shows.
 */
describe("#859: the command bar never runs under the strip", () => {
  const css = readFileSync("src/styles/chrome.css", "utf8");

  it("caps the command bar's least width at the room left of the strip, on the desk", () => {
    expect(css).toContain(
      '#app .desk-stack:not(.is-phone) .region-tool-bar {\n  min-width: min(578px, calc(100% - var(--strip-w, 0px) - 3 * var(--sp-2)));\n}',
    );
  });

  it("keeps the same room the dock gets, so the slide clears the strip", () => {
    expect(css).toContain("max-width: calc(100% - var(--strip-w, 0px) - 3 * var(--sp-2));");
  });

  it("lets the words, not Done, give way", () => {
    const prompt = css.slice(css.indexOf(".command-prompt {"));
    const rule = prompt.slice(0, prompt.indexOf("}"));
    expect(rule).toContain("min-width: 0;");
    // Two lines, then "…" (KAL-1016: one line cut the prompt off).
    expect(rule).toContain("-webkit-line-clamp: 2;");
    expect(rule).toContain("overflow: hidden;");
  });
});
