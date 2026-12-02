import { describe, expect, it } from "vitest";
import { createWheelRegimeLock, wheelIntent, zoomKeyHeld, type WheelLike } from "../src/sheet/wheel.ts";

// Tester #615 (Nov 30): on a fine-wheel mouse each Ctrl + wheel click arrived as a run
// of small ticks, took the pinch rate, and zoomed 4.5x a click (19% to 3000% in four).
const tick = (deltaY: number, keys: Partial<WheelLike> = { ctrlKey: true }): WheelLike => ({
  deltaX: 0,
  deltaY,
  deltaMode: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...keys,
});

const zoomOver = (ticks: WheelLike[], held: boolean): number => {
  let t = 0;
  const lock = createWheelRegimeLock(() => t, (event) => zoomKeyHeld(event, held));
  let zoom = 1;
  for (const event of ticks) {
    const intent = wheelIntent(event, 800, lock(event, 800));
    if (intent.kind === "zoom") zoom *= intent.factor;
    t += 10;
  }
  return zoom;
};

describe("tester #615: a held Ctrl or Cmd wheel zooms at the wheel rate", () => {
  it("one mouse click sent as ten 12 px ticks zooms about one notch, not 4.5x", () => {
    const click = Array.from({ length: 10 }, () => tick(-12));
    const held = zoomOver(click, true);
    expect(held).toBeGreaterThan(1.1);
    expect(held).toBeLessThan(1.3);
  });

  it("a pinch (ctrlKey with no key held) keeps Survey's pinch rate", () => {
    const pinch = Array.from({ length: 10 }, () => tick(-12));
    expect(zoomOver(pinch, false)).toBeGreaterThan(4);
  });

  it("Cmd + wheel is never a pinch", () => {
    expect(zoomKeyHeld({ ctrlKey: false, metaKey: true }, false)).toBe(true);
    const click = Array.from({ length: 10 }, () => tick(-12, { metaKey: true }));
    expect(zoomOver(click, false)).toBeLessThan(1.3);
  });

  it("four clicks from a fit view stay well under the 3000% cap", () => {
    const fourClicks = Array.from({ length: 40 }, () => tick(-12));
    expect(0.19 * zoomOver(fourClicks, true)).toBeLessThan(0.5);
  });
});
