import { describe, expect, it } from "vitest";
import {
  WHEEL_NOTCH_STEP_FACTOR,
  createWheelRegimeLock,
  normalizeWheelDelta,
  wheelIntent,
  wheelRegimeOf,
  wheelZoomFactor,
} from "../src/sheet/wheel.ts";

const plain = { deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, metaKey: false, shiftKey: false };

describe("the one wheel rule (Survey)", () => {
  it("a two-finger trackpad scroll pans on both axes, never zooms", () => {
    expect(wheelIntent({ ...plain, deltaX: 12, deltaY: -30 })).toEqual({ kind: "pan", dxPx: 12, dyPx: -30 });
  });

  it("a plain mouse wheel pans too, in line mode", () => {
    expect(wheelIntent({ ...plain, deltaY: 3, deltaMode: 1 })).toEqual({ kind: "pan", dxPx: 0, dyPx: 48 });
  });

  it("Shift turns a vertical mouse wheel sideways", () => {
    expect(wheelIntent({ ...plain, deltaY: 100, shiftKey: true })).toEqual({ kind: "pan", dxPx: 100, dyPx: 0 });
  });

  it("a pinch (Ctrl + small wheel deltas) zooms at the trackpad rate", () => {
    const intent = wheelIntent({ ...plain, deltaY: -8, ctrlKey: true });
    expect(intent.kind).toBe("zoom");
    if (intent.kind !== "zoom") return;
    expect(intent.regime).toBe("trackpad");
    expect(intent.factor).toBeCloseTo(Math.exp(8 * 0.0125), 10);
  });

  it("Ctrl or Cmd + one mouse notch zooms x1.156", () => {
    const zoomIn = wheelIntent({ ...plain, deltaY: -100, ctrlKey: true });
    const zoomOut = wheelIntent({ ...plain, deltaY: 100, metaKey: true });
    expect(zoomIn.kind === "zoom" && zoomIn.factor).toBeCloseTo(WHEEL_NOTCH_STEP_FACTOR, 10);
    expect(zoomOut.kind === "zoom" && zoomOut.factor).toBeCloseTo(1 / WHEEL_NOTCH_STEP_FACTOR, 10);
  });

  it("equal pinch travel gives equal zoom whatever the chunk size", () => {
    const one = wheelZoomFactor(-40, 0, "trackpad");
    const four = wheelZoomFactor(-10, 0, "trackpad") ** 4;
    expect(one).toBeCloseTo(four, 10);
  });

  it("line and page modes normalise like Survey", () => {
    expect(normalizeWheelDelta(2, 1)).toBe(32);
    expect(normalizeWheelDelta(1, 2, 600)).toBe(600);
    expect(wheelRegimeOf({ deltaY: 3, deltaMode: 1 })).toBe("notch");
    expect(wheelRegimeOf({ deltaY: 49, deltaMode: 0 })).toBe("trackpad");
    expect(wheelRegimeOf({ deltaY: 120, deltaMode: 0 })).toBe("notch");
  });

  it("the first tick of a gesture locks its regime until the wheel settles", () => {
    let t = 0;
    const lock = createWheelRegimeLock(() => t);
    expect(lock({ ...plain, deltaY: 4, ctrlKey: true }, 800)).toBe("trackpad");
    t = 50;
    expect(lock({ ...plain, deltaY: 90, ctrlKey: true }, 800)).toBe("trackpad");
    t = 400;
    expect(lock({ ...plain, deltaY: 90, ctrlKey: true }, 800)).toBe("notch");
  });
});
