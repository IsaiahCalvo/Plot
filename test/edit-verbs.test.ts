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

  it("refuses to break a Circle at one point", () => {
    const doc = run(blank(), { type: "drawCircle", sheetId: "B1", construction: "radius", points: [P(5, 5), P(6, 5)] });
    expect(() => edit(doc, { verb: "break", shapeId: last(doc).id, point: P(6, 5), mode: "point" })).toThrow(/two cuts/);
  });
});
