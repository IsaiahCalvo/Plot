import { describe, expect, it } from "vitest";
import { followMark, pressRoute } from "../src/shell/press-handoff.ts";
import { stillDeviceLayerHtml } from "../src/sheet/enlarged-plan-ui.ts";

// Views polish (docs/ui/split-view, viewports, whole-set DESIGN.md "Polish"). The walk on the built
// site is scripts/views-polish-look.mjs; these are the pure rules under it.

describe("one press on a page or pane that is not the desk", () => {
  it("a tool armed hands the press to the desk at once", () => {
    expect(pressRoute({ button: 0, current: false, armed: true, deviceId: null })).toBe("now");
    expect(pressRoute({ button: 0, current: false, armed: true, deviceId: "d1" })).toBe("now");
  });

  it("a Device with Select waits to see a click or a drag", () => {
    expect(pressRoute({ button: 0, current: false, armed: false, deviceId: "d1" })).toBe("on-drag");
  });

  it("empty paper, the middle button and the current page keep their own press", () => {
    expect(pressRoute({ button: 0, current: false, armed: false, deviceId: null })).toBe("own");
    expect(pressRoute({ button: 1, current: false, armed: true, deviceId: "d1" })).toBe("own");
    expect(pressRoute({ button: 0, current: true, armed: true, deviceId: "d1" })).toBe("own");
  });

  it("the press keeps its place on the Device's mark when the mark moved", () => {
    expect(followMark({ x: 100, y: 50 }, { x: 98, y: 52 }, { x: 140, y: 80 })).toEqual({ x: 142, y: 78 });
    expect(followMark({ x: 100, y: 50 }, null, { x: 140, y: 80 })).toEqual({ x: 100, y: 50 });
  });
});

describe("the main view as a picture while an added view is live", () => {
  const live = `<div class="device-layer" data-device-layer><button type="button" class="device-mark" style="left:1px" data-device-id="d1" data-block-id="b1" data-width-in="0.25" data-height-in="0.25"><span class="device-label is-bubble" data-bubble-px="27">C-1-01</span></button></div>`;

  it("keeps the marks and full bubbles but no hook a desk lookup reads", () => {
    const still = stillDeviceLayerHtml(live);
    expect(still).toContain('class="device-layer"');
    expect(still).toContain('data-tag-for="d1"');
    expect(still).toContain('data-bubble-px="27"');
    expect(still).toContain('data-width-in="0.25"');
    expect(still).not.toContain("data-device-id");
    expect(still).not.toContain("data-device-layer");
    expect(still).not.toContain("data-block-id");
  });
});
