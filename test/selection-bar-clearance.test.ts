import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLOATING_CHROME, unobstructedBarSpot } from "../src/sheet/selection-bar-pick.ts";

describe("selection bar clearance", () => {
  const view = { left: 0, top: 0, right: 600, bottom: 400 };
  const mark = { left: 220, top: -30, right: 380, bottom: 440 };
  const preferred = { left: 240, top: 345 };

  it("keeps the entire selected mark and the handles on either side available", () => {
    const handle = { left: 380, top: 315, right: 426, bottom: 382 };
    const spot = unobstructedBarSpot(preferred, view, [mark, handle], 120, 36, 8);
    expect(spot).toBeTruthy();
    for (const r of [mark, handle]) {
      expect(spot!.left + 120 <= r.left - 8 || spot!.left >= r.right + 8
        || spot!.top + 36 <= r.top - 8 || spot!.top >= r.bottom + 8).toBe(true);
    }
  });
  it("hides when there is no room on any side", () => {
    expect(unobstructedBarSpot(preferred, view, [view], 120, 36, 8)).toBeNull();
  });
  it("keeps off the Viewport strip, whose Done it used to cover, and the left panel, which floats over a narrow desk (KAL-972)", () => {
    expect(FLOATING_CHROME.split(", ")).toEqual(["[data-sheet-tab-rail]", ".mode-strip", "[data-dock]", "[data-opacity-pill]", "[data-left-panel-host]"]);
    expect(readFileSync(new URL("../src/sheet/selection-bar.ts", import.meta.url), "utf8")).toContain("querySelectorAll(FLOATING_CHROME)");
  });

  it("sets the Opacity pill under the page tabs, not on their last ones (KAL-972)", () => {
    const css = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");
    expect(css("../src/styles/draw.css").match(/\n\.opacity-pill \{[^}]*}/)?.[0]).toContain("top: calc(var(--sp-2) + 30px + var(--sp-15));");
    expect(css("../src/styles/edit-mode.css")).toContain(".region-canvas-top:has(.mode-strip) :is(.toast-stack, .opacity-pill)");
  });

  it("sets the chip of hidden things above the dock, not over its first tools (KAL-972)", () => {
    const css = readFileSync(new URL("../src/styles/draw.css", import.meta.url), "utf8");
    expect(css.match(/\n\.object-iso-chip \{[^}]*}/)?.[0]).toContain("bottom: calc(var(--dock-gap) + var(--h-dock) + var(--sp-2));");
  });
});
