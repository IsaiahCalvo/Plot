import { describe, expect, it } from "vitest";
import { createWheelTail } from "../src/sheet/wheel-tail.ts";

/** KAL-1020: a Mac's trackpad goes on scrolling after the fingers lift. A fit pressed then must not be dragged away. */
describe("the rest of a trackpad swipe after Zoom to Fit", () => {
  /** Feeds one event every `gap` ms and says which ones were dropped. */
  function feed(tail: ReturnType<typeof createWheelTail>, sizes: readonly number[], from: number, gap = 16): boolean[] {
    return sizes.map((dy, i) => tail.drops({ dx: 0, dy, at: from + i * gap }));
  }
  const runningOut = Array.from({ length: 60 }, (_, i) => Math.max(1, Math.round(60 * 0.94 ** i)));

  it("drops none of a swipe when nothing was pressed", () => {
    expect(feed(createWheelTail(), runningOut, 1000).some(Boolean)).toBe(false);
  });

  it("drops all that is left of it after a press", () => {
    const tail = createWheelTail();
    feed(tail, runningOut.slice(0, 10), 1000);
    tail.press(1160);
    expect(feed(tail, runningOut.slice(10), 1165).every(Boolean)).toBe(true);
  });

  it("lets the first swipe after a rest through at once", () => {
    const tail = createWheelTail();
    feed(tail, runningOut.slice(0, 10), 1000);
    tail.press(1160);
    feed(tail, runningOut.slice(10), 1165);
    expect(feed(tail, [3, 8, 20], 2300)).toEqual([false, false, false]);
  });

  it("a press long after the last swipe drops nothing", () => {
    const tail = createWheelTail();
    feed(tail, runningOut, 1000);
    tail.press(4000);
    expect(tail.dropping).toBe(false);
    expect(feed(tail, [3, 8, 20], 4010)).toEqual([false, false, false]);
  });

  it("a turn the other way, or fingers that push again, take the page back", () => {
    for (const next of [[-5, -9], [14, 22, 34, 50]]) {
      const tail = createWheelTail();
      feed(tail, runningOut.slice(0, 30), 1000);
      tail.press(1480);
      expect(feed(tail, [9, 8], 1485)).toEqual([true, true]);
      expect(feed(tail, next, 1520).at(-1)).toBe(false);
    }
  });

  it("a mouse wheel rolled on and on is not held for long", () => {
    const tail = createWheelTail();
    feed(tail, [100, 100, 100], 1000, 60);
    tail.press(1130);
    expect(feed(tail, Array(8).fill(100), 1180, 60).slice(4)).toEqual([false, false, false, false]);
  });

  it("never lasts past three seconds", () => {
    const tail = createWheelTail();
    feed(tail, [5, 4], 1000);
    tail.press(1020);
    expect(feed(tail, Array.from({ length: 240 }, (_, i) => 3 - (i % 2)), 1030).at(-1)).toBe(false);
  });
});
