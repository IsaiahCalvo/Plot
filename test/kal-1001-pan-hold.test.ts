import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heldForPan, panEnds, panRests, panStarts } from "../src/sheet/pan-hold.ts";

/** A whole paint in the middle of a pan stopped the view under the hand (KAL-1001). */
describe("a paint that comes in the middle of a pan", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setTimeout });
  });
  afterEach(() => {
    panEnds(false);
    vi.runAllTimers();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("goes ahead at once when no pan is live", () => {
    const paint = vi.fn();
    expect(heldForPan(paint)).toBe(false);
    vi.runAllTimers();
    expect(paint).not.toHaveBeenCalled();
  });

  it("waits for the release, and runs once however many came", () => {
    const paint = vi.fn();
    panStarts();
    expect(heldForPan(paint)).toBe(true);
    expect(heldForPan(paint)).toBe(true);
    vi.runAllTimers();
    expect(paint).not.toHaveBeenCalled();
    panEnds(false);
    vi.runAllTimers();
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it("waits for the view to stop coasting", () => {
    const paint = vi.fn();
    panStarts();
    heldForPan(paint);
    panEnds(true);
    vi.runAllTimers();
    expect(paint).not.toHaveBeenCalled();
    panRests();
    vi.runAllTimers();
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it("lets a click that stops the coasting finish first", () => {
    const paint = vi.fn();
    panStarts();
    heldForPan(paint);
    panEnds(true);
    panRests(true);
    vi.advanceTimersByTime(200);
    expect(paint).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it("paints nothing extra when no paint was asked for", () => {
    panStarts();
    panEnds(false);
    expect(heldForPan(() => undefined)).toBe(false);
  });
});
