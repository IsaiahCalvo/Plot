import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { expandScale, flightFrames, flightTransform, poseOfBox, turnOf } from "../src/sheet/title-block-expand-motion.ts";
import { isTitleBlockExpanded, titleBlockExpandToolHtml, titleBlockLine } from "../src/sheet/title-block-expand.ts";
import { editBarHtml } from "../src/sheet/edit-mode.ts";
import { titleBlockLinesSvg } from "../src/sheet/title-block-lines.ts";

/**
 * Title block mode, reworked from Isaiah's comment (2026-10-07): the title
 * block's own edge turns blue instead of a box standing off it, and Expand
 * lifts a big, level copy to type in. The browser half is
 * test/title-block-expand-walk.test.ts and scripts/title-block-expand-look.mjs.
 */

const src = (file: string): string => readFileSync(path.join(import.meta.dirname, "..", file), "utf8");

describe("the blue edge is the title block's own border", () => {
  it("no longer paints a separate box round the strip", () => {
    expect(src("src/sheet/desk.ts")).not.toContain("titleBlockDimHtml");
    expect(src("src/sheet/edit-mode.ts")).not.toContain("tb-dim");
    expect(src("src/styles/edit-mode.css")).not.toContain(".tb-dim");
  });

  it("marks the two printed rings so the mode can turn them blue", () => {
    const rings = titleBlockLinesSvg().match(/<rect class="tb-ring"/g) ?? [];
    expect(rings).toHaveLength(2);
  });

  it("turns the rings and a band inside each box's edge blue in the mode only", () => {
    const css = src("src/styles/title-block-expand.css");
    expect(css).toMatch(/\.title-strip\.is-editing \.tb-ring,[^{]*\{\s*stroke: var\(--accent\);/);
    expect(css).toContain("--tb-edge: max(1px, round(down, calc(2px / var(--desk-zoom, 1)), 1px));");
    expect(css).toMatch(/outline: var\(--tb-edge\) solid var\(--accent\);\s*outline-offset: calc\(-1 \* var\(--tb-edge\)\);/);
  });

  it("keeps the PDF's lines out of it", () => {
    expect(src("src/document/print-title-block.ts")).not.toContain("tb-ring");
  });

  it("uses tokens, never raw colors", () => {
    const css = src("src/styles/title-block-expand.css").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});

describe("Expand on the Title block strip", () => {
  it("sits before Done, with a Lucide icon and its word", () => {
    const strip = editBarHtml("titleBlock");
    expect(strip).toContain("data-tb-expand");
    expect(strip.indexOf("data-tb-expand")).toBeLessThan(strip.indexOf("data-edit-done"));
    expect(strip).toContain('href="#ic-expand"');
    expect(strip).toContain("<span>Expand</span>");
  });

  it("is only on the Title block strip", () => {
    expect(editBarHtml("viewport")).not.toContain("data-tb-expand");
    expect(editBarHtml("sheet")).toBe("");
  });

  it("starts put away, with the mode's own line", () => {
    expect(isTitleBlockExpanded()).toBe(false);
    expect(titleBlockExpandToolHtml()).toContain('aria-pressed="false"');
    expect(titleBlockLine()).toBe("Type in the title block. Done goes back to the Page.");
  });

  it("hooks the copy's sync to every paint", () => {
    expect(src("src/shell/bind-chrome.ts")).toContain("syncTitleBlockExpand();");
  });
});

describe("the flight's geometry", () => {
  it("reads the strip's quarter turn from its computed transform", () => {
    expect(turnOf("none")).toBe(0);
    expect(turnOf("matrix(6.12323e-17, -1, 1, 6.12323e-17, -100, 50)")).toBe(-90);
    expect(turnOf("matrix(1, 0, 0, 1, 0, 0)")).toBe(0);
  });

  it("takes a turned strip's size from its height and a level one's from its width", () => {
    const origin = { left: 10, top: 20 };
    const turned = poseOfBox({ left: 110, top: 20, width: 20, height: 200 }, -90, 400, origin);
    expect(turned).toEqual({ cx: 110, cy: 100, rot: -90, scale: 0.5 });
    const level = poseOfBox({ left: 10, top: 20, width: 200, height: 20 }, 0, 400, origin);
    expect(level.scale).toBe(0.5);
    expect(level.rot).toBe(0);
  });

  const sheet = { cx: 950, cy: 400, rot: -90, scale: 0.3 };
  const card = { cx: 500, cy: 420, rot: 0, scale: 0.4 };

  it("starts on the Sheet's strip and ends in the card's own place", () => {
    expect(flightTransform(sheet, card, 0)).toBe("translate(450px, -20px) rotate(-90deg) scale(0.75)");
    expect(flightTransform(sheet, card, 1)).toBe("translate(0px, 0px) rotate(0deg) scale(1)");
  });

  it("writes every step as the same list, so the browser blends each part", () => {
    const shape = (t: string): string => t.replace(/-?[\d.]+/g, "n");
    expect(new Set(flightFrames(sheet, card).map((frame) => shape(frame.transform))).size).toBe(1);
  });

  it("keeps the end by the paper's edge inside that edge all the way", () => {
    // A strip as wide as the canvas (1000 px), standing at its right edge.
    const length = 960;
    const right = flightFrames({ ...sheet, cx: 980 }, card).map(({ transform }) => {
      const [x, , turn, size] = transform.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number];
      return card.cx + x + (Math.cos((turn * Math.PI) / 180) * length * size) / 2;
    });
    expect(Math.max(...right)).toBeLessThanOrEqual(980.5);
  });

  it("fades the white paper in on the card itself, so no level box stands there before the turn", () => {
    const css = src("src/styles/title-block-expand.css");
    expect(css).toMatch(/\.tb-expand-card::before \{[^}]*background: var\(--paper\);/);
    expect(css).not.toMatch(/\.tb-expand-card \{[^}]*background:/);
    expect(src("src/sheet/title-block-expand-motion.ts")).toContain('pseudoElement: "::before"');
  });

  it("scales the whole strip to fit across, never above full size (UI audit 21)", () => {
    const strip = 22.9 * 96;
    expect(expandScale(800, strip)).toBeCloseTo(800 / strip, 6);
    expect(expandScale(1900, strip)).toBeCloseTo(1900 / strip, 6);
    expect(expandScale(4000, strip)).toBe(1);
  });

  it("follows reduced motion through the duration token", () => {
    const tokens = src("src/styles/tokens.css");
    expect(tokens).toContain("--dur-expand: var(--motion-screen-exit);");
    expect(tokens).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*--dur-expand: 0ms;/);
  });
});
