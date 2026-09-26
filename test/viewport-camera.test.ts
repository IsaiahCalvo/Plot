import { describe, expect, it } from "vitest";
import { PX_PER_IN } from "../src/sheet/camera.ts";
import {
  IDENTITY_VIEWPORT_CAM,
  clientToViewportWorldInches,
  nextViewportWheelZoom,
  panViewport,
  viewportWorldTransform,
  zoomViewportAbout,
} from "../src/sheet/viewport-camera.ts";

describe("Viewport plan camera", () => {
  it("identity transform leaves world inches equal to frame inches", () => {
    const frame = { left: 100, top: 40 };
    const at = clientToViewportWorldInches({
      frame,
      sheetZoom: 0.5,
      cam: IDENTITY_VIEWPORT_CAM,
      clientX: 100 + 96 * 0.5,
      clientY: 40,
    });
    expect(at.xIn).toBeCloseTo(1, 5);
    expect(at.yIn).toBeCloseTo(0, 5);
  });

  it("keeps the world point under the cursor after a zoom", () => {
    const cam = { zoom: 1, xIn: 0.25, yIn: 0.1 };
    const about = { xIn: 2, yIn: 1 };
    const next = zoomViewportAbout({ cam, nextZoom: 2, aboutXIn: about.xIn, aboutYIn: about.yIn });
    const before = {
      x: cam.xIn + about.xIn * cam.zoom,
      y: cam.yIn + about.yIn * cam.zoom,
    };
    const after = {
      x: next.xIn + about.xIn * next.zoom,
      y: next.yIn + about.yIn * next.zoom,
    };
    expect(after.x).toBeCloseTo(before.x, 5);
    expect(after.y).toBeCloseTo(before.y, 5);
    expect(next.zoom).toBe(2);
  });

  it("pans in paper inches and writes a CSS transform", () => {
    const moved = panViewport(IDENTITY_VIEWPORT_CAM, 0.5, -0.25);
    expect(viewportWorldTransform(moved)).toBe(`translate(${0.5 * PX_PER_IN}px, ${-0.25 * PX_PER_IN}px) scale(1)`);
  });

  it("wheel toward the user zooms in", () => {
    expect(nextViewportWheelZoom(1, -100)).toBeGreaterThan(1);
    expect(nextViewportWheelZoom(1, 100)).toBeLessThan(1);
  });
});
