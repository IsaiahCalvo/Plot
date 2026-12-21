import { describe, expect, it } from "vitest";
// @ts-expect-error -- a plain .mjs script with no types
import { verifyMirror } from "../scripts/sync-survey-feel.mjs";
import { createZoomGlide, retargetZoomGlide, rubberZoom, stepZoomGlide, unrubberZoom } from "../src/sheet/zoom-glide.ts";

describe("Survey's zoom feel mirror (KAL-966)", () => {
  it("matches its manifest byte for byte", () => {
    expect(verifyMirror()).toEqual([]);
  });

  it("chases, tweens and returns through Survey's math", () => {
    let chase = createZoomGlide({ from: 1, to: 2, now: 0, mode: "chase" });
    for (let t = 16; t < 1000 && !chase.done; t += 16) chase = stepZoomGlide(chase, t);
    expect(chase.done).toBe(true);
    expect(chase.shown).toBe(2);

    const tween = stepZoomGlide(createZoomGlide({ from: 1, to: 4, now: 0, mode: "tween" }), 110);
    expect(tween.shown).toBeGreaterThan(1);
    expect(tween.shown).toBeLessThan(4);
    expect(stepZoomGlide(tween, 220).shown).toBe(4);

    const back = retargetZoomGlide(tween, { to: 8, now: 110, mode: "return" });
    expect(back.mode).toBe("return");
    expect(back.from).toBe(tween.shown);
    const half = stepZoomGlide(back, 235);
    expect(half.shown).toBeCloseTo(Math.sqrt(tween.shown * 8), 6);
    expect(stepZoomGlide(back, 360).shown).toBe(8);
  });

  it("stretches past the limits and undoes the stretch", () => {
    expect(rubberZoom(2, 0.1, 4)).toBe(2);
    const shown = rubberZoom(8, 0.1, 4);
    expect(shown).toBeGreaterThan(4);
    expect(shown).toBeLessThan(4 * 1.8);
    expect(unrubberZoom(shown, 0.1, 4)).toBeCloseTo(8, 6);
  });
});

describe("Survey's suite colour and motion file (KAL-966)", () => {
  it("is loaded first by tokens.css, and every name tokens.css points at is in it", async () => {
    const { readFileSync } = await import("node:fs");
    const { suiteTokenValues } = await import("./suite-tokens-helper");
    const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
    expect(css.startsWith('@import "../vendor/survey-feel/suite-tokens.css";')).toBe(true);
    const values = suiteTokenValues();
    const used = [...css.matchAll(/var\((--kv-[\w-]+)\)/g)].map((m) => m[1] ?? "");
    expect(used.length).toBeGreaterThan(40);
    expect(used.filter((name) => !values.has(name))).toEqual([]);
    expect(css).toContain("--accent: var(--kv-dark-plot-accent);");
    expect(css).toContain("--accent: var(--kv-light-plot-accent);");
  });
});
