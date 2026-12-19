import { describe, expect, it } from "vitest";
import { MAX_ZOOM } from "../src/sheet/camera.ts";
import {
  WHEEL_NOTCH_STEP_FACTOR,
  createWheelRegimeLock,
  wheelIntent,
  wheelZoomFactor,
} from "../src/sheet/wheel.ts";

const ctrlWheel = (deltaY: number, deltaMode = 0) => ({
  deltaX: 0,
  deltaY,
  deltaMode,
  ctrlKey: true,
  metaKey: false,
  shiftKey: false,
});

describe("Ctrl+wheel zoom clamp (#615)", () => {
  it("keeps 300 px and 1000 px Ctrl+wheel steps from 19% modest instead of jumping to 3000%", () => {
    const startZoom = 0.19;

    const step300 = wheelIntent(ctrlWheel(-300));
    expect(step300.kind).toBe("zoom");
    if (step300.kind !== "zoom") return;
    expect(step300.factor).toBeGreaterThan(1.4);
    expect(step300.factor).toBeLessThan(2);
    expect(startZoom * step300.factor).toBeLessThan(0.5);
    expect(startZoom * step300.factor).toBeLessThan(MAX_ZOOM);

    const step1000 = wheelIntent(ctrlWheel(-1000));
    expect(step1000.kind).toBe("zoom");
    if (step1000.kind !== "zoom") return;
    expect(step1000.factor).toBeGreaterThan(1.5);
    expect(step1000.factor).toBeLessThan(2);
    expect(startZoom * step1000.factor).toBeLessThan(0.5);
    expect(startZoom * step1000.factor).toBeLessThan(MAX_ZOOM);

    // Trackpad regime directly (and symmetric zoom-out) also stays bounded.
    expect(wheelZoomFactor(-300, 0, "trackpad")).toBeLessThan(2);
    expect(wheelZoomFactor(-1000, 0, "trackpad")).toBeLessThan(2);
    expect(wheelZoomFactor(1000, 0, "trackpad")).toBeGreaterThan(0.5);
    expect(wheelZoomFactor(1000, 0, "notch")).toBeGreaterThan(0.5);
  });

  it("does not explode to 3000% when a small trackpad tick is followed within 110ms by a 300+ px burst", () => {
    let t = 0;
    const lock = createWheelRegimeLock(() => t);
    let zoom = 0.19;

    const firstEvent = ctrlWheel(-4);
    const firstRegime = lock(firstEvent, 800);
    expect(firstRegime).toBe("trackpad");
    const first = wheelIntent(firstEvent, 800, firstRegime);
    expect(first.kind).toBe("zoom");
    if (first.kind === "zoom") zoom *= first.factor;

    t = 40;
    const burst300 = ctrlWheel(-300);
    const burstRegime = lock(burst300, 800);
    expect(burstRegime).toBe("trackpad");
    const second = wheelIntent(burst300, 800, burstRegime);
    expect(second.kind).toBe("zoom");
    if (second.kind === "zoom") zoom *= second.factor;

    expect(zoom).toBeGreaterThan(0.25);
    expect(zoom).toBeLessThan(0.5);

    t = 80;
    const burst1000 = ctrlWheel(-1000);
    const third = wheelIntent(burst1000, 800, lock(burst1000, 800));
    expect(third.kind).toBe("zoom");
    if (third.kind === "zoom") zoom *= third.factor;

    expect(zoom).toBeLessThan(1.0);
    expect(zoom).toBeLessThan(MAX_ZOOM);
  });

  it("preserves exact 100 px mouse notches and smooth 4-10 px trackpad pinch ticks", () => {
    const notch = wheelIntent(ctrlWheel(-100));
    expect(notch.kind).toBe("zoom");
    if (notch.kind !== "zoom") return;
    expect(notch.regime).toBe("notch");
    expect(notch.factor).toBeCloseTo(WHEEL_NOTCH_STEP_FACTOR, 10);
    expect(notch.factor).toBeCloseTo(1.156, 3);

    const pinch4 = wheelIntent(ctrlWheel(-4));
    expect(pinch4.kind === "zoom" && pinch4.regime).toBe("trackpad");
    expect(pinch4.kind === "zoom" && pinch4.factor).toBeCloseTo(Math.exp(4 * 0.0125), 10);

    const pinch10 = wheelIntent(ctrlWheel(-10));
    expect(pinch10.kind === "zoom" && pinch10.regime).toBe("trackpad");
    expect(pinch10.kind === "zoom" && pinch10.factor).toBeCloseTo(Math.exp(10 * 0.0125), 10);
  });
});
