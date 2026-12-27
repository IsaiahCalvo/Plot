import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { swallowRestOfPress } from "../src/sheet/swallow-press.ts";

describe("the rest of a press that already did its work", () => {
  let win: EventTarget & { setTimeout: typeof setTimeout };
  const send = (type: string): boolean => win.dispatchEvent(new Event(type, { cancelable: true }));
  beforeEach(() => {
    vi.useFakeTimers();
    win = Object.assign(new EventTarget(), { setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args) }) as never;
    vi.stubGlobal("window", win);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("takes the release and the click that follows it", () => {
    swallowRestOfPress();
    expect(send("pointerup")).toBe(false);
    expect(send("click")).toBe(false);
  });

  it("lets the next real click through when the press sent no click of its own", () => {
    swallowRestOfPress();
    send("pointerup");
    vi.advanceTimersByTime(100);
    expect(send("pointerup")).toBe(true);
    expect(send("click")).toBe(true);
  });

  it("lets go when the press is cancelled", () => {
    swallowRestOfPress();
    send("pointercancel");
    expect(send("click")).toBe(true);
  });
});
