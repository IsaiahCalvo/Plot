import { describe, expect, it } from "vitest";
import { cloudOutline } from "../src/document/cloud.ts";
import { defaultStroke, parseShape, type Shape, type ShapeGeom } from "../src/document/shapes.ts";
import { applyVertexOp, vertexAnchor, vertexMidpoints, vertexSpec } from "../src/document/vertex-edit.ts";
import { gripIndex, handlesForShape } from "../src/sheet/handles.ts";
import { shapeBox } from "../src/document/shapes.ts";
import { boxPad, unpadBox } from "../src/sheet/grip-drag.ts";

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const shape = (geom: ShapeGeom): Shape => ({ id: "s1", layerId: "shapes", stroke: defaultStroke(), geom });
const polyline: ShapeGeom = { kind: "polyline", points: [p(0, 0), p(2, 0), p(2, 2)], closed: false };
const polygon: ShapeGeom = { kind: "polyline", points: [p(0, 0), p(2, 0), p(2, 2)], closed: true };

describe("vertex editing (draw.io's model)", () => {
  it("moves one vertex and leaves the rest", () => {
    const next = applyVertexOp(polyline, { op: "move", index: 1, point: p(3, 1) });
    expect(next.kind === "polyline" && next.points).toEqual([p(0, 0), p(3, 1), p(2, 2)]);
  });

  it("offers a ghost on every side: open runs have n-1, closed rings n", () => {
    expect(vertexMidpoints(vertexSpec(polyline)!).map((m) => m.point)).toEqual([p(1, 0), p(2, 1)]);
    expect(vertexMidpoints(vertexSpec(polygon)!)).toHaveLength(3);
    expect(vertexMidpoints(vertexSpec(polygon)!)[2]!.point).toEqual(p(1, 1));
  });

  it("adds a vertex after the side's first end", () => {
    const next = applyVertexOp(polygon, { op: "insert", after: 2, point: p(1, 1.5) });
    expect(next.kind === "polyline" && next.points).toEqual([p(0, 0), p(2, 0), p(2, 2), p(1, 1.5)]);
  });

  it("removes a vertex but never below the minimum", () => {
    const next = applyVertexOp(polyline, { op: "remove", index: 1 });
    expect(next.kind === "polyline" && next.points).toEqual([p(0, 0), p(2, 2)]);
    expect(() => applyVertexOp(next, { op: "remove", index: 0 })).toThrow(/ends/);
    expect(() => applyVertexOp(polygon, { op: "remove", index: 0 })).toThrow(/at least 3/);
  });

  it("gives a Zone the same grips and keeps it closed at three", () => {
    const zone: ShapeGeom = { kind: "zone", name: "Lobby", points: [p(0, 0), p(4, 0), p(4, 3), p(0, 3)] };
    const next = applyVertexOp(zone, { op: "remove", index: 3 });
    expect(next.kind === "zone" && next.points).toHaveLength(3);
    expect(next.kind === "zone" && next.name).toBe("Lobby");
    expect(() => applyVertexOp(next, { op: "remove", index: 0 })).toThrow();
  });

  it("turns a box Cloud into a ring Cloud on its first corner drag, and it survives a save", () => {
    const cloud: ShapeGeom = { kind: "cloud", a: p(0, 0), b: p(3, 2) };
    expect(vertexSpec(cloud)!.points).toEqual([p(0, 0), p(3, 0), p(3, 2), p(0, 2)]);
    const moved = applyVertexOp(cloud, { op: "move", index: 2, point: p(4, 3) });
    expect(moved.kind === "cloud" && moved.points).toEqual([p(0, 0), p(3, 0), p(4, 3), p(0, 2)]);
    expect(moved.kind === "cloud" && moved.b).toEqual(p(4, 3));
    const again = parseShape(JSON.parse(JSON.stringify(shape(moved))));
    expect(again.geom).toEqual(moved);
    // The scallops bulge outward whichever way the ring runs.
    const ring = moved.kind === "cloud" ? moved.points! : [];
    const cw = cloudOutline(p(0, 0), p(0, 0), ring);
    const ccw = cloudOutline(p(0, 0), p(0, 0), [...ring].reverse());
    const minY = (pts: { yIn: number }[]) => Math.min(...pts.map((q) => q.yIn));
    expect(minY(cw)).toBeLessThan(0);
    expect(minY(ccw)).toBeLessThan(0);
  });

  it("moves a Line end, a Callout tip and a Dimension end, and drops that end's tie", () => {
    const line: ShapeGeom = { kind: "line", a: p(0, 0), b: p(1, 0), mid: null };
    expect(applyVertexOp(line, { op: "move", index: 1, point: p(2, 2) })).toMatchObject({ a: p(0, 0), b: p(2, 2) });
    // draw.io's waypoints: the first vertex a Line takes is its bend point,
    // a second makes it a Polyline, and taking the bend away straightens it.
    const bent = applyVertexOp(line, { op: "insert", after: 0, point: p(1, 1) });
    expect(bent).toMatchObject({ kind: "line", a: p(0, 0), mid: p(1, 1), b: p(1, 0) });
    expect(applyVertexOp(bent, { op: "insert", after: 1, point: p(1, 0.5) })).toEqual({ kind: "polyline", points: [p(0, 0), p(1, 1), p(1, 0.5), p(1, 0)], closed: false });
    expect(applyVertexOp(bent, { op: "remove", index: 1 })).toMatchObject({ kind: "line", mid: null });
    const arrow = { kind: "arrow", a: p(0, 0), b: p(2, 0), mid: p(1, 1), heads: { start: false, end: true, sizeIn: 0.1 } } as ShapeGeom;
    expect(() => applyVertexOp(arrow, { op: "insert", after: 0, point: p(0.5, 0.5) })).toThrow();
    const callout: ShapeGeom = { kind: "callout", tip: p(0, 0), origin: p(1, 1), widthIn: 1, heightIn: 0.5, text: "x" };
    expect(applyVertexOp(callout, { op: "move", index: 0, point: p(-1, -1) })).toMatchObject({ tip: p(-1, -1), origin: p(1, 1) });
    const link = { kind: "shape" as const, shapeId: "w", end: "a" } as never;
    const dim = { kind: "dimension", a: p(0, 0), b: p(4, 0), angleRad: null, offsetIn: 0.5, textPt: 9, ends: "tick", roundIn: 1, aLink: link, bLink: link } as unknown as ShapeGeom;
    const next = applyVertexOp(dim, { op: "move", index: 1, point: p(5, 0) }) as { aLink: unknown; bLink: unknown };
    expect(next.aLink).toBe(link);
    expect(next.bLink).toBeNull();
  });

  it("measures Shift steps from the vertex before, or after for the first of a run", () => {
    expect(vertexAnchor(vertexSpec(polyline)!, 0)).toEqual(p(2, 0));
    expect(vertexAnchor(vertexSpec(polyline)!, 2)).toEqual(p(2, 0));
    expect(vertexAnchor(vertexSpec(polygon)!, 0)).toEqual(p(2, 2));
  });
});

describe("vertex grips on screen", () => {
  it("shows vertex grips and ghosts on a picked polyline, and the box only in box mode", () => {
    const s = shape(polygon);
    const grips = handlesForShape({ shape: s, box: shapeBox(s), zoom: 1 });
    expect(grips.filter((h) => h.shape === "vertex").map((h) => h.id)).toEqual(["v0", "v1", "v2"]);
    expect(grips.filter((h) => h.shape === "ghost").map((h) => h.id)).toEqual(["m0", "m1", "m2"]);
    expect(grips.some((h) => h.id === "tl")).toBe(false);
    const box = handlesForShape({ shape: s, box: shapeBox(s), zoom: 1, boxMode: true });
    expect(box.some((h) => h.shape === "vertex")).toBe(false);
    expect(box.some((h) => h.id === "tl")).toBe(true);
  });

  it("reads the index off a grip id", () => {
    expect(gripIndex("v12", "v")).toBe(12);
    expect(gripIndex("m3", "m")).toBe(3);
    expect(gripIndex("mt", "m")).toBeNull();
    expect(gripIndex("mtr", "m")).toBeNull();
    expect(gripIndex("v3", "m")).toBeNull();
  });
});

describe("a box resize does not jump", () => {
  it("takes the stroke pad back off, so resizing to the same box changes nothing", () => {
    const rect = shape({ kind: "rectangle", a: p(1, 1), b: p(3, 2) });
    const padded = shapeBox(rect);
    const target = unpadBox(padded, boxPad(rect));
    expect(target.xIn).toBeCloseTo(1, 10);
    expect(target.yIn).toBeCloseTo(1, 10);
    expect(target.widthIn).toBeCloseTo(2, 10);
    expect(target.heightIn).toBeCloseTo(1, 10);
  });
});
