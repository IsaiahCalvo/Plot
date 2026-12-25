import { describe, expect, it } from "vitest";
import { viewportEdgeHtml } from "../src/sheet/edit-mode.ts";
import { clearFramePick, framePickedOn, hintMiddle, pickFrame } from "../src/sheet/frame-pick.ts";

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

  it("keeps its words off the left panel floating over the desk (KAL-972)", () => {
    const frame = { left: 60, right: 790 };
    expect(hintMiddle(frame, 320, 0)).toBe(425);
    expect(hintMiddle(frame, 320, 315) - 160).toBeGreaterThanOrEqual(315 + 8);
    // No room beside it (a phone's sheet): the words stay on the frame's own middle.
    expect(hintMiddle({ left: 10, right: 380 }, 320, 390)).toBe(195);
  });
});
