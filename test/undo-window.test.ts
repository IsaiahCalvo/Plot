import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** "You left it. Undo.": what closing Plot inside the 5 seconds must still send (KAL-1016, as Survey's KAL-1025). */
let page: EventTarget;
let mod: typeof import("../src/suite/undo-window.ts");

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  page = new EventTarget();
  vi.stubGlobal("window", page);
  mod = await import("../src/suite/undo-window.ts");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the wait behind an Undo", () => {
  it("sends once when the time is up, and never after Undo", () => {
    const kept = vi.fn();
    const undone = vi.fn();
    mod.afterUndoWindow(kept, 5000);
    const undo = mod.afterUndoWindow(undone, 5000);
    undo();
    vi.advanceTimersByTime(4999);
    expect(kept).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    page.dispatchEvent(new Event("pagehide"));
    vi.advanceTimersByTime(10_000);
    expect(kept).toHaveBeenCalledTimes(1);
    expect(undone).not.toHaveBeenCalled();
  });

  it("sends at once when Plot closes, with a request that outlives the page", () => {
    let asked: RequestInit | undefined;
    mod.afterUndoWindow(() => { asked = mod.leavingInit({ method: "DELETE" }); }, 5000);
    expect(mod.leavingInit({ method: "DELETE" })).toEqual({ method: "DELETE" });
    page.dispatchEvent(new Event("pagehide"));
    expect(asked).toEqual({ method: "DELETE", keepalive: true });
    expect(mod.leavingInit({ method: "POST", body: "x".repeat(70_000) })?.keepalive).toBeUndefined();
    page.dispatchEvent(new Event("pageshow"));
    expect(mod.leavingInit({ method: "DELETE" })).toEqual({ method: "DELETE" });
  });
});
