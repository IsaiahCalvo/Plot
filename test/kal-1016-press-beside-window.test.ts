import { afterEach, describe, expect, it, vi } from "vitest";
import { keepModalFocus } from "../src/shell/modal-trap.ts";

// A right-click on the dark cover beside a window gave the keys to the page, and Escape no longer shut the window (KAL-1016).
class FakeElement {
  readonly inside: "window" | "button" | null;
  constructor(inside: "window" | "button" | null) {
    this.inside = inside;
  }
  closest(selector: string): FakeElement | null {
    if (selector === '[aria-modal="true"]') return this.inside === "window" ? this : null;
    return this.inside === "button" ? this : null;
  }
}

const press = (on: FakeElement, focus: FakeElement | null) => {
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("document", { activeElement: focus });
  const preventDefault = vi.fn();
  keepModalFocus({ target: on, preventDefault } as unknown as MouseEvent);
  return preventDefault.mock.calls.length > 0;
};

describe("a press beside an open window", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves the keys with the window", () => {
    expect(press(new FakeElement(null), new FakeElement("window"))).toBe(true);
  });

  it("lets the window's own controls, and a button of a menu over it, take them", () => {
    expect(press(new FakeElement("window"), new FakeElement("window"))).toBe(false);
    expect(press(new FakeElement("button"), new FakeElement("window"))).toBe(false);
  });

  it("does nothing with no window open", () => {
    expect(press(new FakeElement(null), new FakeElement(null))).toBe(false);
    expect(press(new FakeElement(null), null)).toBe(false);
  });
});
