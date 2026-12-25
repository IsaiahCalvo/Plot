import { describe, expect, it } from "vitest";
import { armPx, kitFactor, kitTier, padFactor, surveyScale } from "../src/sheet/handle-kit.ts";
import { MAX_ZOOM, stepZoom, ZOOM_STEP } from "../src/sheet/camera.ts";
import { WHEEL_NOTCH_STEP_FACTOR, wheelZoomFactor } from "../src/sheet/wheel.ts";

/**
 * Survey's numbers (docs/research/handles-rotate-anchor.md section 7), read
 * from /home/user/survey: selectionHandleVisibility.js, svgTransformMath.js,
 * handleHitPad.js, pdfZoomMath.js and viewerShared.js.
 */
describe("handles change size with the zoom the way Survey's do", () => {
  it("reads Plot's zoom as Survey's for the same paper on screen (96 to 72 to the inch)", () => {
    expect(surveyScale(0.75)).toBeCloseTo(1, 10);
    expect(surveyScale(3)).toBeCloseTo(4, 10);
  });

  it("keeps a dot one size on screen, and shrinks it only past the zoom-out cap", () => {
    // Survey since its Drawboard audit: size on screen = base * min(1 / s, 3) * s.
    expect(kitFactor(0.75)).toBeCloseTo(1, 10);
    expect(kitFactor(3)).toBeCloseTo(1, 10);
    expect(kitFactor(0.75 / 2)).toBeCloseTo(1, 10);
    // Past the cap (s under a third) the dot shrinks with the page.
    const s = surveyScale(0.1);
    expect(kitFactor(0.1)).toBeCloseTo(3 * s, 10);
  });

  it("keeps hit pads the same on screen until the cap", () => {
    expect(padFactor(1)).toBe(1);
    expect(padFactor(0.25)).toBe(1);
    expect(padFactor(0.1)).toBeCloseTo(3 * surveyScale(0.1), 10);
  });

  it("stands the rotate handle 36 px off the top at every zoom (Drawboard: 50%, 100% and 400%)", () => {
    expect(armPx("all", 0.75)).toBeCloseTo(36, 10);
    expect(armPx("all", 3)).toBeCloseTo(36, 10);
    expect(armPx("all", 0.04)).toBeCloseTo(36, 10);
  });

  it("fits handles to a box by its size on screen, whatever the zoom", () => {
    expect(kitTier(60, 60, 0.75)).toBe("all");
    expect(kitTier(60, 60, 3)).toBe("all");
    expect(kitTier(30, 30, 3)).toBe("corners");
    expect(kitTier(10, 10, 0.1)).toBe("single");
  });
});

describe("the camera zooms at Survey's speed", () => {
  it("steps Ctrl + and Ctrl - by 1.2 (Survey's TOOLBAR_ZOOM_STEP_FACTOR) and reaches 4000% Survey (3000% Plot)", () => {
    expect(ZOOM_STEP).toBe(1.2);
    expect(stepZoom(1, 1)).toBeCloseTo(1.2, 10);
    expect(MAX_ZOOM).toBe(30);
  });

  it("zooms 1.156 times per mouse-wheel notch and exp(-0.0125 d) on a trackpad", () => {
    expect(WHEEL_NOTCH_STEP_FACTOR).toBeCloseTo(Math.exp(0.145), 10);
    expect(wheelZoomFactor(-100, 0, "notch")).toBeCloseTo(Math.exp(0.145), 10);
    expect(wheelZoomFactor(-10, 0, "trackpad")).toBeCloseTo(Math.exp(0.125), 10);
  });
});
