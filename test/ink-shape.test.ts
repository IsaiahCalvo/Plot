import { describe, expect, it } from "vitest";
import { inkShape } from "../src/document/ink-shape.ts";
import type { Point } from "../src/document/shapes.ts";

/** Pen to shape (an idea from Xournal++'s shape recognizer): a rough stroke reads as the shape it looks like, or as none. */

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

describe("Pen to shape", () => {
  it("reads a nearly straight stroke as a Line, set level when it is within a few degrees", () => {
    const line = inkShape(shaky(run(P(1, 1), P(4, 1.1), 30), 0.03));
    expect(line?.kind).toBe("line");
    if (line?.kind === "line") expect(line.b.yIn).toBeCloseTo(line.a.yIn, 6);
    expect(inkShape(shaky(run(P(1, 1), P(3, 3.05), 30), 0.03))?.kind).toBe("line");
  });

  it("reads a rough box as a Rectangle, square to the page or at its own turn", () => {
    const square = inkShape(shaky(box(1, 1, 2, 1, 0, 0.2), 0.12));
    expect(square).toMatchObject({ kind: "rectangle", turnDeg: 0 });
    if (square?.kind === "rectangle") {
      expect(square.a.xIn).toBeCloseTo(1, 0);
      expect(square.b.xIn - square.a.xIn).toBeGreaterThan(1.8);
    }
    expect(inkShape(shaky(box(1, 1, 2, 1, 20), 0.05))).toMatchObject({ kind: "rectangle", turnDeg: 20 });
  });

  it("reads a round loop as a Circle, even one that doesn't quite close", () => {
    const circle = inkShape(shaky(ring(2, 2, 0.8, 0.8, 0.93), 0.1));
    expect(circle?.kind).toBe("circle");
    if (circle?.kind === "circle") {
      expect(circle.r).toBeCloseTo(0.8, 1);
      expect(circle.center.xIn).toBeCloseTo(2, 1);
    }
  });

  it("leaves anything else as ink: an oval, an arc, a triangle, a zigzag, a scribble, a dot", () => {
    expect(inkShape(shaky(ring(2, 2, 1.2, 0.6), 0.03))).toBeNull();
    expect(inkShape(ring(2, 2, 1.5, 1.5, 0.3))).toBeNull();
    expect(inkShape(shaky([...run(P(0, 0), P(2, 0)), ...run(P(2, 0), P(1, 1.7)), ...run(P(1, 1.7), P(0, 0)), P(0, 0)], 0.03))).toBeNull();
    expect(inkShape([P(0, 0), P(1, 1), P(2, 0), P(3, 1), P(4, 0)])).toBeNull();
    expect(inkShape(shaky(ring(2, 2, 0.8, 0.8, 2.6).map((p, i) => P(p.xIn + i * 0.01, p.yIn)), 0.3))).toBeNull();
    expect(inkShape([P(1, 1), P(1.02, 1.01)])).toBeNull();
  });
});
