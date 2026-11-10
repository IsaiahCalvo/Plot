import { describe, expect, it } from "vitest";
import { overscrollMargin, stepZoom } from "../src/sheet/camera.ts";
import { VP_MAX_ZOOM } from "../src/sheet/viewport-camera.ts";
import {
  FIT_CAM,
  TB_MAX_SCALE,
  cardSize,
  clampCardCam,
  clampCardZoom,
  isFitCam,
  maxCardZoom,
  panCard,
  revealInCard,
  stepCardZoom,
  zoomCardAbout,
  type CardFrame,
} from "../src/sheet/title-block-expand-zoom.ts";

/**
 * The big title block's camera (Isaiah, 2026-11-10: zoom into the expanded
 * title block the ways a Viewport zooms). The gestures are walked in a real
 * browser in test/title-block-zoom-walk.test.ts; this is the math under them.
 */

// A 22.9 in by 2.32 in title block in a room 1100 by 724 px, as at 1440 wide.
const FRAME: CardFrame = { stripW: 2198, stripH: 223, fit: 0.4895, pad: 12, roomW: 1100, roomH: 724 };

/** Where a point of the title block (px from its middle, unzoomed) is drawn, from the room's middle. */
function drawn(cam: { k: number; x: number; y: number }, u: { x: number; y: number }): { x: number; y: number } {
  return { x: cam.x + u.x * cam.k, y: cam.y + u.y * cam.k };
}

describe("the big title block's camera", () => {
  it("never zooms out past the fit, and reaches the Viewport's ceiling or the paper at 400%", () => {
    expect(clampCardZoom(0.2, FRAME.fit)).toBe(1);
    expect(clampCardZoom(Number.NaN, FRAME.fit)).toBe(1);
    // A small fit: 3.2 times is still small print, so the ceiling is the paper at 400%.
    expect(maxCardZoom(FRAME.fit)).toBeCloseTo(TB_MAX_SCALE / FRAME.fit, 9);
    expect(clampCardZoom(99, FRAME.fit) * FRAME.fit).toBeCloseTo(TB_MAX_SCALE, 9);
    // A wide window where the fit is the title block's own size: the Viewport's 3.2 times.
    expect(maxCardZoom(1.5)).toBe(VP_MAX_ZOOM);
  });

  it("fills the room's width at the fit, in the middle", () => {
    expect(cardSize(FRAME, 1).w).toBeLessThanOrEqual(FRAME.roomW);
    expect(cardSize(FRAME, 1).w).toBeGreaterThan(FRAME.roomW - 2);
    expect(isFitCam(FIT_CAM)).toBe(true);
    expect(clampCardCam(FIT_CAM, FRAME)).toBe(FIT_CAM);
  });

  it("keeps what is under the pointer under it through a zoom in and back out", () => {
    const at = { x: -300, y: -20 };
    const under = { x: (at.x - FIT_CAM.x) / FIT_CAM.k, y: (at.y - FIT_CAM.y) / FIT_CAM.k };
    let cam = FIT_CAM;
    for (const k of [1.2, 1.9, 3, 5.5]) {
      cam = zoomCardAbout(cam, FRAME, k, at);
      expect(cam.k).toBe(k);
      expect(drawn(cam, under).x).toBeCloseTo(at.x, 6);
      expect(drawn(cam, under).y).toBeCloseTo(at.y, 6);
    }
    for (const k of [3, 1.9, 1.2, 1]) cam = zoomCardAbout(cam, FRAME, k, at);
    expect(cam.x).toBeCloseTo(0, 6);
    expect(cam.y).toBeCloseTo(0, 6);
    expect(isFitCam(cam)).toBe(true);
  });

  it("stops a zoom at its limits without moving the card", () => {
    const top = maxCardZoom(FRAME.fit);
    const cam = zoomCardAbout(FIT_CAM, FRAME, top, { x: 100, y: 10 });
    expect(zoomCardAbout(cam, FRAME, top * 2, { x: -400, y: 0 })).toEqual(cam);
    expect(zoomCardAbout(FIT_CAM, FRAME, 0.5, { x: -400, y: 0 })).toBe(FIT_CAM);
  });

  it("lets an edge come in by half the room's short side, as the Sheet's does on the desk, and no further", () => {
    const margin = overscrollMargin(FRAME.roomW, FRAME.roomH);
    expect(margin).toBe(FRAME.roomH / 2);
    const cam = zoomCardAbout(FIT_CAM, FRAME, 3, { x: 0, y: 0 });
    const size = cardSize(FRAME, 3);
    const far = panCard(cam, FRAME, 99999, 0);
    expect(far.x - size.w / 2).toBeCloseTo(-FRAME.roomW / 2 + margin, 6);
    const near = panCard(cam, FRAME, -99999, 0);
    expect(near.x + size.w / 2).toBeCloseTo(FRAME.roomW / 2 - margin, 6);
  });

  it("lets a card smaller than the room go anywhere inside it", () => {
    const cam = zoomCardAbout(FIT_CAM, FRAME, 1.5, { x: 0, y: 0 });
    const size = cardSize(FRAME, 1.5);
    expect(size.h).toBeLessThan(FRAME.roomH / 2);
    const up = panCard(cam, FRAME, 0, -99999);
    expect(up.y - size.h / 2).toBeCloseTo(-FRAME.roomH / 2, 6);
    const down = panCard(cam, FRAME, 0, 99999);
    expect(down.y + size.h / 2).toBeCloseTo(FRAME.roomH / 2, 6);
  });

  it("keeps a corner under the pointer from the fit to the ceiling", () => {
    const size = cardSize(FRAME, 1);
    for (const at of [{ x: -size.w / 2 + 13, y: -size.h / 2 + 13 }, { x: size.w / 2 - 13, y: size.h / 2 - 13 }]) {
      const cam = zoomCardAbout(FIT_CAM, FRAME, maxCardZoom(FRAME.fit), at);
      expect(drawn(cam, at).x).toBeCloseTo(at.x, 6);
      expect(drawn(cam, at).y).toBeCloseTo(at.y, 6);
    }
  });

  it("does not pan at the fit: the whole title block already shows", () => {
    expect(panCard(FIT_CAM, FRAME, 40, 40)).toBe(FIT_CAM);
  });

  it("steps the desk's own ladder, inside its limits", () => {
    expect(stepCardZoom(1, 1, FRAME.fit)).toBe(stepZoom(1, 1));
    expect(stepCardZoom(2, -1, FRAME.fit)).toBe(stepZoom(2, -1));
    expect(stepCardZoom(1, -1, FRAME.fit)).toBe(1);
    expect(stepCardZoom(maxCardZoom(FRAME.fit), 1, FRAME.fit)).toBe(maxCardZoom(FRAME.fit));
  });

  it("brings a field into the room by the smallest pan, and leaves one in view alone", () => {
    const cam = zoomCardAbout(FIT_CAM, FRAME, 3, { x: 0, y: 0 });
    const inView = { left: -100, top: -20, right: 100, bottom: 20 };
    expect(revealInCard(cam, FRAME, inView)).toBe(cam);
    // A field past the room's right edge comes in to 16 px from it.
    const off = { left: 700, top: -20, right: 900, bottom: 20 };
    const moved = revealInCard(cam, FRAME, off);
    expect(off.right + (moved.x - cam.x)).toBeCloseTo(FRAME.roomW / 2 - 16, 6);
    expect(moved.y).toBe(cam.y);
    expect(moved.k).toBe(cam.k);
  });
});
