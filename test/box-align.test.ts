import { describe, expect, it } from "vitest";
import { primaryShifts } from "../src/sheet/box-align.ts";

const a = { key: "a", x: 10, y: 0, w: 4, h: 2 };
const b = { key: "b", x: 0, y: 5, w: 2, h: 2 };
const c = { key: "c", x: 30, y: 9, w: 2, h: 4 };

describe("primaryShifts (Visio Align to the first pick)", () => {
  it("aligns to the primary, which never moves", () => {
    const left = primaryShifts([a, b, c], "left");
    expect(left.has("a")).toBe(false);
    expect(left.get("b")).toEqual({ dx: 10, dy: 0 });
    expect(left.get("c")).toEqual({ dx: -20, dy: 0 });
    expect(primaryShifts([a, b], "right").get("b")).toEqual({ dx: 12, dy: 0 });
    expect(primaryShifts([a, c], "middle").get("c")).toEqual({ dx: 0, dy: -10 });
    expect(primaryShifts([c, a], "bottom").get("a")).toEqual({ dx: 0, dy: 11 });
  });
  it("needs two to align and three to distribute", () => {
    expect(primaryShifts([a], "left").size).toBe(0);
    expect(primaryShifts([a, b], "spread-x").size).toBe(0);
  });
  it("distributes with the outer two fixed and equal gaps", () => {
    const s = primaryShifts([a, b, c], "spread-x");
    expect(s.has("b")).toBe(false);
    expect(s.has("c")).toBe(false);
    // span 0..32, sizes 8, gap 12: b ends at 2, a starts at 14.
    expect(s.get("a")).toEqual({ dx: 4, dy: 0 });
  });
  it("leaves boxes already in place out", () => {
    expect(primaryShifts([a, { ...b, x: 10 }], "left").size).toBe(0);
  });
});
