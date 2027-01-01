import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearPortaledPopovers } from "../src/sheet/chrome-ui.ts";

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");

afterEach(() => vi.unstubAllGlobals());

/** KAL-972: dragging a Layer's Opacity stopped after one step, and each step was its own Undo. */
describe("the Opacity slider in a Layer's menu", () => {
  it("stays under the pointer through the repaints it makes", () => {
    let asked = "";
    vi.stubGlobal("document", { querySelectorAll: (selector: string) => { asked = selector; return []; } });
    clearPortaledPopovers();
    expect(asked).toBe("body > .popover:not([data-layer-menu])");
    expect(read("../src/sheet/layers-menu.ts")).toContain("menu.dataset.layerMenu");
  });

  it("is one Undo step a drag, a rest on the way included", () => {
    const main = read("../src/main.ts");
    expect(main.match(/function closesOnPause[\s\S]*?\n}/)?.[0]).toContain('key.startsWith("layer-opacity:")');
    expect(main.match(/function dragWrite[\s\S]*?\n}/)?.[0]).toContain("input[type='range']:active");
  });
});
