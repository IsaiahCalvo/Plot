import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// On a window under 1280 px the tool bar stands over the drawer. The account menu, the save details and
// the Toolbars card open from the rail's foot, and the bar covered them.
const css = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");

const layerOver = (selector: string): number => {
  const rule = css.split("}").find((part) => part.includes(selector) && part.includes("z-index: calc(var(--z-drawer)"));
  return Number(/var\(--z-drawer\) \+ (\d+)/.exec(rule ?? "")?.[1]);
};

describe("the menus of the rail's foot on a narrow window (KAL-1076)", () => {
  it.each(["is-medium", "is-narrow"])("%s: the rail stands over the tool bar", (size) => {
    expect(layerOver(`.${size} .icon-rail`)).toBeGreaterThan(layerOver(`.${size} .region-tool-bar`));
  });
});
