import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXPAND_FLOWS, EXPAND_MIN_SCALE, expandScale } from "../src/sheet/title-block-expand-motion.ts";

/**
 * UI audit 21, Isaiah on Title block Expand: "Why is this so long? Can't you
 * just get it to fit within the left and right rails?" The copy fits across
 * the canvas with no sideways scroll: one strip when that reads, else two
 * rows of the same cells, else one box under the next. The browser half is
 * scripts/audit-ui-21-expand-fit.mjs and test/title-block-expand-walk.test.ts.
 */

const src = (file: string): string => readFileSync(path.join(import.meta.dirname, "..", file), "utf8");

describe("the expanded title block fits between the rails", () => {
  it("never scrolls sideways inside its card", () => {
    const css = src("src/styles/title-block-expand.css");
    expect(css).toMatch(/\.tb-expand-card \{[^}]*overflow: hidden auto;/);
  });

  it("tries one strip, then two rows, then a stack, keeping fields at 12 px or more", () => {
    expect(EXPAND_FLOWS).toEqual(["row", "two", "stack"]);
    // 12.9 pt is 17.2 px at full size; the smallest scale keeps it at 12 px or more.
    expect(17.2 * EXPAND_MIN_SCALE).toBeGreaterThanOrEqual(12);
    // The 22.9 in strip (2198 px) reads in one row only on a canvas about 1580 px wide.
    expect(expandScale(1000, 2198, 0, 1)).toBeLessThan(EXPAND_MIN_SCALE);
    expect(expandScale(1600, 2198, 0, 1)).toBeGreaterThanOrEqual(EXPAND_MIN_SCALE);
  });

  it("sets the two-row and stacked copies from the same cells, the company's words at the fields' size", () => {
    const css = src("src/styles/title-block-expand.css");
    expect(css).toContain('grid-template-areas: "meta project" "rev brand";');
    expect(css).toContain('grid-template-areas: "meta" "project" "rev" "brand";');
    expect(css).toMatch(/\.tb-brand \.legal \{\s*width: auto;\s*font-size: 12\.9pt;/);
    const view = src("src/sheet/title-block-expand-view.ts");
    expect(view).toContain("export function fitFlow");
  });

  it("lands the flight on the card's layout", () => {
    const expand = src("src/sheet/title-block-expand.ts");
    expect(expand.match(/matchFlow\(flyer, mine\)/g)).toHaveLength(2);
  });
});
