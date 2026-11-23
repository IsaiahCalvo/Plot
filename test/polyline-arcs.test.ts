import { describe, expect, it } from "vitest";
import {
  bulgeArc,
  bulgedArea,
  bulgeThrough,
  distanceToBulged,
  endTangent,
  insertVertexBulges,
  mappedBulges,
  offsetBulged,
  parseBulges,
  polylineLength,
  polySegments,
  polylineSvgPath,
  removeVertexBulges,
  reversedBulges,
  segLength,
  segMidpoint,
  sweepToBulge,
  tangentBulge,
  withBulges,
} from "../src/document/polyline-arcs.ts";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { findSheet } from "../src/document/sheet.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { geometryForSnap, snapPoint } from "../src/document/snap.ts";
import { explodeShapesOn } from "../src/document/edit-path.ts";
import { offsetShapeOn } from "../src/document/edit-offset.ts";
import { pageDxf } from "../src/document/dxf-page.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { pathPoints } from "../src/document/dxf-geom.ts";

/** Arc segments in Polylines (AutoCAD PLINE's Arc option): the bulge maths, ported from CADCraft. */

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const Q = Math.tan(Math.PI / 8);
const near = (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => {
  expect(a.xIn).toBeCloseTo(b.xIn, 6);
  expect(a.yIn).toBeCloseTo(b.yIn, 6);
};

describe("bulge to arc and back", () => {
  it("a bulge of 1 is a half circle on the chord", () => {
    const arc = bulgeArc(p(0, 0), p(2, 0), 1)!;
    expect(arc.cx).toBeCloseTo(1, 9);
    expect(arc.cy).toBeCloseTo(0, 9);
    expect(arc.r).toBeCloseTo(1, 9);
    expect(Math.abs(arc.sweep)).toBeCloseTo(Math.PI, 9);
    // A plus bulge grows the angle: up on paper (y down) when going east.
    near(segMidpoint(p(0, 0), p(2, 0), 1), p(1, -1));
    near(segMidpoint(p(0, 0), p(2, 0), -1), p(1, 1));
  });

  it("a straight side has no arc", () => {
    expect(bulgeArc(p(0, 0), p(2, 0), 0)).toBeNull();
    near(segMidpoint(p(0, 0), p(2, 0), 0), p(1, 0));
  });

  it("the arc through a picked point comes back as the same bulge", () => {
    for (const bulge of [0.2, -0.2, Q, -Q, 1, -1, 2.5, -2.5]) {
      const mid = segMidpoint(p(1, 1), p(4, 3), bulge);
      expect(bulgeThrough(p(1, 1), mid, p(4, 3))).toBeCloseTo(bulge, 6);
    }
    expect(sweepToBulge(Math.PI / 2)).toBeCloseTo(Q, 9);
    expect(sweepToBulge(-Math.PI)).toBeCloseTo(-1, 9);
  });

  it("measures arcs along the curve", () => {
    expect(segLength(p(0, 0), p(1, 1), Q)).toBeCloseTo(Math.PI / 2, 6);
    const run = { points: [p(0, 0), p(2, 0), p(4, 0), p(6, 0)], closed: false, bulges: [0, 1, 0, 0] };
    expect(polylineLength(run)).toBeCloseTo(2 + Math.PI + 2, 6);
    expect(polylineLength({ points: run.points, closed: false })).toBeCloseTo(6, 9);
  });

  it("finds the arc, not the chord, when hit testing", () => {
    const geom = { points: [p(0, 0), p(2, 0)], closed: false, bulges: [1, 0] };
    expect(distanceToBulged(p(1, -1), geom)).toBeCloseTo(0, 6);
    expect(distanceToBulged(p(1, 0), geom)).toBeCloseTo(1, 6);
  });

  it("counts the arc in the area", () => {
    const square = { points: [p(0, 0), p(2, 0), p(2, 2), p(0, 2)], closed: true };
    expect(Math.abs(bulgedArea(square))).toBeCloseTo(4, 9);
    // The top side bulges out (away from the square) as a half circle.
    expect(Math.abs(bulgedArea({ ...square, bulges: [1, 0, 0, 0] }))).toBeCloseTo(4 + Math.PI / 2, 6);
  });

  it("an arc drawn on from a line leaves it smoothly", () => {
    const bulge = tangentBulge(p(0, 0), p(1, 0), p(1, 1));
    expect(bulge).toBeCloseTo(Q, 9);
    const out = endTangent(p(0, 0), p(1, 1), bulge)!;
    const len = Math.hypot(out.xIn, out.yIn);
    near({ xIn: out.xIn / len, yIn: out.yIn / len }, p(0, 1));
    // Straight on, the arc is a line.
    expect(tangentBulge(p(0, 0), p(1, 0), p(3, 0))).toBeCloseTo(0, 9);
  });

  it("draws arcs as SVG arcs", () => {
    const d = polylineSvgPath({ points: [p(0, 0), p(2, 0), p(4, 0)], closed: false, bulges: [0, 1, 0] }, 10);
    expect(d).toBe("M0 0 L20 0 A10 10 0 0 1 40 0");
  });
});

describe("editing a bulged Polyline", () => {
  it("drops the list when every side is straight, and the open end's bulge", () => {
    const geom: { points: { xIn: number; yIn: number }[]; closed: boolean; bulges?: readonly number[] } = { points: [p(0, 0), p(2, 0)], closed: false };
    expect(withBulges(geom, [0, 0])).toEqual(geom);
    expect(withBulges(geom, [0.5, 0.7]).bulges).toEqual([0.5, 0]);
  });

  it("splits an arc into two on the same circle when a vertex goes in", () => {
    const geom = { points: [p(0, 0), p(2, 0)], closed: false, bulges: [1, 0] };
    const list = insertVertexBulges(geom, 0, p(1, -1))!;
    expect(list[0]).toBeCloseTo(Q, 6);
    expect(list[1]).toBeCloseTo(Q, 6);
    expect(list[2]).toBe(0);
    expect(removeVertexBulges({ points: [p(0, 0), p(1, -1), p(2, 0)], closed: false, bulges: list }, 1)).toEqual([0, 0]);
  });

  it("runs the other way and mirrors", () => {
    const open = { points: [p(0, 0), p(1, 0), p(2, 0)], closed: false, bulges: [0.5, -0.25, 0] };
    expect(reversedBulges(open)).toEqual([0.25, -0.5, 0]);
    const closed = { points: [p(0, 0), p(1, 0), p(1, 1)], closed: true, bulges: [0.5, 0, 0.3] };
    // Reversed points: (1,1), (1,0), (0,0); sides (1,1)-(1,0), (1,0)-(0,0), (0,0)-(1,1).
    expect(reversedBulges(closed)).toEqual([-0, -0.5, -0.3]);
    expect(mappedBulges(open, (q) => ({ xIn: -q.xIn, yIn: q.yIn }))).toEqual([-0.5, 0.25, -0]);
    expect(mappedBulges(open, (q) => ({ xIn: q.xIn + 3, yIn: q.yIn * 2 }))).toEqual(open.bulges);
  });

  it("reads a saved list only when it fits the points", () => {
    expect(parseBulges([0, 1], 2)).toEqual([0, 1]);
    expect(parseBulges([0, 1], 3)).toBeUndefined();
    expect(parseBulges([0, 0], 2)).toBeUndefined();
    expect(parseBulges("1,2", 2)).toBeUndefined();
    expect(parseBulges([0, 9999], 2)).toEqual([0, 50]);
  });

  it("offsets an arc to the circle with the same center", () => {
    const geom = { points: [p(0, 0), p(2, 0)], closed: false, bulges: [1, 0] };
    const out = offsetBulged(geom, 0.5);
    const arc = bulgeArc(out.points[0]!, out.points[1]!, out.bulges[0]!)!;
    expect(arc.cx).toBeCloseTo(1, 6);
    expect(arc.cy).toBeCloseTo(0, 6);
    expect([0.5, 1.5]).toContainEqual(Number(arc.r.toFixed(6)));
    expect(out.bulges[0]).toBeCloseTo(1, 6);
  });
});

describe("a bulged Polyline in the job", () => {
  const act = (doc: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);
  const sheetOf = (doc: PlotDocument) => findSheet(doc, "B1")!;
  const polyOf = (doc: PlotDocument) => {
    const shape = sheetOf(doc).shapes.at(-1)!;
    if (shape.geom.kind !== "polyline") throw new Error("not a polyline");
    return { shape, geom: shape.geom };
  };
  /** Line, half-circle arc, line: the drawing PLINE makes with L, A, L. */
  const drawn = () =>
    act(newProjectDocument({ name: "Arcs" }), {
      type: "drawPolyline",
      sheetId: "B1",
      points: [p(2, 4), p(4, 4), p(6, 4), p(8, 4)],
      bulges: [0, 1, 0, 0],
    });

  it("draws, saves and opens again with its arc; an old file opens unchanged", () => {
    const doc = drawn();
    expect(polyOf(doc).geom.bulges).toEqual([0, 1, 0, 0]);
    const back = parsePlot(serializePlot(doc));
    expect(polyOf(back).geom.bulges).toEqual([0, 1, 0, 0]);
    const straight = act(newProjectDocument({ name: "Old" }), { type: "drawPolyline", sheetId: "B1", points: [p(2, 4), p(4, 4)] });
    expect("bulges" in polyOf(parsePlot(serializePlot(straight))).geom).toBe(false);
    // A list that does not fit the points (a hand-edited file) is dropped, not guessed at.
    const text = serializePlot(doc).replace(/"bulges":\s*\[[^\]]*\]/, '"bulges":[1,2]');
    expect("bulges" in polyOf(parsePlot(text)).geom).toBe(false);
  });

  it("bends a side into an arc as one undo step, and undo makes it straight", () => {
    const history = createHistory();
    let document = act(newProjectDocument({ name: "Bend" }), { type: "drawPolyline", sheetId: "B1", points: [p(2, 4), p(4, 4), p(6, 4)] });
    history.checkpoint({ document, label: "Start" });
    const shapeId = polyOf(document).shape.id;
    document = applyWithHistory({ history, document, action: { type: "editShapeVertex", sheetId: "B1", shapeId, op: { op: "bend", after: 0, point: p(3, 3) } }, label: "Bend into arc" });
    expect(polyOf(document).geom.bulges?.[0]).toBeCloseTo(1, 6);
    const back = history.undo()!.document;
    expect("bulges" in polyOf(back).geom).toBe(false);
    const flat = act(document, { type: "editShapeVertex", sheetId: "B1", shapeId, op: { op: "bulge", after: 0, bulge: 0 } });
    expect("bulges" in polyOf(flat).geom).toBe(false);
  });

  it("snaps to the middle of the arc and its center", () => {
    const sheet = sheetOf(drawn());
    const snaps = geometryForSnap({ sheet, devices: [] });
    expect(snaps.midpoints.some((m) => Math.hypot(m.xIn - 5, m.yIn - 3) < 1e-6)).toBe(true);
    expect(snaps.centers.some((c) => Math.hypot(c.xIn - 5, c.yIn - 4) < 1e-6)).toBe(true);
    // The arc is not a straight edge for apparent intersection.
    expect(snaps.straight.some((s) => Math.hypot(s.a.xIn - 4, s.a.yIn - 4) < 1e-6 && Math.hypot(s.b.xIn - 6, s.b.yIn - 4) < 1e-6)).toBe(false);
    const hit = snapPoint({ cursor: p(5.02, 3.01), sheet, devices: [], zoom: 1 });
    expect(hit?.kind).toBe("midpoint");
  });

  it("offsets with its arc kept an arc on the same center", () => {
    const sheet = sheetOf(drawn());
    const { made } = offsetShapeOn(sheet, { shapeId: sheet.shapes.at(-1)!.id, through: p(3, 3.5) });
    if (made.geom.kind !== "polyline") throw new Error("not a polyline");
    const segs = polySegments(made.geom).filter((seg) => seg.bulge !== 0);
    expect(segs).toHaveLength(1);
    const arc = bulgeArc(segs[0]!.a, segs[0]!.b, segs[0]!.bulge)!;
    expect(arc.cx).toBeCloseTo(5, 6);
    expect(arc.cy).toBeCloseTo(4, 6);
    expect(arc.r).toBeCloseTo(1.5, 6);
  });

  it("explodes into a Line, an Arc and a Line", () => {
    const sheet = sheetOf(drawn());
    const { made } = explodeShapesOn(sheet, [sheet.shapes.at(-1)!.id]);
    expect(made.map((s) => s.geom.kind)).toEqual(["line", "arc", "line"]);
    const arc = made[1]!.geom;
    if (arc.kind !== "arc") throw new Error("not an arc");
    expect(arc.r).toBeCloseTo(1, 6);
  });

  it("exports LWPOLYLINE bulges to DXF, flipped for y up, and reads back the same arc", () => {
    const text = pageDxf(drawn(), "B1").text;
    const lines = text.split("\r\n");
    const records: string[][] = [];
    for (let i = 0; i + 1 < lines.length; i += 2) {
      if (lines[i]!.trim() === "0") records.push([]);
      records.at(-1)?.push(lines[i]!, lines[i + 1]!);
    }
    const record = records.find((r) => r[1] === "LWPOLYLINE" && r.some((v, i) => i % 2 === 0 && v.trim() === "42"))!;
    const bulges = record.flatMap((v, i) => (i % 2 === 0 && v.trim() === "42" ? [Number(record[i + 1])] : []));
    expect(bulges).toEqual([-1]);
    // Read that one entity back as a floor plan would be.
    const alone = ["0", "SECTION", "2", "ENTITIES", ...record, "0", "ENDSEC", "0", "EOF", ""].join("\r\n");
    const plan = readDxf(new TextEncoder().encode(alone));
    const pts = plan.paths.flatMap((path) => pathPoints(path));
    const ys = pts.map((q) => q.y);
    const xs = pts.map((q) => q.x);
    // The arc rises above the line in y-up DXF space, half as high as it is wide.
    const width = Math.max(...xs) - Math.min(...xs);
    const rise = Math.max(...ys) - Math.min(...ys);
    expect(rise / width).toBeGreaterThan(1 / 6 - 0.02);
    expect(rise / width).toBeLessThan(1 / 6 + 0.04);
    // Up, not down: the straight ends sit at the bottom of the box.
    expect(pts[0]!.y).toBeCloseTo(Math.min(...ys), 6);
  });
});
