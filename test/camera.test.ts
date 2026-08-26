import { describe, expect, it } from "vitest";
import {
  clampZoom,
  contentPointUnderPointer,
  fillZoom,
  fitZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  nextWheelZoom,
  scrollToKeepContentPoint,
} from "../src/sheet/camera.ts";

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
});
