import { describe, expect, it } from "vitest";
import { parseTypedPoint } from "../src/sheet/canvas-feedback.ts";

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe("typed points, as AutoCAD's Dynamic Input reads a next point", () => {
  it("reads x,y and @x,y as relative, in paper inches with no Drawing Scale", () => {
    expect(parseTypedPoint("3,4", null)).toEqual({ kind: "relative", dx: 3, dy: 4 });
    expect(parseTypedPoint("@3,-4", null)).toEqual({ kind: "relative", dx: 3, dy: -4 });
    expect(parseTypedPoint("0,2.5", null)).toEqual({ kind: "relative", dx: 0, dy: 2.5 });
  });

  it("reads distance<angle and @distance<angle as polar, counterclockwise; a minus angle runs clockwise", () => {
    const p = parseTypedPoint("@2<90", null);
    expect(p?.kind === "relative" && close(p.dx, 0) && close(p.dy, 2)).toBe(true);
    const a = parseTypedPoint("1<315", null);
    const b = parseTypedPoint("1<-45", null);
    expect(a?.kind === "relative" && b?.kind === "relative" && close(a.dx, b.dx) && close(a.dy, b.dy)).toBe(true);
  });

  it("reads each part the way the tape does on a scaled Sheet: a bare number is feet", () => {
    // 1/4" = 1'-0": a paper inch is 48 world inches.
    const scale = 1 / 48;
    const p = parseTypedPoint("10,6'6\"", scale);
    expect(p?.kind === "relative" && close(p.dx, 120 * scale) && close(p.dy, 78 * scale)).toBe(true);
    const q = parseTypedPoint("@12'<180", scale);
    expect(q?.kind === "relative" && close(q.dx, -144 * scale) && close(q.dy, 0)).toBe(true);
  });

  it("knows # asks for an absolute point, and turns down what is not a point", () => {
    expect(parseTypedPoint("#3,4", null)).toEqual({ kind: "absolute" });
    expect(parseTypedPoint("3", null)).toBeNull();
    expect(parseTypedPoint("3,4,5", null)).toBeNull();
    expect(parseTypedPoint("a,b", null)).toBeNull();
    expect(parseTypedPoint("2<x", null)).toBeNull();
  });
});
