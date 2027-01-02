import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generalHtml, generalValue, pickGeneral } from "../src/shell/settings-general.ts";
import { mouseWheelDoes, MOUSE_WHEEL_KEY, scrollsByShift, setMouseWheelDoes, wheelIntent, WHEEL_NOTCH_STEP_FACTOR } from "../src/sheet/wheel.ts";

/** Settings > General > Mouse wheel (KAL-1088): one choice for every mode, and a trackpad never changes. */
const plain = { deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, metaKey: false, shiftKey: false };
const click = { ...plain, deltaY: -100, wheelDeltaY: 120 };
let clock = 1000;

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
  // Each event is its own gesture, as after a rest.
  vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
});
afterEach(() => {
  setMouseWheelDoes("scroll");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the mouse wheel", () => {
  it("scrolls until Zooms is picked, which the three apps keep under one name", () => {
    expect(mouseWheelDoes()).toBe("scroll");
    expect(wheelIntent(click)).toEqual({ kind: "pan", dxPx: 0, dyPx: -100 });
    expect(generalHtml()).toContain("Ctrl and the wheel zooms. Inside a Viewport, the wheel alone does.");
    expect(pickGeneral("wheel", "zoom")).toBe(true);
    expect(localStorage.getItem(MOUSE_WHEEL_KEY)).toBe("zoom");
    expect(generalValue("wheel")).toBe("Zooms");
    expect(generalHtml()).toContain("Shift and the wheel scrolls. A trackpad still scrolls with two fingers.");
  });

  it("zooms a click at a time, and Shift gives the up and down scroll back", () => {
    setMouseWheelDoes("zoom");
    const zoom = wheelIntent(click);
    expect(zoom).toMatchObject({ kind: "zoom", regime: "notch" });
    expect(zoom.kind === "zoom" && zoom.factor).toBeCloseTo(WHEEL_NOTCH_STEP_FACTOR, 9);
    expect(wheelIntent({ ...plain, deltaY: 3, deltaMode: 1 }).kind).toBe("zoom");
    expect(wheelIntent({ ...click, shiftKey: true })).toEqual({ kind: "pan", dxPx: 0, dyPx: -100 });
    // A Mac turns Shift and the wheel sideways by itself.
    const mac = { ...plain, deltaX: -100, wheelDeltaX: 120, shiftKey: true };
    expect(wheelIntent(mac)).toEqual({ kind: "pan", dxPx: 0, dyPx: -100 });
    expect(scrollsByShift(mac)).toBe(true);
  });

  it("leaves a trackpad's two fingers, a pinch and Ctrl as they are", () => {
    setMouseWheelDoes("zoom");
    expect(wheelIntent({ ...plain, deltaX: 4, deltaY: -30 }).kind).toBe("pan");
    // Chrome on a Mac gives a trackpad's event three times its own size in the old field.
    expect(wheelIntent({ ...plain, deltaY: -40, wheelDeltaY: 120 })).toEqual({ kind: "pan", dxPx: 0, dyPx: -40 });
    expect(wheelIntent({ ...plain, deltaY: -40, wheelDeltaY: 120, shiftKey: true })).toEqual({ kind: "pan", dxPx: -40, dyPx: 0 });
    expect(wheelIntent({ ...plain, deltaY: -8, ctrlKey: true })).toMatchObject({ kind: "zoom", regime: "trackpad" });
  });
});
