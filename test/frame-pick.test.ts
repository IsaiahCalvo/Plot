import { describe, expect, it } from "vitest";
import { viewportEdgeHtml } from "../src/sheet/edit-mode.ts";
import { clearFramePick, framePickedOn, pickFrame } from "../src/sheet/frame-pick.ts";

// Isaiah, 2026-10-02: "Devices can be selected whether I'm in the viewport or
// not." In Sheet mode a click on a Device picks the Viewport's frame instead.

describe("the Viewport frame pick in Sheet mode", () => {
  const view = { x: 1, y: 1, w: 20, h: 10 };

  it("is kept per Sheet and cleared", () => {
    pickFrame("B1");
    expect(framePickedOn("B1")).toBe(true);
    expect(framePickedOn("B2")).toBe(false);
    clearFramePick();
    expect(framePickedOn("B1")).toBe(false);
  });

  it("shows on the frame's border only in Sheet mode", () => {
    expect(viewportEdgeHtml(view, "sheet", true)).toContain("viewport-edge is-picked");
    expect(viewportEdgeHtml(view, "sheet", false)).not.toContain("is-picked");
    expect(viewportEdgeHtml(view, "viewport", true)).toContain("is-live");
    expect(viewportEdgeHtml(view, "viewport", true)).not.toContain("is-picked");
  });
});
