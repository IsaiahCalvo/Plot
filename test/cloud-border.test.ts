import { describe, expect, it } from "vitest";
import { canCloud, cloudBorderPaths } from "../src/document/cloud-border.ts";
import { shapePrintPaths } from "../src/document/print-shape-geometry.ts";
import { calloutAnchor, calloutKnee, defaultStroke, geomSegments, parseShape, type CalloutGeom, type Shape } from "../src/document/shapes.ts";
import { applyVertexOp, vertexSpec } from "../src/document/vertex-edit.ts";

const shape = (geom: Shape["geom"], border?: "cloud"): Shape => ({ id: "s", layerId: "layer-shapes", stroke: defaultStroke(), geom, ...(border ? { border } : {}) });
const rect = shape({ kind: "rectangle", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 3 } }, "cloud");
const poly = shape({ kind: "polyline", closed: true, points: [{ xIn: 1, yIn: 1 }, { xIn: 4, yIn: 1.3 }, { xIn: 2.8, yIn: 2 }, { xIn: 3.6, yIn: 3.2 }, { xIn: 1.2, yIn: 2.8 }] }, "cloud");
const circle = shape({ kind: "circle", cx: 3, cy: 3, r: 1, construction: "radius" }, "cloud");

/** Every point of every scallop, in inches. */
const allPoints = (s: Shape) => cloudBorderPaths(s).flatMap((sub) => [sub.start, ...sub.segments.flatMap((seg) => [seg.c1, seg.c2, seg.to])]);

describe("cloud border (Survey's engine)", () => {
  it("takes rectangles, closed shapes and circles, nothing open", () => {
    expect(canCloud(rect)).toBe(true);
    expect(canCloud(poly)).toBe(true);
    expect(canCloud(circle)).toBe(true);
    expect(canCloud(shape({ kind: "polyline", closed: false, points: [{ xIn: 0, yIn: 0 }, { xIn: 1, yIn: 1 }] }))).toBe(false);
    expect(canCloud(shape({ kind: "line", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 1 }, mid: null }))).toBe(false);
  });

  it("scallops a rectangle all round, bulging out past its sides and never far", () => {
    const pts = allPoints(rect);
    expect(cloudBorderPaths(rect).length).toBeGreaterThan(20);
    expect(pts.every((p) => Number.isFinite(p.xIn) && Number.isFinite(p.yIn))).toBe(true);
    const xs = pts.map((p) => p.xIn);
    const ys = pts.map((p) => p.yIn);
    expect(Math.min(...xs)).toBeLessThan(1);
    expect(Math.max(...xs)).toBeGreaterThan(4);
    expect(Math.min(...xs)).toBeGreaterThan(0.75);
    expect(Math.max(...ys)).toBeLessThan(3.25);
  });

  it("follows an inward corner on a polygon and rounds a circle", () => {
    expect(cloudBorderPaths(poly).length).toBeGreaterThan(10);
    const pts = allPoints(circle);
    const far = Math.max(...pts.map((p) => Math.hypot(p.xIn - 3, p.yIn - 3)));
    const near = Math.min(...cloudBorderPaths(circle).map((sub) => Math.hypot(sub.start.xIn - 3, sub.start.yIn - 3)));
    expect(far).toBeGreaterThan(1);
    expect(far).toBeLessThan(1.2);
    expect(near).toBeGreaterThan(0.8);
  });

  it("prints the same scallops as cubic strokes, and saves the border in the file", () => {
    const paths = shapePrintPaths(rect);
    expect(paths.length).toBe(cloudBorderPaths(rect).length);
    expect(paths.every((p) => p.segments.every((s) => s.kind === "C"))).toBe(true);
    expect(parseShape(JSON.parse(JSON.stringify(rect))).border).toBe("cloud");
    expect(parseShape({ ...JSON.parse(JSON.stringify(rect)), border: "zigzag" }).border).toBeUndefined();
  });
});

describe("callout bend point (Survey's knee)", () => {
  const base: CalloutGeom = { kind: "callout", tip: { xIn: 1, yIn: 4 }, origin: { xIn: 3, yIn: 1 }, widthIn: 1.5, heightIn: 0.5, text: "SEE NOTE" };

  it("bends the leader through the knee and leaves the box on the edge nearest the knee", () => {
    const geom: CalloutGeom = { ...base, knee: { xIn: 3.6, yIn: 3 } };
    expect(calloutKnee(geom)).toEqual({ xIn: 3.6, yIn: 3 });
    expect(calloutAnchor(geom)).toEqual({ xIn: 3.6, yIn: 1.5 });
    expect(geomSegments(geom)).toContainEqual([{ xIn: 1, yIn: 4 }, { xIn: 3.6, yIn: 3 }]);
  });

  it("draws straight when the knee sits inside the box or on the tip", () => {
    expect(calloutKnee({ ...base, knee: { xIn: 3.5, yIn: 1.2 } })).toBeNull();
    expect(calloutKnee({ ...base, knee: { xIn: 1.01, yIn: 4 } })).toBeNull();
    expect(calloutAnchor({ ...base, knee: { xIn: 3.5, yIn: 1.2 } })).toEqual(calloutAnchor(base));
  });

  it("adds, moves and takes away the knee as a vertex; the box end has no grip", () => {
    const spec = vertexSpec(base)!;
    expect(spec.points.length).toBe(2);
    expect(spec.fixedLast).toBe(true);
    const bent = applyVertexOp(base, { op: "insert", after: 0, point: { xIn: 2, yIn: 3 } }) as CalloutGeom;
    expect(bent.knee).toEqual({ xIn: 2, yIn: 3 });
    expect(vertexSpec(bent)!.canInsert).toBe(false);
    const moved = applyVertexOp(bent, { op: "move", index: 1, point: { xIn: 2.5, yIn: 3.5 } }) as CalloutGeom;
    expect(moved.knee).toEqual({ xIn: 2.5, yIn: 3.5 });
    const straight = applyVertexOp(moved, { op: "remove", index: 1 }) as CalloutGeom;
    expect(straight.knee).toBeUndefined();
    expect(() => applyVertexOp(straight, { op: "remove", index: 0 })).toThrow();
  });
});
