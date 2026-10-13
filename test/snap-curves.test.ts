// The resolve cases are ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors,
// MIT OR Apache-2.0: crates/engine/src/snap.rs tests center_quadrant_tangent, deferred_tangent_without_base,
// resolve_tangent_to_free_point, resolve_belt_tangent_between_circles, moved onto a B Sheet.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { snapPoint } from "../src/document/snap.ts";
import { resolveTangentLine, setSnapKindOn, setSnapKindsOff } from "../src/document/snap-curves.ts";
import type { Point } from "../src/document/geom.ts";
import { defaultStroke } from "../src/document/shapes.ts";
import { addDrawPoint, beginDragOut, commitDragOut, ensureDrawSession, resetDrawSession, resolveDrawPoint, setSnapping } from "../src/sheet/draw-ui.ts";

const P = (xIn: number, yIn: number): Point => ({ xIn, yIn });
const circleAt = (cx: number, cy: number, r: number): PlotAction => ({ type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(cx, cy), P(cx + r, cy)] });

function sheetOf(...actions: PlotAction[]) {
  let document = applyAction({ document: createProject({ name: "Snap Curves" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const action of actions) document = applyAction({ document, action });
  return findSheet(document, "B1")!;
}

const ring = () => sheetOf(circleAt(6, 4, 2));
const snap = (cursor: Point, extra: { from?: Point; deferTangent?: boolean } = {}) => snapPoint({ cursor, sheet: ring(), devices: [], zoom: 1, ...extra });
const lineDist = (c: Point, a: Point, b: Point) => Math.abs((b.xIn - a.xIn) * (c.yIn - a.yIn) - (b.yIn - a.yIn) * (c.xIn - a.xIn)) / Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);

afterEach(() => setSnapKindsOff([]));

describe("Quadrant and Tangent snaps", () => {
  it("snaps to a Circle's quadrant point", () => {
    const hit = snap(P(6.02, 6.05))!;
    expect(hit.kind).toBe("quadrant");
    expect(hit.point.xIn).toBeCloseTo(6);
    expect(hit.point.yIn).toBeCloseTo(6);
  });

  it("only offers an Arc's quadrants that lie on the Arc", () => {
    const sheet = sheetOf({ type: "drawArc", sheetId: "B1", construction: "cse", points: [P(6, 4), P(8, 4), P(6, 6)] });
    expect(snapPoint({ cursor: P(6, 6.05), sheet, devices: [], zoom: 1 })!.kind).toBe("endpoint");
    expect(snapPoint({ cursor: P(4, 4.05), sheet, devices: [], zoom: 1 })).toBeNull();
  });

  it("snaps Tangent from the last point placed", () => {
    const from = P(1, 4);
    const hits = [P(5.2, 2.2), P(5.2, 5.8)].map((cursor) => snap(cursor, { from })!);
    for (const hit of hits) {
      expect(hit.kind).toBe("tangent");
      // The radius to the touch point is square to the line from `from`.
      const rx = hit.point.xIn - 6;
      const ry = hit.point.yIn - 4;
      expect(rx * (hit.point.xIn - from.xIn) + ry * (hit.point.yIn - from.yIn)).toBeCloseTo(0, 6);
    }
  });

  it("with nothing placed, a Line's first click is a deferred tangent; a stronger snap still wins", () => {
    const at = P(6 + 2 * Math.cos(0.5) + 0.03, 4 + 2 * Math.sin(0.5));
    expect(snap(at)!.kind).toBe("nearest");
    const hit = snap(at, { deferTangent: true })!;
    expect(hit.kind).toBe("tangent");
    expect(hit.tangentTo).toEqual({ cx: 6, cy: 4, r: 2 });
    expect(snap(P(6, 6.03), { deferTangent: true })!.kind).toBe("quadrant");
  });

  it("each kind can be turned off", () => {
    setSnapKindOn("quadrant", false);
    expect(snap(P(6.02, 6.05))!.kind).toBe("nearest");
    setSnapKindOn("nearest", false);
    expect(snap(P(6.02, 6.05))).toBeNull();
  });
});

describe("Settling a deferred tangent (cadcraft resolve_deferred)", () => {
  const tan = (cx: number, cy: number, r: number, at: Point) => ({ circle: { cx, cy, r }, at });

  it("touches the Circle from a free point, on the side he clicked", () => {
    const [a, b] = resolveTangentLine(tan(0, 0, 5, P(0, 5)), P(20, 5))!;
    expect(b).toEqual(P(20, 5));
    expect(Math.hypot(a.xIn, a.yIn)).toBeCloseTo(5);
    expect(lineDist(P(0, 0), a, b)).toBeCloseTo(5);
    expect(a.yIn).toBeGreaterThan(0);
    expect(resolveTangentLine(tan(0, 0, 5, P(0, -5)), P(20, 5))![0].yIn).toBeLessThan(0);
  });

  it("runs the belt tangent or the crossed one between two Circles", () => {
    const [a, b] = resolveTangentLine(tan(0, 0, 10, P(0, 10)), tan(30, 0, 4, P(30, 4)))!;
    expect(lineDist(P(0, 0), a, b)).toBeCloseTo(10);
    expect(lineDist(P(30, 0), a, b)).toBeCloseTo(4);
    expect(a.yIn > 0 && b.yIn > 0).toBe(true);
    const [c, d] = resolveTangentLine(tan(0, 0, 10, P(0, 10)), tan(30, 0, 4, P(30, -4)))!;
    expect(c.yIn > 0 && d.yIn < 0).toBe(true);
  });

  it("gives nothing for a point inside the Circle, or nested Circles", () => {
    expect(resolveTangentLine(tan(0, 0, 5, P(0, 5)), P(1, 1))).toBeNull();
    expect(resolveTangentLine(tan(0, 0, 5, P(0, 5)), P(5, 0))).toBeNull();
    expect(resolveTangentLine(tan(0, 0, 10, P(0, 10)), tan(1, 0, 3, P(1, 3)))).toBeNull();
  });
});

describe("Drawing a Line from a deferred tangent (Plot desk)", () => {
  beforeEach(() => {
    resetDrawSession();
    setSnapping(true);
  });

  it("the first end slides on the Circle and lands where the Line touches it", () => {
    const sheet = ring();
    ensureDrawSession({ sheetId: "B1", tool: "line", circle: "radius", arc: "3point", stroke: defaultStroke() });
    const first = resolveDrawPoint({ cursor: P(6 + 2 * Math.cos(-2.4), 4 + 2 * Math.sin(-2.4)), sheet, devices: [], zoom: 1, shift: false });
    expect(first.snap?.tangentTo).toBeDefined();
    expect(addDrawPoint(first.point)).toBe("pending");
    const end = P(1, 1.5);
    const second = resolveDrawPoint({ cursor: end, sheet, devices: [], zoom: 1, shift: false });
    const commit = addDrawPoint(second.point) as { type: string; a: Point; b: Point };
    expect(commit.type).toBe("drawLine");
    expect(commit.b).toEqual(end);
    expect(Math.hypot(commit.a.xIn - 6, commit.a.yIn - 4)).toBeCloseTo(2);
    expect(lineDist(P(6, 4), commit.a, commit.b)).toBeCloseTo(2, 6);
  });

  it("works the same by press and release, the way the desk draws a Line (click, click)", () => {
    const sheet = ring();
    ensureDrawSession({ sheetId: "B1", tool: "line", circle: "radius", arc: "3point", stroke: defaultStroke() });
    const first = resolveDrawPoint({ cursor: P(6 + 2 * Math.cos(-2.4), 4 + 2 * Math.sin(-2.4)), sheet, devices: [], zoom: 1, shift: false });
    expect(beginDragOut({ pointerId: 1, point: first.point })).toBe(true);
    expect(commitDragOut({ pointerId: 1, point: first.point, zoom: 1 })).toBeNull();
    const end = P(1, 1.5);
    const second = resolveDrawPoint({ cursor: end, sheet, devices: [], zoom: 1, shift: false });
    beginDragOut({ pointerId: 2, point: second.point });
    const commit = commitDragOut({ pointerId: 2, point: second.point, zoom: 1 }) as { type: string; a: Point; b: Point };
    expect(commit.type).toBe("drawLine");
    expect(lineDist(P(6, 4), commit.a, commit.b)).toBeCloseTo(2, 6);
  });
});
