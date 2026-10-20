import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { withSystemDiagram } from "../src/document/system-diagram.ts";
import type { LineGeom, Shape, TextGeom } from "../src/document/shapes.ts";

function diagram(): PlotDocument {
  const doc = applyAction({ document: createProject({ name: "Glue" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return withSystemDiagram(doc, "B1");
}

const lines = (doc: PlotDocument, id = "B1") => findSheet(doc, id)!.shapes.filter((s): s is Shape & { geom: LineGeom } => s.geom.kind === "line");

function gluedPair(doc: PlotDocument) {
  const line = lines(doc).find((s) => s.geom.aGlue)!;
  const box = findSheet(doc, "B1")!.shapes.find((s) => s.id === line.geom.aGlue!.shapeId)! as Shape & { geom: TextGeom };
  return { line, box };
}

describe("system diagram lines glued to their boxes", () => {
  it("glues each box's link to its box", () => {
    const doc = diagram();
    const glued = lines(doc).filter((s) => s.geom.aGlue);
    expect(glued.length).toBeGreaterThan(0);
  });

  it("moves the glued end with the box and keeps the bar end", () => {
    const doc = diagram();
    const { line, box } = gluedPair(doc);
    const moved = applyAction({ document: doc, action: { type: "moveShapes", sheetId: "B1", shapeIds: [box.id], dxIn: 1.5, dyIn: -0.5 } });
    const after = lines(moved).find((s) => s.id === line.id)!;
    expect(after.geom.a.xIn).toBeCloseTo(line.geom.a.xIn + 1.5, 9);
    expect(after.geom.a.yIn).toBeCloseTo(line.geom.a.yIn - 0.5, 9);
    expect(after.geom.b).toEqual(line.geom.b);
    expect(after.geom.aGlue?.shapeId).toBe(box.id);
  });

  it("lets go when the line itself is moved", () => {
    const doc = diagram();
    const { line, box } = gluedPair(doc);
    const dragged = applyAction({ document: doc, action: { type: "moveShapes", sheetId: "B1", shapeIds: [line.id], dxIn: 1, dyIn: 0 } });
    const after = lines(dragged).find((s) => s.id === line.id)!;
    expect(after.geom.aGlue).toBeUndefined();
    const boxMoved = applyAction({ document: dragged, action: { type: "moveShapes", sheetId: "B1", shapeIds: [box.id], dxIn: 2, dyIn: 0 } });
    expect(lines(boxMoved).find((s) => s.id === line.id)!.geom.a).toEqual(after.geom.a);
  });

  it("moves together when the box and line are moved as one", () => {
    const doc = diagram();
    const { line, box } = gluedPair(doc);
    const both = applyAction({ document: doc, action: { type: "moveShapes", sheetId: "B1", shapeIds: [box.id, line.id], dxIn: 1, dyIn: 1 } });
    const after = lines(both).find((s) => s.id === line.id)!;
    expect(after.geom.a.xIn).toBeCloseTo(line.geom.a.xIn + 1, 9);
    expect(after.geom.aGlue?.shapeId).toBe(box.id);
  });

  it("keeps the glue through save and reopen, and on Duplicate Sheet", () => {
    const doc = parsePlot(serializePlot(diagram()));
    const { box } = gluedPair(doc);
    const dup = applyAction({ document: doc, action: { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false } });
    const copyIds = new Set(findSheet(dup, "B2")!.shapes.map((s) => s.id));
    const glued = lines(dup, "B2").filter((s) => s.geom.aGlue);
    expect(glued.length).toBeGreaterThan(0);
    expect(glued.every((s) => copyIds.has(s.geom.aGlue!.shapeId))).toBe(true);
    expect(copyIds.has(box.id)).toBe(false);
  });
});
