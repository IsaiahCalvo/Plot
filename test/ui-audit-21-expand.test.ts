import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { expandScale } from "../src/sheet/title-block-expand-motion.ts";

/**
 * UI audit 21, Isaiah on Title block Expand: "Why is this so long? Can't you
 * just get it to fit within the left and right rails?", then "I didn't ask for
 * it to be in two rows. I just said have it fit between the rails." The copy is
 * one strip, the Sheet's shape, scaled to fit across the canvas, with no
 * sideways scroll. The browser half is scripts/audit-ui-21-expand-fit.mjs and
 * test/title-block-expand-walk.test.ts.
 */

const src = (file: string): string => readFileSync(path.join(import.meta.dirname, "..", file), "utf8");

describe("the expanded title block fits between the rails", () => {
  it("scales the whole strip to the canvas's width, with no smallest size", () => {
    const strip = 22.9 * 96;
    expect(expandScale(1000, strip) * strip).toBeCloseTo(1000, 6);
    expect(expandScale(300, strip) * strip).toBeCloseTo(300, 6);
    expect(expandScale(5000, strip)).toBe(1);
  });

  it("never scrolls sideways inside its card, and stays one strip", () => {
    const css = src("src/styles/title-block-expand.css");
    // Clip, not hidden: nothing in the card scrolls. Zoomed in, its camera pans it (title-block-expand-gestures.ts).
    expect(css).toMatch(/\.tb-expand-card \{[^}]*overflow: clip;/);
    expect(css).not.toContain("data-flow");
    expect(src("src/sheet/title-block-expand.ts")).not.toContain("scrollLeft");
  });
});
