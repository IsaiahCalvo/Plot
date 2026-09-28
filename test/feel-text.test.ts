import { describe, expect, it } from "vitest";
import { createDoubleTapTracker } from "../src/sheet/double-tap.ts";
import { searchCommands } from "../src/shell/command-registry.ts";
import { toolKeyHint } from "../src/shell/tool-labels.ts";
import { armTool } from "../src/shell/contracts.ts";

describe("double-tap tracker (Survey's doubleTapEditEntry)", () => {
  it("pairs two taps on the same thing, close in time and place", () => {
    const t = createDoubleTapTracker();
    expect(t.register({ key: "a", x: 10, y: 10, t: 0, pointerType: "mouse" }).isDoubleTap).toBe(false);
    expect(t.register({ key: "a", x: 13, y: 12, t: 200, pointerType: "mouse" })).toEqual({ isDoubleTap: true, key: "a" });
  });

  it("does not pair slow taps, far taps, or a tap on empty paper between", () => {
    const t = createDoubleTapTracker();
    t.register({ key: "a", x: 0, y: 0, t: 0 });
    expect(t.register({ key: "a", x: 0, y: 0, t: 400 }).isDoubleTap).toBe(false);
    expect(t.register({ key: "a", x: 20, y: 0, t: 500 }).isDoubleTap).toBe(false);
    t.register({ key: null, x: 20, y: 0, t: 600 });
    expect(t.register({ key: "a", x: 20, y: 0, t: 700 }).isDoubleTap).toBe(false);
  });

  it("gives a finger more room than a mouse, and a third tap starts over", () => {
    const t = createDoubleTapTracker();
    t.register({ key: "a", x: 0, y: 0, t: 0, pointerType: "touch" });
    expect(t.register({ key: "a", x: 10, y: 0, t: 100, pointerType: "touch" }).isDoubleTap).toBe(true);
    expect(t.register({ key: "a", x: 10, y: 0, t: 150, pointerType: "touch" }).isDoubleTap).toBe(false);
  });
});

describe("typed commands, AutoCAD style", () => {
  it("runs the exact letter or alias first", () => {
    armTool.provide(() => {});
    expect(searchCommands("ro")[0]?.id).toBe("tool:rotate");
    expect(searchCommands("co")[0]?.id).toBe("tool:copy");
    expect(searchCommands("sc")[0]?.id).toBe("tool:scale");
    expect(searchCommands("mi")[0]?.id).toBe("tool:mirror");
    expect(searchCommands("dim")[0]?.id).toBe("tool:dimension");
    expect(searchCommands("pl")[0]?.id).toBe("tool:polyline");
    expect(searchCommands("m")[0]?.id).toBe("tool:move");
    expect(searchCommands("t")[0]?.id).toBe("tool:text");
  });

  it("says the typed name in the tooltip, not Ctrl K", () => {
    expect(toolKeyHint("rotate")).toBe("RO");
    expect(toolKeyHint("line")).toBe("L");
  });
});
