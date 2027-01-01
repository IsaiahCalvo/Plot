import { describe, expect, it } from "vitest";
import { drawCircleOn, drawPolygonOn, drawRectangleOn } from "../src/document/draw.ts";
import { dragInkShape, inkMark, inkMarkGeom, inkShape, type InkMark } from "../src/document/ink-shape.ts";
import { applyAction, createProject } from "../src/document/model.ts";
import { shapeBox, type Point } from "../src/document/shapes.ts";

/** Hold to shape (KAL-1062): a rough stroke reads as the shape it looks like, with Survey's reader, and comes out in Plot's inches. */

let seed = 7;
const jitter = (): number => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
};
const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const shaky = (points: Point[], by: number): Point[] => points.map((p) => P(p.xIn + jitter() * by, p.yIn + jitter() * by));
const run = (a: Point, b: Point, steps = 20): Point[] => Array.from({ length: steps }, (_, i) => P(a.xIn + ((b.xIn - a.xIn) * i) / steps, a.yIn + ((b.yIn - a.yIn) * i) / steps));
const box = (x: number, y: number, w: number, h: number, turnDeg = 0, overshoot = 0): Point[] => {
  const c = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h), P(x + overshoot, y)];
  const points = [0, 1, 2, 3].flatMap((i) => run(c[i]!, c[i + 1]!));
  points.push(c[4]!);
  const r = (turnDeg * Math.PI) / 180;
  return points.map((p) => P(p.xIn * Math.cos(r) - p.yIn * Math.sin(r), p.xIn * Math.sin(r) + p.yIn * Math.cos(r)));
};
const ring = (cx: number, cy: number, rx: number, ry: number, sweep = 1): Point[] =>
  Array.from({ length: 80 }, (_, i) => {
    const t = (i / 79) * 2 * Math.PI * sweep;
    return P(cx + rx * Math.cos(t), cy + ry * Math.sin(t));
  });

const corners = (...points: Point[]): Point[] => [...points.flatMap((p, i) => run(p, points[(i + 1) % points.length]!)), points[0]!];
const read = (points: Point[], zoom = 1): InkMark | null => {
  const shape = inkShape(points, zoom);
  return shape ? inkMark(shape) : null;
};
const HEADS = { start: null, end: null } as never;

describe("Hold to shape", () => {
  it("reads a nearly straight stroke as a Line, set level when it is within a few degrees", () => {
    const line = read(shaky(run(P(1, 1), P(4, 1.1), 30), 0.03));
    expect(line?.kind).toBe("line");
    if (line?.kind === "line") expect(line.b.yIn).toBeCloseTo(line.a.yIn, 6);
    expect(read(shaky(run(P(1, 1), P(3, 3.05), 30), 0.03))?.kind).toBe("line");
  });

  it("reads a rough box as a Rectangle, square to the page or at its own turn", () => {
    const square = read(shaky(box(1, 1, 2, 1, 0, 0.2), 0.12));
    expect(square).toMatchObject({ kind: "rectangle", turnDeg: 0 });
    if (square?.kind === "rectangle") {
      expect(square.a.xIn).toBeCloseTo(1, 0);
      expect(Math.abs(square.b.xIn - square.a.xIn)).toBeGreaterThan(1.8);
    }
    const turned = read(shaky(box(1, 1, 2, 1, 20), 0.05));
    expect(turned?.kind).toBe("rectangle");
    if (turned?.kind === "rectangle") expect(Math.abs(turned.turnDeg - 20)).toBeLessThan(2);
  });

  it("reads a round loop as a circle, even one that doesn't quite close", () => {
    const circle = read(shaky(ring(2, 2, 0.8, 0.8, 0.93), 0.1));
    expect(circle?.kind).toBe("circle");
    if (circle?.kind === "circle") {
      expect(circle.r).toBeCloseTo(0.8, 1);
      expect(circle.center.xIn).toBeCloseTo(2, 1);
    }
  });

  it("reads an oval, a triangle, a six-sided figure and an arrow", () => {
    expect(read(shaky(ring(2, 2, 1.2, 0.6), 0.03))?.kind).toBe("ellipse");
    expect(read(shaky(corners(P(0, 0), P(2, 0), P(1, 1.7)), 0.03))).toMatchObject({ kind: "polygon", points: { length: 3 } });
    const six = Array.from({ length: 6 }, (_, i) => P(2 + 1.2 * Math.cos((i * Math.PI) / 3), 2 + 1.2 * Math.sin((i * Math.PI) / 3)));
    expect(read(shaky(corners(...six), 0.03))).toMatchObject({ kind: "polygon", points: { length: 6 } });
    const arrow = read(shaky([...run(P(1, 1), P(4, 1)), ...run(P(4, 1), P(3.6, 0.7), 8), ...run(P(3.6, 0.7), P(4, 1), 8), ...run(P(4, 1), P(3.6, 1.3), 8)], 0.02));
    expect(arrow?.kind).toBe("arrow");
    if (arrow?.kind === "arrow") expect(arrow.b.xIn).toBeCloseTo(4, 0);
  });

  it("leaves anything else as ink: an arc, a zigzag, a scribble, a dot", () => {
    expect(read(ring(2, 2, 1.5, 1.5, 0.3))).toBeNull();
    expect(read([P(0, 0), ...run(P(0, 0), P(1, 1)), ...run(P(1, 1), P(2, 0)), ...run(P(2, 0), P(3, 1)), ...run(P(3, 1), P(4, 0))])).toBeNull();
    expect(read(shaky(ring(2, 2, 0.8, 0.8, 2.6).map((p, i) => P(p.xIn + i * 0.01, p.yIn)), 0.3))).toBeNull();
    expect(read([P(1, 1), P(1.02, 1.01)])).toBeNull();
  });

  it("judges how small a shape may be by what the hand drew, so a small box reads when you zoom in", () => {
    const small = box(1, 1, 0.12, 0.08);
    expect(read(small, 1)).toBeNull();
    expect(read(small, 6)?.kind).toBe("rectangle");
  });

  it("drags a held shape: a Line stretches from its start, a box grows about its middle", () => {
    const line = inkShape(run(P(1, 1), P(3, 1)))!;
    expect(inkMark(dragInkShape(line, P(3, 1), P(3, 3)))).toMatchObject({ kind: "line", a: { xIn: 1, yIn: 1 } });
    const square = inkShape(box(1, 1, 2, 2))!;
    const grown = inkMark(dragInkShape(square, P(1, 1), P(0, 0)));
    expect(grown).toMatchObject({ kind: "rectangle", turnDeg: 0 });
    if (grown.kind === "rectangle") {
      expect(Math.abs(grown.b.xIn - grown.a.xIn)).toBeCloseTo(4, 1);
      expect((grown.a.xIn + grown.b.xIn) / 2).toBeCloseTo(2, 1);
    }
  });

  it("keeps what it showed: a turned oval, a turned box and a triangle land where the Pen drew them", () => {
    const project = applyAction({ document: createProject({ name: "Ink" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const sheet = project.sections.flatMap((section) => [...section.sheets])[0]!;
    const turnedRing = ring(0, 0, 1.4, 0.6).map((p) => P(4 + p.xIn * Math.cos(0.5) - p.yIn * Math.sin(0.5), 4 + p.xIn * Math.sin(0.5) + p.yIn * Math.cos(0.5)));
    for (const stroke of [turnedRing, box(5, 1, 2, 1, 25), corners(P(2, 2), P(4, 2), P(3, 3.7))]) {
      const mark = read(stroke)!;
      const drawn =
        mark.kind === "ellipse" ? drawCircleOn(sheet, { construction: "box", points: [mark.a, mark.b], turnDeg: mark.turnDeg })
        : mark.kind === "rectangle" ? drawRectangleOn(sheet, { a: mark.a, b: mark.b, turnDeg: mark.turnDeg })
        : mark.kind === "polygon" ? drawPolygonOn(sheet, { points: mark.points })
        : null;
      const kept = drawn!.shapes.at(-1)!;
      const was = shapeBox({ ...kept, turnDeg: undefined, geom: inkMarkGeom(mark, HEADS) });
      const now = shapeBox({ ...kept, turnDeg: undefined });
      for (const side of ["xIn", "yIn", "widthIn", "heightIn"] as const) expect(now[side]).toBeCloseTo(was[side], 3);
      expect(now.xIn).toBeCloseTo(Math.min(...stroke.map((p) => p.xIn)), 0);
    }
  });
});
