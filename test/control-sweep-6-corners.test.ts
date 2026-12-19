import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction } from "../src/document/index.ts";
import { TOOL_FACTS } from "../src/shell/tool-labels.ts";
import { exactShortName, searchCommands } from "../src/shell/command-registry.ts";

/**
 * Control sweep 6: SWEEP-5's leftovers. Fillet and Chamfer said "Click a Line"
 * on a Polyline; AutoCAD rounds or cuts a Polyline's own corner when you click
 * two of its sides. Align had no typed name; AutoCAD's is AL.
 */

function sheetWith(...actions: PlotAction[]) {
  let document = applyAction({ document: createProject({ name: "Sweep Six" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const action of actions) document = applyAction({ document, action });
  return document;
}

type Pts = { geom: { kind: string; closed: boolean; points: { xIn: number; yIn: number }[] } };
const elbow = () =>
  sheetWith({ type: "drawPolyline", sheetId: "B1", points: [{ xIn: 1, yIn: 1 }, { xIn: 4, yIn: 1 }, { xIn: 4, yIn: 4 }], closed: false } as PlotAction);
const only = (doc: ReturnType<typeof sheetWith>) => findSheet(doc, "B1")!.shapes[0] as unknown as Pts & { id: string };
const corner = (doc: ReturnType<typeof sheetWith>, type: "filletLines" | "chamferLines", size: number, firstAt = { xIn: 2, yIn: 1 }, secondAt = { xIn: 4, yIn: 3 }) => {
  const id = only(doc).id;
  const sizeKey = type === "filletLines" ? { radiusIn: size } : { distanceIn: size };
  return applyAction({ document: doc, action: { type, sheetId: "B1", firstId: id, secondId: id, firstAt, secondAt, ...sizeKey } as PlotAction });
};

describe("Fillet and Chamfer on a Polyline's own corner", () => {
  it("chamfers the corner two clicked sides share, and keeps one Polyline", () => {
    const next = corner(elbow(), "chamferLines", 0.5);
    const shapes = findSheet(next, "B1")!.shapes;
    expect(shapes).toHaveLength(1);
    const pts = (shapes[0] as unknown as Pts).geom.points;
    expect(pts).toHaveLength(4);
    expect(pts[1]).toEqual({ xIn: 3.5, yIn: 1 });
    expect(pts[2]!.xIn).toBeCloseTo(4);
    expect(pts[2]!.yIn).toBeCloseTo(1.5);
  });

  it("rounds the corner with points on the arc, ending where the sides are cut", () => {
    const pts = only(corner(elbow(), "filletLines", 1)).geom.points;
    expect(pts.length).toBeGreaterThan(5);
    expect(pts[1]!.xIn).toBeCloseTo(3);
    expect(pts.at(-2)!.yIn).toBeCloseTo(2);
    // Every arc point sits 1 inch from the center at (3, 2).
    for (const p of pts.slice(1, -1)) expect(Math.hypot(p.xIn - 3, p.yIn - 2)).toBeCloseTo(1);
  });

  it("turns a Rectangle into a closed Polyline with that corner cut", () => {
    const doc = sheetWith({ type: "drawRectangle", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 3 } } as PlotAction);
    const next = only(corner(doc, "chamferLines", 0.5, { xIn: 2, yIn: 1 }, { xIn: 4, yIn: 2 }));
    expect(next.geom.kind).toBe("polyline");
    expect(next.geom.closed).toBe(true);
    expect(next.geom.points).toHaveLength(5);
  });

  it("refuses two sides that do not meet, and a radius of 0", () => {
    const doc = sheetWith({ type: "drawPolyline", sheetId: "B1", points: [{ xIn: 1, yIn: 1 }, { xIn: 4, yIn: 1 }, { xIn: 4, yIn: 4 }, { xIn: 1, yIn: 4 }], closed: false } as PlotAction);
    expect(() => corner(doc, "filletLines", 0.5, { xIn: 2, yIn: 1 }, { xIn: 2, yIn: 4 })).toThrow(/meet at a corner/);
    expect(() => corner(elbow(), "filletLines", 0)).toThrow(/already sharp/);
  });
});

describe("Align by its typed name", () => {
  it("is AL, AutoCAD's name, and AL then Enter runs Align", () => {
    expect(TOOL_FACTS.align.alias).toBe("AL");
    expect(exactShortName("AL")?.label).toBe("Align");
    expect(searchCommands("align")[0]?.label).toBe("Align");
  });
});
