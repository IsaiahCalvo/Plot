import { describe, expect, it, vi } from "vitest";
import { enterFromAngle } from "../src/sheet/canvas-feedback.ts";

class Field extends EventTarget {
  focus = vi.fn();
  value: string;
  constructor(value: string) {
    super();
    this.value = value;
  }
}

class Key extends Event {
  key: string;
  constructor(type: string, init: { key: string; cancelable?: boolean }) {
    super(type, { cancelable: init.cancelable });
    this.key = init.key;
  }
}

describe("typing a length and an angle while drawing (KAL-972)", () => {
  function press(length: string): { fields: [Field, Field]; entered: number } {
    vi.stubGlobal("KeyboardEvent", Key);
    const angle = new Field("90");
    const distance = new Field(length);
    let entered = 0;
    distance.addEventListener("keydown", (event) => {
      if ((event as Key).key === "Enter") entered += 1;
    });
    try {
      enterFromAngle(angle as unknown as HTMLInputElement, distance as unknown as HTMLInputElement);
      const enter = new Key("keydown", { key: "Enter", cancelable: true });
      angle.dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(true);
      return { fields: [angle, distance], entered };
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it("Enter in the Angle field places the point the Distance field would", () => {
    expect(press("2").entered).toBe(1);
  });

  it("an angle with no length asks for the length first", () => {
    const run = press("");
    expect(run.entered).toBe(0);
    expect(run.fields[1].focus).toHaveBeenCalledOnce();
  });

  it("Tab from the plan goes to the running command's field, not to the Keynotes on the paper", async () => {
    const { installTabStart } = await import("../src/shell/tab-start.ts");
    const control = () => ({ tabIndex: 0, closest: () => null, getBoundingClientRect: () => ({ width: 90, height: 28 }), focus: vi.fn() });
    const field = control();
    const done = control();
    const stack = { querySelectorAll: (selector: string) => (selector.startsWith("[data-command-fields]") ? [field] : [field, done]) };
    const desk = { dataset: { tool: "line" } };
    const addEventListener = vi.fn();
    vi.stubGlobal("window", { addEventListener });
    vi.stubGlobal("HTMLInputElement", class {});
    vi.stubGlobal("getComputedStyle", () => ({ visibility: "visible" }));
    vi.stubGlobal("document", { querySelector: (selector: string) => (selector === "[data-command-stack]" ? stack : desk), addEventListener: vi.fn(), body: {} });
    try {
      installTabStart();
      const key = addEventListener.mock.calls.find(([name]) => name === "keydown")?.[1];
      const preventDefault = vi.fn();
      key({ key: "Tab", target: desk, preventDefault });
      expect(preventDefault).toHaveBeenCalledOnce();
      expect(field.focus).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
