// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// Source: crates/geom/src/region.rs tests (v0.6.2), one for one.
import { describe, expect, it } from "vitest";
import type { Point } from "../src/document/geom.ts";
import { boundaryAt, enclosingLoop, interiorPoint, MAX_ISLANDS, outline, pointInPolygon, shoelace } from "../src/document/hatch-region.ts";

const V = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const square = (x0: number, y0: number, s: number): Point[] => [V(x0, y0), V(x0 + s, y0), V(x0 + s, y0 + s), V(x0, y0 + s), V(x0, y0)];
const linesOf = (poly: Point[]): Point[][] => poly.slice(0, -1).map((p, i) => [p, poly[i + 1]!]);
const close = (a: number, b: number, tol = 1e-9): boolean => Math.abs(a - b) < tol;

describe("hatch region (cadcraft region.rs)", () => {
  it("finds the square around a point", () => {
    const l = enclosingLoop([square(0, 0, 10)], V(5, 5), 1e-9)!;
    expect(close(shoelace(l), 100)).toBe(true);
  });

  it("keeps distinct vertices at large coordinates", () => {
    const origin = 1e12;
    const picked = V(origin + 50, origin + 50);
    const found = enclosingLoop([square(origin, origin, 100)], picked, 1e-9)!;
    expect(found).toHaveLength(4);
    expect(close(shoelace(found), 10_000, 1e-5)).toBe(true);
    const result = boundaryAt([square(origin, origin, 100)], picked, 1e-9)!;
    expect(result.outer).toHaveLength(4);
    expect(result.islands).toEqual([]);
  });

  it("makes faces where lines cross: a square cut by a diagonal gives a triangle", () => {
    const l = enclosingLoop([square(0, 0, 10), [V(0, 0), V(10, 10)]], V(7, 2), 1e-9)!;
    expect(close(shoelace(l), 50)).toBe(true);
  });

  it("closes four separate lines that overshoot each other", () => {
    const polys = [[V(-1, 0), V(11, 0)], [V(10, -1), V(10, 6)], [V(11, 5), V(-1, 5)], [V(0, 6), V(0, -1)]];
    expect(close(shoelace(enclosingLoop(polys, V(3, 3), 1e-9)!), 50)).toBe(true);
  });

  it("finds no boundary in an open shape", () => {
    expect(enclosingLoop([[V(0, 0), V(10, 0), V(10, 10)]], V(5, 2), 1e-9)).toBeNull();
    expect(enclosingLoop([], V(0, 0), 1e-9)).toBeNull();
  });

  it("takes the innermost of nested loops", () => {
    const polys = [square(0, 0, 10), square(2, 2, 2)];
    expect(close(shoelace(enclosingLoop(polys, V(3, 3), 1e-9)!), 4)).toBe(true);
    expect(close(shoelace(enclosingLoop(polys, V(8, 8), 1e-9)!), 100)).toBe(true);
  });

  it("reads a square of four separate lines as an island", () => {
    const polys = [square(0, 0, 20), ...linesOf(square(5, 5, 5))];
    const b = boundaryAt(polys, V(2, 2), 1e-9)!;
    expect(close(shoelace(b.outer), 400)).toBe(true);
    expect(b.islands).toHaveLength(1);
    expect(close(shoelace(b.islands[0]!.outline), 25)).toBe(true);
    expect(b.islands[0]!.outline).toHaveLength(4);
    expect(b.islands[0]!.sources).toEqual([1, 2, 3, 4]);
    const b2 = boundaryAt([square(0, 0, 20), square(5, 5, 5)], V(2, 2), 1e-9)!;
    expect(b2.islands).toHaveLength(1);
    expect(b2.islands[0]!.sources).toEqual([1]);
    const inner = boundaryAt(polys, V(7, 7), 1e-9)!;
    expect(close(shoelace(inner.outer), 25)).toBe(true);
    expect(inner.islands).toEqual([]);
  });

  it("ignores dangling ends and inner edges in an island's outline", () => {
    const polys = [square(0, 0, 20), ...linesOf(square(5, 5, 5)), [V(10, 10), V(13, 12)], [V(5, 5), V(10, 10)]];
    const b = boundaryAt(polys, V(2, 2), 1e-9)!;
    expect(b.islands).toHaveLength(1);
    expect(close(shoelace(b.islands[0]!.outline), 25)).toBe(true);
    expect(b.islands[0]!.sources).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("does not take open curves or shapes touching the boundary as islands", () => {
    const polys = [square(0, 0, 20), [V(5, 10), V(5, 5), V(10, 5), V(10, 10)], [V(20, 15), V(15, 15), V(15, 20)]];
    const b = boundaryAt(polys, V(2, 2), 1e-9)!;
    expect(b.islands).toEqual([]);
    expect(close(shoelace(b.outer), 375)).toBe(true);
  });

  it("finds nested islands and leaves out curves outside", () => {
    const polys = [square(0, 0, 20), ...linesOf(square(4, 4, 10)), ...linesOf(square(6, 6, 2)), ...linesOf(square(30, 0, 5))];
    const b = boundaryAt(polys, V(2, 2), 1e-9)!;
    const areas = b.islands.map((i) => shoelace(i.outline)).sort((l, r) => l - r);
    expect(areas).toHaveLength(2);
    expect(close(areas[0]!, 4) && close(areas[1]!, 100)).toBe(true);
    const mid = boundaryAt(polys, V(5, 5), 1e-9)!;
    expect(close(shoelace(mid.outer), 100)).toBe(true);
    expect(mid.islands).toHaveLength(1);
  });

  it("survives hostile input", () => {
    const polys = [square(0, 0, 20), [V(NaN, 0), V(Infinity, 1), V(5, 5)], [V(3, 3), V(3, 3), V(3, 3)], ...linesOf(square(5, 5, 5))];
    expect(boundaryAt(polys, V(2, 2), 1e-9)!.islands).toHaveLength(1);
    expect(boundaryAt(polys, V(NaN, 2), 1e-9)).toBeNull();
    const many = [square(-1, -1, 200)];
    for (let i = 0; i < 80; i += 1) for (let j = 0; j < 80; j += 1) many.push(square(i * 2, j * 2, 1));
    expect(boundaryAt(many, V(-0.5, -0.5), 1e-9)!.islands.length).toBeLessThanOrEqual(MAX_ISLANDS);
    // 6,400 squares: about a second alone, more when the machine is busy.
  }, 60_000);

  it("names the curves of the outer loop, outlines groups, and finds an inside point", () => {
    const polys = [square(0, 0, 10), [V(0, 0), V(10, 10)], [V(30, 0), V(40, 0)]];
    expect(boundaryAt(polys, V(7, 2), 1e-9)!.outerSources).toEqual([0, 1]);
    expect(close(shoelace(outline(linesOf(square(5, 5, 5)), 1e-9, 0)!), 25)).toBe(true);
    expect(outline([[V(0, 0), V(1, 0), V(1, 1)]], 1e-9, 0)).toBeNull();
    expect(outline([square(0, 0, 1), square(5, 5, 1)], 1e-9, 0)).toBeNull();
    const lShape = [V(0, 0), V(10, 0), V(10, 1), V(1, 1), V(1, 10), V(0, 10)];
    expect(pointInPolygon(lShape, interiorPoint(lShape)!)).toBe(true);
    const rev = [...lShape].reverse();
    expect(pointInPolygon(rev, interiorPoint(rev)!)).toBe(true);
    expect(interiorPoint([V(0, 0), V(1, 0)])).toBeNull();
    expect(interiorPoint([V(NaN, 0), V(NaN, 0), V(NaN, 0), V(NaN, 0)])).toBeNull();
  });

  it("closes small gaps within the gap tolerance only", () => {
    const polys = [[V(0, 0), V(9.5, 0)], [V(10, 0), V(10, 10)], [V(10, 10), V(0, 10)], [V(0, 10), V(0, 0.5)]];
    const p = V(5, 5);
    expect(enclosingLoop(polys, p, 1e-9)).toBeNull();
    expect(enclosingLoop(polys, p, 1e-9, 0.25)).toBeNull();
    expect(close(shoelace(enclosingLoop(polys, p, 1e-9, 0.6)!), 100)).toBe(true);
    expect(boundaryAt(polys, p, 1e-9, 0.6)!.outerSources).toEqual([0, 1, 2, 3]);
    expect(outline(polys, 1e-9, 0.6)).not.toBeNull();
    expect(enclosingLoop(polys, p, 1e-9, NaN)).toBeNull();
    expect(enclosingLoop(polys, p, 1e-9, Infinity)).toBeNull();
  });
});
