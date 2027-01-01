/**
 * KAL-925: Plot's icon sizes match Survey, the suite's UI standard.
 *
 * - A small icon button (a row's eye, a ×, a caret) is Survey's 24px square
 *   (hub.css .hub-icon-btn; viewerShared.js RAIL_CONTROL = 24). It was 20px.
 * - A close × takes a 44px invisible pad on a finger, as Survey pads a
 *   dialog's Close; the pad never changes the button's own box.
 * - The left rail's glyph stays 18px: Survey keeps its rail tier at 18
 *   (viewerShared.js RAIL_GLYPH = 18) and only the tool bars draw 16.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = (file: string): string => readFileSync(`src/styles/${file}`, "utf8");

/** The body of the first rule whose whole selector, alone on its line after a blank line, is `selector`. */
function rule(text: string, selector: string): string {
  const at = text.indexOf(`\n\n${selector} {\n`);
  expect(at, `${selector} is missing`).toBeGreaterThanOrEqual(0);
  return text.slice(at, text.indexOf("}", at));
}

describe("icon sizes match Survey (KAL-925)", () => {
  it("draws a small icon button at Survey's 24px", () => {
    expect(css("tokens.css")).toMatch(/--h-icon-button: 24px;/);
    expect(css("tokens.css")).not.toMatch(/--h-icon-button: 20px;/);
  });

  it("sizes the small icon buttons by the one token, so none is left at 20px", () => {
    const chrome = css("chrome.css");
    for (const selector of ["#app .icon-btn.is-small", "#app .strip-caret", "#app .cl-clear", "#app .toast-close"]) {
      const body = rule(chrome, selector);
      expect(body).toContain("width: var(--h-icon-button)");
      expect(body).toContain("height: var(--h-icon-button)");
    }
    // The Sheet row's More: the size the Section heading's + keeps room for.
    const more = rule(css("sheets-history.css"), ".sl-more");
    expect(more).toContain("width: var(--h-icon-button)");
    expect(more).toContain("height: var(--h-icon-button)");
  });

  it("gives a close × a 44px pad on a finger without growing its box", () => {
    const chrome = css("chrome.css");
    for (const close of ["toast-close", "cl-clear"]) {
      expect(chrome).toMatch(new RegExp(`@media \\(pointer: coarse\\) \\{[\\s\\S]*?#app \\.${close}::after \\{[^}]*position: absolute;[^}]*width: max\\(100%, 44px\\);[^}]*height: max\\(100%, 44px\\);[^}]*transform: translate\\(-50%, -50%\\);`));
    }
  });

  it("keeps the left rail's glyph at 18px, Survey's rail tier", () => {
    const glyph = rule(css("chrome.css"), ".rail-btn .ic");
    expect(glyph).toContain("width: var(--kv-size-rail-icon)");
    expect(glyph).toContain("height: var(--kv-size-rail-icon)");
  });
});
