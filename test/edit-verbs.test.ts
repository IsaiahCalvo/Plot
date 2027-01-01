import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import type { EditVerb } from "../src/document/edit-verbs.ts";
import type { Shape } from "../src/document/shapes.ts";

type Doc = ReturnType<typeof createProject>;
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function blank(): Doc {
  return applyAction({ document: createProject({ name: "Edit Site" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
}
function run(document: Doc, action: PlotAction): Doc {
  return applyAction({ document, action });
}
function edit(document: Doc, verb: EditVerb): Doc {
  return run(document, { type: "editVerb", sheetId: "B1", edit: verb });
}
function line(document: Doc, a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): Doc {
  return run(document, { type: "drawLine", sheetId: "B1", a, b });
}
function shapes(document: Doc): Shape[] {
  return [...findSheet(document, "B1")!.shapes];
}
function last(document: Doc): Shape {
  return shapes(document).at(-1)!;
}
function picked(document: Doc): string[] {
  const sel = document.selection;
  return sel.kind === "pick" ? sel.items.map((item) => `${item.kind}:${item.id}`) : [];
}
const near = (value: number, want: number) => expect(value).toBeCloseTo(want, 5);

describe("Extend", () => {
  it("grows the end nearest the click to the next Shape and leaves it picked", () => {
    let doc = line(blank(), P(1, 5), P(3, 5));
    const target = last(doc).id;
    doc = line(doc, P(6, 2), P(6, 8));
    doc = edit(doc, { verb: "extend", shapeId: target, point: P(2.9, 5) });
    const grown = shapes(doc).find((s) => s.id === target)!;
    expect(grown.geom.kind).toBe("line");
    if (grown.geom.kind === "line") {
      near(grown.geom.b.xIn, 6);
      near(grown.geom.a.xIn, 1);
    }
    expect(picked(doc)).toEqual([`shape:${target}`]);
  });

  it("refuses when nothing lies ahead", () => {
    const doc = line(blank(), P(1, 5), P(3, 5));
    expect(() => edit(doc, { verb: "extend", shapeId: last(doc).id, point: P(3, 5) })).toThrow(/Nothing to extend/);
  });

  it("grows an Arc round its circle to a crossing Line", () => {
    let doc = run(blank(), { type: "drawArc", sheetId: "B1", construction: "cse", points: [P(5, 5), P(7, 5), P(5, 7)] });
    const arc = last(doc);
    doc = line(doc, P(2, 5), P(4, 5));
    doc = line(doc, P(5, 1), P(5, 4));
    const out = edit(doc, { verb: "extend", shapeId: arc.id, point: P(5, 7) });
    const grown = shapes(out).find((s) => s.id === arc.id)!;
    expect(grown.geom.kind).toBe("arc");
    if (grown.geom.kind === "arc" && arc.geom.kind === "arc") {
      expect(grown.geom.endRad).not.toBeCloseTo(arc.geom.endRad, 3);
    }
  });
});

describe("Join and Explode", () => {
  it("joins Lines that meet end to end into one Polyline, closed when it comes back", () => {
    let doc = line(blank(), P(1, 1), P(3, 1));
    doc = line(doc, P(3, 1), P(3, 3));
    doc = line(doc, P(1, 1), P(3, 3));
    const items = shapes(doc).map((s) => ({ kind: "shape" as const, id: s.id }));
    const out = edit(doc, { verb: "join", items });
    expect(shapes(out)).toHaveLength(1);
    const joined = last(out);
    expect(joined.geom.kind).toBe("polyline");
    if (joined.geom.kind === "polyline") {
      expect(joined.geom.closed).toBe(true);
      expect(joined.geom.points).toHaveLength(3);
    }
    expect(picked(out)).toEqual([`shape:${joined.id}`]);
  });

  it("will not join Lines whose ends do not touch", () => {
    let doc = line(blank(), P(1, 1), P(2, 1));
    doc = line(doc, P(5, 5), P(6, 5));
    const items = shapes(doc).map((s) => ({ kind: "shape" as const, id: s.id }));
    expect(() => edit(doc, { verb: "join", items })).toThrow(/do not touch/);
  });

  it("explodes a Rectangle into four Lines, all picked", () => {
    const doc = run(blank(), { type: "drawRectangle", sheetId: "B1", a: P(1, 1), b: P(4, 3) });
    const out = edit(doc, { verb: "explode", items: [{ kind: "shape", id: last(doc).id }] });
    expect(shapes(out).map((s) => s.geom.kind)).toEqual(["line", "line", "line", "line"]);
    expect(picked(out)).toHaveLength(4);
  });
});

describe("Align by points (AutoCAD's ALIGN)", () => {
  it("moves and turns by two point pairs, and scales only when asked", () => {
    const doc = line(blank(), P(1, 1), P(3, 1));
    const items = [{ kind: "shape" as const, id: last(doc).id }];
    const from: [ReturnType<typeof P>, ReturnType<typeof P>] = [P(1, 1), P(3, 1)];
    const to: [ReturnType<typeof P>, ReturnType<typeof P>] = [P(5, 5), P(5, 9)];
    const kept = last(edit(doc, { verb: "match", items, from, to, scale: false })).geom;
    if (kept.kind !== "line") throw new Error("a Line");
    near(kept.a.xIn, 5);
    near(kept.a.yIn, 5);
    near(kept.b.xIn, 5);
    near(kept.b.yIn, 7);
    const grown = last(edit(doc, { verb: "match", items, from, to, scale: true })).geom;
    if (grown.kind !== "line") throw new Error("a Line");
    near(grown.b.yIn, 9);
  });
});

describe("Break and Divide", () => {
  it("breaks a Line at a point into two Lines", () => {
    const doc = line(blank(), P(1, 1), P(5, 1));
    const out = edit(doc, { verb: "break", shapeId: last(doc).id, point: P(2, 1.05), mode: "point" });
    const pieces = shapes(out);
    expect(pieces).toHaveLength(2);
    if (pieces[0]!.geom.kind === "line" && pieces[1]!.geom.kind === "line") {
      near(pieces[0]!.geom.b.xIn, 2);
      near(pieces[1]!.geom.a.xIn, 2);
    }
  });

  it("breaks a Line everywhere another Shape crosses it", () => {
    let doc = line(blank(), P(1, 1), P(9, 1));
    const target = last(doc).id;
    doc = line(doc, P(3, 0), P(3, 2));
    doc = line(doc, P(6, 0), P(6, 2));
    const out = edit(doc, { verb: "break", shapeId: target, point: P(1, 1), mode: "crossings" });
    expect(shapes(out)).toHaveLength(5);
  });

  it("divides a Line into equal pieces by count, and by length", () => {
    const doc = line(blank(), P(0, 1), P(6, 1));
    const byCount = edit(doc, { verb: "divide", shapeId: last(doc).id, count: 3 });
    expect(shapes(byCount)).toHaveLength(3);
    const byLength = edit(doc, { verb: "divide", shapeId: last(doc).id, distanceIn: 2.5 });
    expect(shapes(byLength)).toHaveLength(3);
  });

  it("divides a Circle into Arcs", () => {
    const doc = run(blank(), { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(5, 5), P(6, 5)] });
    const out = edit(doc, { verb: "divide", shapeId: last(doc).id, count: 4 });
    expect(shapes(out).map((s) => s.geom.kind)).toEqual(["arc", "arc", "arc", "arc"]);
  });

  it("takes off the part between two points, as AutoCAD's BREAK does", () => {
    const doc = line(blank(), P(1, 1), P(9, 1));
    const out = shapes(edit(doc, { verb: "break", shapeId: last(doc).id, point: P(3, 1), second: P(6, 1.2), mode: "gap" }));
    expect(out).toHaveLength(2);
    if (out[0]!.geom.kind !== "line" || out[1]!.geom.kind !== "line") throw new Error("two Lines");
    near(out[0]!.geom.a.xIn, 1);
    near(out[0]!.geom.b.xIn, 3);
    near(out[1]!.geom.a.xIn, 6);
    near(out[1]!.geom.b.xIn, 9);
  });

  it("takes an end off when the second point is past it, and splits with no gap on the same point", () => {
    const doc = line(blank(), P(1, 1), P(9, 1));
    const end = shapes(edit(doc, { verb: "break", shapeId: last(doc).id, point: P(4, 1), second: P(12, 3), mode: "gap" }));
    expect(end).toHaveLength(1);
    if (end[0]!.geom.kind !== "line") throw new Error("a Line");
    near(end[0]!.geom.b.xIn, 4);
    const split = shapes(edit(doc, { verb: "break", shapeId: last(doc).id, point: P(4, 1), second: P(4, 1), mode: "gap" }));
    expect(split).toHaveLength(2);
  });

  it("turns a Circle into the Arc left after the counterclockwise piece goes", () => {
    const doc = run(blank(), { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(5, 5), P(6, 5)] });
    // First point right of center, second above it (y runs down): counterclockwise as seen is the short quarter.
    const out = shapes(edit(doc, { verb: "break", shapeId: last(doc).id, point: P(6, 5), second: P(5, 4), mode: "gap" }));
    expect(out).toHaveLength(1);
    const arc = out[0]!.geom;
    if (arc.kind !== "arc") throw new Error("an Arc");
    near(arc.startRad, 0);
    near(arc.endRad, Math.PI * 1.5);
  });

  it("opens a Rectangle by the counterclockwise piece between the points", () => {
    const doc = run(blank(), { type: "drawRectangle", sheetId: "B1", a: P(0, 0), b: P(4, 2) });
    const out = shapes(edit(doc, { verb: "break", shapeId: last(doc).id, point: P(4, 1), second: P(2, 0), mode: "gap" }));
    expect(out).toHaveLength(1);
    const g = out[0]!.geom;
    if (g.kind !== "polyline") throw new Error("a Polyline");
    expect(g.closed).toBe(false);
    // The gone piece runs up the right side and left along the top: length 1 + 2, so 12 - 3 = 9 stays.
    let total = 0;
    for (let i = 1; i < g.points.length; i += 1) total += Math.hypot(g.points[i]!.xIn - g.points[i - 1]!.xIn, g.points[i]!.yIn - g.points[i - 1]!.yIn);
    near(total, 9);
  });

  it("refuses to break a closed Polyline at one point, as Break at Point does", () => {
    const doc = run(blank(), { type: "drawRectangle", sheetId: "B1", a: P(0, 0), b: P(4, 2) });
    expect(() => edit(doc, { verb: "break", shapeId: last(doc).id, point: P(4, 1), mode: "point" })).toThrow(/can.t break at one point/);
  });

  it("refuses to break a Circle at one point", () => {
    const doc = run(blank(), { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(5, 5), P(6, 5)] });
    expect(() => edit(doc, { verb: "break", shapeId: last(doc).id, point: P(6, 5), mode: "point" })).toThrow(/can.t break at one point/);
  });
});
