import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as tags from "../src/sheet/device-tags.ts";
import { paintedDeviceBox } from "../src/sheet/select-ui.ts";

// Isaiah, 2026-10-02: "When I zoom in and out, the devices on the page shrink
// and grow weird compared to how the page zooms." and "The tags don't show all
// the time." A symbol and its tag are paper-sized, like a printed drawing.

describe("Device symbols and tags zoom with the paper", () => {
  it("a tag's size is its printed size in layout px, whatever the zoom", () => {
    // 9 pt = 1/8 in = 12 layout px at 96 px per inch.
    expect(tags.paperTagPx(9)).toBe(12);
    expect(tags.paperTagPx(6.75)).toBe(9);
  });

  it("a picked frame hugs the symbol's true size at every zoom", () => {
    const placement = { xIn: 2, yIn: 3, widthIn: 0.25, heightIn: 0.25 };
    const far = paintedDeviceBox(placement, 0.1);
    const near = paintedDeviceBox(placement, 4);
    expect(far).toEqual(near);
    expect(far.widthIn).toBeCloseTo(0.25);
  });

  it("no tag is hidden for room, and the screen floors are gone", () => {
    expect("hideCrowdedTags" in tags).toBe(false);
    expect("shownTagPx" in tags).toBe(false);
    const css = readFileSync(new URL("../src/styles/draw.css", import.meta.url), "utf8");
    expect(css).not.toContain("data-tag-hidden");
    const mark = css.slice(css.indexOf(".device-mark {"), css.indexOf("}", css.indexOf(".device-mark {")));
    expect(mark).not.toContain("--floor");
    const label = css.slice(css.indexOf(".device-label {"), css.indexOf("}", css.indexOf(".device-label {")));
    expect(label).not.toContain("--desk-zoom");
  });
});
