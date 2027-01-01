import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(__dirname, "..", file), "utf8");

/**
 * PR 868: the command bar's width follows the room (issue 859), so centred in the room while the left
 * panel slid, its right end and Done drifted 26px out and back at 1280. It stands by its right end
 * for the slide now, and rides from where that end stood on screen. The dock that changes rows at 1280
 * swung the same way (54px in, then back), so it is held by its right end too and fades in place.
 */
describe("the command bar's right end holds still while the left panel slides", () => {
  const chrome = read("src/shell/bind-chrome.ts");

  it("reads the bar on screen before the panel's state changes", () => {
    expect(chrome).toContain("barShown = bar.getBoundingClientRect();");
    expect(chrome).toContain("const barWas = barShown;");
  });

  it("pins the bar by its right end, and rides from its old right end", () => {
    expect(chrome).toContain("const pinned = Boolean(bar && endBox && endBox.width > 0);");
    expect(chrome).toContain('Object.assign(bar.style, { justifySelf: "end", left: "0px", marginRight: "0px" });');
    expect(chrome).toContain("if (barWas && barWas.width > 0) by = barWas.right - endBox.right;");
  });

  it("lets go of the pin when the slide ends", () => {
    expect(chrome).toContain('if (pinned) for (const name of ["justify-self", "left", "margin-right", "width", "min-width", "max-width"]) bar?.style.removeProperty(name);');
  });
});
