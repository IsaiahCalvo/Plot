import { describe, expect, it } from "vitest";
import { createDoubleTapTracker } from "../src/sheet/double-tap.ts";
import { searchCommands } from "../src/shell/command-registry.ts";
import { toolKeyHint } from "../src/shell/tool-labels.ts";
import { armTool } from "../src/shell/contracts.ts";
import { readFieldLength } from "../src/document/field-math.ts";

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
    expect(toolKeyHint("rotate")).toBe("RO ↵");
    // One letter takes the tool at once, as in Survey (KAL-989).
    expect(toolKeyHint("line")).toBe("L");
  });
});

describe("right-panel number fields read feet-inches and math", () => {
  const eighth = 1 / 8 / 12; // 1/8" = 1'-0"
  const round = (n: number): number => Math.round(n * 10000) / 10000;
  const val = (text: string, scale: number | null = eighth): number | string => {
    const read = readFieldLength(text, scale);
    return read.ok ? round(read.value) : read.why;
  };
  it("keeps plain numbers as paper inches, with simple math", () => {
    expect(val("24.5")).toBe(24.5);
    expect(val("20+2")).toBe(22);
    expect(val("10*3")).toBe(30);
    expect(val("(4+2)*3")).toBe(18);
    expect(val("10 - 2.5")).toBe(7.5);
    expect(val("-3")).toBe(-3);
  });
  it("reads a tape length through the Drawing Scale", () => {
    expect(val("12'6\"")).toBe(round(150 * eighth));
    expect(val("12' 6 1/2\"")).toBe(round(150.5 * eighth));
    expect(val("12'-6\"")).toBe(round(150 * eighth));
    expect(val("2'")).toBe(round(24 * eighth));
    expect(val("2' - 1'")).toBe(round(12 * eighth));
    expect(val("12'6\"/2")).toBe(round(75 * eighth));
  });
  it("says plainly what it cannot read", () => {
    expect(val("abc")).toMatch(/can't read/);
    expect(val("2'", null)).toMatch(/no Drawing Scale/);
    expect(val("5/0")).toMatch(/divides by zero/);
    expect(val("")).toMatch(/Type a number/);
    expect(val("6\"", null)).toBe(6);
  });
});
