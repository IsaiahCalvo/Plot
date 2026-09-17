import { describe, expect, it } from "vitest";
import {
  clampZoom,
  contentExtent,
  contentPointUnderPointer,
  cursorReadout,
  fillZoom,
  fitWidthZoom,
  fitZoom,
  formatFeetInches,
  MAX_ZOOM,
  MIN_ZOOM,
  nextWheelZoom,
  overscrollMargin,
  PX_PER_IN,
  revealScroll,
  scrollToKeepContentPoint,
  stepZoom,
  zoomPercent,
} from "../src/sheet/camera.ts";
import { ZOOM_CHOICES, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from "../src/shell/contracts.ts";

describe("cursor-centric Sheet zoom", () => {
  it("keeps the same paper point under the pointer after zoom", () => {
    const pointer = { pointerX: 140, pointerY: 90 };
    const start = { scrollLeft: 320, scrollTop: 80, originX: 60, originY: 40, zoom: 0.4 };
    const content = contentPointUnderPointer({ ...pointer, ...start });
    const zoom = 1.2;
    const next = scrollToKeepContentPoint({
      contentX: content.x,
      contentY: content.y,
      ...pointer,
      originX: start.originX,
      originY: start.originY,
      zoom,
    });
    expect(
      contentPointUnderPointer({
        ...pointer,
        scrollLeft: next.scrollLeft,
        scrollTop: next.scrollTop,
        originX: start.originX,
        originY: start.originY,
        zoom,
      }),
    ).toEqual(content);
  });

  it("clamps extreme zoom and fits paper in the view", () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(nextWheelZoom(1, 100)).toBeLessThan(1);
    expect(nextWheelZoom(1, -100)).toBeGreaterThan(1);
    expect(
      fitZoom({
        contentWidth: 36 * 96,
        contentHeight: 24 * 96,
        viewWidth: 800,
        viewHeight: 500,
      }),
    ).toBeGreaterThan(0);
    expect(
      fitZoom({
        contentWidth: 36 * 96,
        contentHeight: 24 * 96,
        viewWidth: 800,
        viewHeight: 500,
      }),
    ).toBeLessThan(1);
    const filled = fillZoom({ contentHeight: 24 * 96, viewHeight: 728, padding: 16 });
    const fitted = fitZoom({
      contentWidth: 36 * 96,
      contentHeight: 24 * 96,
      viewWidth: 369,
      viewHeight: 728,
      padding: 48,
    });
    expect(filled).toBeGreaterThan(fitted);
    expect(24 * 96 * filled).toBeGreaterThan(500);
  });

  it("puts the point under the cursor back under the cursor to within 2px at every zoom", () => {
    // Item 22's tolerance, checked across the whole ladder rather than at one zoom.
    const pointer = { pointerX: 431, pointerY: 268 };
    const origin = { originX: 96, originY: 96 };
    for (const from of [0.04, 0.2, 0.5, 1, 2, 4, 8]) {
      const content = contentPointUnderPointer({
        ...pointer,
        ...origin,
        scrollLeft: 512,
        scrollTop: 331,
        zoom: from,
      });
      for (const to of [0.04, 0.5, 1, 3, 8]) {
        const next = scrollToKeepContentPoint({
          contentX: content.x,
          contentY: content.y,
          ...pointer,
          ...origin,
          zoom: to,
        });
        const after = contentPointUnderPointer({
          ...pointer,
          ...origin,
          scrollLeft: next.scrollLeft,
          scrollTop: next.scrollTop,
          zoom: to,
        });
        expect(Math.abs(after.x - content.x) * to).toBeLessThan(2);
        expect(Math.abs(after.y - content.y) * to).toBeLessThan(2);
      }
    }
  });
});

describe("the zoom ladder — spec §7.5", () => {
  it("steps by 1.12 each way and comes back to where it started", () => {
    expect(stepZoom(1, 1)).toBeCloseTo(ZOOM_STEP, 10);
    expect(stepZoom(1, -1)).toBeCloseTo(1 / ZOOM_STEP, 10);
    expect(stepZoom(stepZoom(0.5, 1), -1)).toBeCloseTo(0.5, 10);
  });

  it("stops at the ends of the range instead of running away", () => {
    let zoom = 1;
    for (let i = 0; i < 200; i += 1) {
      zoom = stepZoom(zoom, 1);
    }
    expect(zoom).toBe(ZOOM_MAX);
    for (let i = 0; i < 400; i += 1) {
      zoom = stepZoom(zoom, -1);
    }
    expect(zoom).toBe(ZOOM_MIN);
  });

  it("agrees with the contract's range, which W1's stepper reads", () => {
    expect(MIN_ZOOM).toBe(ZOOM_MIN);
    expect(MAX_ZOOM).toBe(ZOOM_MAX);
  });

  it("offers every preset in the readout menu inside the range", () => {
    for (const choice of ZOOM_CHOICES) {
      if (typeof choice === "number") {
        expect(clampZoom(choice)).toBe(choice);
      }
    }
  });

  it("reads out a whole percentage", () => {
    expect(zoomPercent(0.3948)).toBe(39);
    expect(zoomPercent(1)).toBe(100);
    expect(zoomPercent(8)).toBe(800);
  });

  it("fits an Arch D sheet's width into the desk", () => {
    const zoom = fitWidthZoom({ contentWidth: 36 * PX_PER_IN, viewWidth: 1000 });
    expect(36 * PX_PER_IN * zoom).toBeLessThanOrEqual(1000);
    expect(36 * PX_PER_IN * zoom).toBeGreaterThan(900);
  });

  it("opens a 390px phone at Fit sheet with margin on all four sides", () => {
    const zoom = fitZoom({
      contentWidth: 36 * PX_PER_IN,
      contentHeight: 24 * PX_PER_IN,
      viewWidth: 390,
      viewHeight: 700,
      padding: 24,
    });
    expect(36 * PX_PER_IN * zoom).toBeLessThan(390);
    expect(24 * PX_PER_IN * zoom).toBeLessThan(700);
  });
});

describe("the overscroll margin — spec §7.3", () => {
  it("is half the shorter side of the desk, never under 48px", () => {
    expect(overscrollMargin(1440, 900)).toBe(450);
    expect(overscrollMargin(390, 700)).toBe(195);
    expect(overscrollMargin(80, 60)).toBe(48);
  });

  it("is part of the scrollable content on both axes", () => {
    const margin = overscrollMargin(1000, 800);
    const extent = contentExtent({ paperWidthIn: 36, paperHeightIn: 24, zoom: 0.5, margin });
    expect(extent.width).toBe(36 * PX_PER_IN * 0.5 + margin * 2);
    expect(extent.height).toBe(24 * PX_PER_IN * 0.5 + margin * 2);
  });

  it("is half the shorter side, which is what centring a corner needs", () => {
    // §7.3 uses min(width, height) for both axes, so the guarantee is against
    // the shorter side: on a 1000 x 800 desk the margin is 400, not 500.
    const margin = overscrollMargin(1000, 800);
    expect(margin).toBe(400);
    expect(margin).toBeGreaterThanOrEqual(Math.min(1000, 800) / 2);
  });
});

describe("reveal is the minimum scroll — spec §6.2, §2.9", () => {
  const view = { scrollLeft: 300, scrollTop: 200, viewWidth: 800, viewHeight: 600 };

  it("does not move at all when the box is already on screen", () => {
    const next = revealScroll({ boxLeft: 400, boxTop: 300, boxWidth: 120, boxHeight: 80, ...view });
    expect(next).toEqual({ scrollLeft: 300, scrollTop: 200 });
  });

  it("scrolls the least it can to reach a box past the far edge", () => {
    const next = revealScroll({ boxLeft: 1000, boxTop: 300, boxWidth: 100, boxHeight: 80, ...view });
    // Far edge at 1100 lands on the right edge of an 800px view.
    expect(next.scrollLeft).toBe(300);
    const past = revealScroll({ boxLeft: 1100, boxTop: 300, boxWidth: 100, boxHeight: 80, ...view });
    expect(past.scrollLeft).toBe(1200 - 800);
    expect(past.scrollTop).toBe(200);
  });

  it("scrolls back to the near edge for a box above or left of the view", () => {
    const next = revealScroll({ boxLeft: 100, boxTop: 40, boxWidth: 60, boxHeight: 40, ...view });
    expect(next.scrollLeft).toBe(100);
    expect(next.scrollTop).toBe(40);
  });

  it("shows the near edge of a box larger than the view", () => {
    const next = revealScroll({ boxLeft: 250, boxTop: 100, boxWidth: 4000, boxHeight: 3000, ...view });
    expect(next.scrollLeft).toBe(250);
    expect(next.scrollTop).toBe(100);
  });
});

describe("the cursor readout — spec §2.7", () => {
  it("says feet and inches when the Sheet has a Drawing Scale", () => {
    // 1/8in = 1ft, so one paper inch is eight real feet.
    const readout = cursorReadout({ xIn: 1.5, yIn: 1, paperInPerWorldIn: 0.125 / 12 });
    expect(readout).toBe("x 12'-0\" y 8'-0\"");
  });

  it("says where he is on the paper, and labels it, when there is no scale", () => {
    expect(cursorReadout({ xIn: 4.25, yIn: 3.1, paperInPerWorldIn: null })).toBe('x 4.25" y 3.10" paper');
  });

  it("rounds feet and inches the way a plan is dimensioned", () => {
    expect(formatFeetInches(148)).toBe("12'-4\"");
    expect(formatFeetInches(0)).toBe("0'-0\"");
    expect(formatFeetInches(11.6)).toBe("1'-0\"");
  });
});
