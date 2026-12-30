import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SECOND_TRY_MS, bindLoadAgain } from "../src/shell/load-again.ts";

/** Plot's tests have no page, so a small stand-in answers the few things the module asks one. */
class FakeElement {
  isConnected = true;
  readonly name: string;
  readonly shut: boolean;
  disabled: boolean;
  constructor(name: string, shut = false, disabled = false) {
    this.name = name;
    this.shut = shut;
    this.disabled = disabled;
  }
  closest(): FakeElement | null { return this.shut ? this : null; }
  click(): void { pressed.push(this.name); page.activeElement = this; }
  focus(): void { page.activeElement = this; }
}
let pressed: string[] = [];
const page = { body: null, activeElement: null as FakeElement | null, boxes: [] as FakeElement[], asked: "", querySelectorAll(selector: string) { this.asked = selector; return this.boxes; } };

describe("a box that did not load, when the signal comes back (KAL-1018)", () => {
  const signal = new EventTarget();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("HTMLElement", FakeElement);
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", Object.assign(signal, { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it("presses its own Try again, once more after a moment, and gives the caret back", () => {
    bindLoadAgain();
    const field = new FakeElement("field");
    page.activeElement = field;
    page.boxes = [new FakeElement("access"), new FakeElement("hidden", true), new FakeElement("busy", false, true)];
    signal.dispatchEvent(new Event("online"));
    expect(pressed).toEqual(["access"]);
    expect(page.activeElement).toBe(field);
    vi.advanceTimersByTime(SECOND_TRY_MS * 5);
    expect(pressed).toEqual(["access", "access"]);
    // A send is the person's own press.
    expect(page.asked).not.toContain("invite");

    page.boxes = [];
    signal.dispatchEvent(new Event("online"));
    vi.advanceTimersByTime(SECOND_TRY_MS);
    expect(pressed).toHaveLength(2);
  });
});
