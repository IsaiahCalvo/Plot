import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// On a narrow canvas the search box's host had no limit of its own, so the tools in it opened out to one long
// row: under the left panel at 1280 wide, and off the window's left edge at 960 (KAL-1016).
describe("the search box on a narrow canvas", () => {
  it("is held to the dock's room", () => {
    const css = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
    const rule = /\n\.dock-search-host \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/max-width:\s*100%/);
  });
});
