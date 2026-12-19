import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { openingMarks, openingPickRing } from "../src/document/openings.ts";
import { isDoorKind, isOneClickKind, OPENING_KINDS, type Opening, type WallGeom } from "../src/document/walls.ts";
import { rectangleTurnOf, turnedRectangleCorners } from "../src/document/draw.ts";
import { isTurnedRectangle } from "../src/document/shapes.ts";
import { openingFactFor } from "../src/sheet/library-opening.ts";
import { stretchedOpening } from "../src/sheet/wall-gestures.ts";

/**
 * Plan drawing gaps left open on Nov 12: a cased opening (a hole in the wall,
 * no leaf), an opening's width set by dragging jamb to jamb, and a Rectangle
 * drawn square to a turned building.
 */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (document: Doc, ...actions: Action[]): Doc => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

function walled(): Doc {
  const doc = apply(createProject({ name: "Gaps" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  return apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
}

function south(doc: Doc) {
  return findSheet(doc, S)!.shapes.find((s) => s.geom.kind === "wall" && s.geom.a.yIn === 8)! as { id: string; geom: WallGeom };
}

describe("cased opening", () => {
  it("is a kind with no leaf, no door number and one click", () => {
    expect(OPENING_KINDS).toContain("cased");
    expect(isDoorKind("cased")).toBe(false);
    expect(isOneClickKind("cased")).toBe(true);
    expect(isOneClickKind("door")).toBe(false);
  });

  it("cuts the wall, draws no marks, saves, loads and prints", async () => {
    const base = walled();
    const wall = south(base);
    const doc = apply(base, { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: wall.id, id: "c1", kind: "cased", offsetIn: 5, widthIn: 1 } });
    const opening = south(doc).geom.openings[0]!;
    expect(opening.kind).toBe("cased");
    expect(openingMarks(south(doc).geom, opening)).toEqual([]);
    expect(openingPickRing(south(doc).geom, opening)).toHaveLength(4);
    const back = parsePlot(serializePlot(doc));
    expect(south(back).geom.openings[0]!.kind).toBe("cased");
    expect((await renderIssuePdf(doc)).byteLength).toBeGreaterThan(1000);
  });

  it("is what the Libraries 'Opening' card becomes on a Wall", () => {
    expect(openingFactFor({ id: "drawio-floorplan/opening", category: "Doors" })).toEqual({ kind: "cased" });
  });
});

describe("opening width by a drag along the wall", () => {
  const geom: WallGeom = { kind: "wall", a: P(0, 0), b: P(10, 0), thicknessIn: 0.2, openings: [] } as unknown as WallGeom;
  const base: Opening = { id: "g", kind: "door", layerId: "layer-openings", offsetIn: 3, widthIn: 0.75, hinge: "start", side: 1 };

  it("puts the jambs where the press and the pointer fall", () => {
    const o = stretchedOpening(geom, 2, P(3.5, 0.4), base);
    expect(o.offsetIn).toBeCloseTo(2.75);
    expect(o.widthIn).toBeCloseTo(1.5);
    expect(o.hinge).toBe("start");
  });

  it("hangs the leaf on the jamb pressed first when dragged backwards", () => {
    const o = stretchedOpening(geom, 5, P(4, -0.3), base);
    expect(o.widthIn).toBeCloseTo(1);
    expect(o.hinge).toBe("end");
  });

  it("stops at the wall's ends", () => {
    const o = stretchedOpening(geom, 9, P(14, 0), base);
    expect(o.offsetIn - o.widthIn / 2).toBeCloseTo(9);
    expect(o.offsetIn + o.widthIn / 2).toBeCloseTo(10);
  });
});

describe("Rectangle at an angle", () => {
  it("folds a turn to under 90 degrees and treats square as none", () => {
    expect(rectangleTurnOf(undefined)).toBe(0);
    expect(rectangleTurnOf(90)).toBe(0);
    expect(rectangleTurnOf(120)).toBeCloseTo(30);
    expect(rectangleTurnOf(-15)).toBeCloseTo(75);
  });

  it("lays its sides along the turn", () => {
    const [a, b, c, d] = turnedRectangleCorners(P(2, 2), P(5, 6), 30);
    expect((Math.atan2(b!.yIn - a!.yIn, b!.xIn - a!.xIn) * 180) / Math.PI).toBeCloseTo(30);
    expect((Math.atan2(d!.yIn - a!.yIn, d!.xIn - a!.xIn) * 180) / Math.PI).toBeCloseTo(120);
    expect(c!.xIn).toBeCloseTo(5);
    expect(c!.yIn).toBeCloseTo(6);
  });

  it("draws a turned Rectangle the Rotate tool would make, and an upright one without a turn", () => {
    const doc = apply(createProject({ name: "Rect" }), { type: "createSheet", section: "B", buildingFloor: 1 });
    const turned = apply(doc, { type: "drawRectangle", sheetId: S, a: P(3, 3), b: P(6, 6), turnDeg: 25 });
    const shape = findSheet(turned, S)!.shapes.at(-1)!;
    expect(shape.turnDeg).toBeCloseTo(25);
    expect(isTurnedRectangle(shape)).toBe(true);
    const upright = apply(doc, { type: "drawRectangle", sheetId: S, a: P(3, 3), b: P(6, 6) });
    expect(findSheet(upright, S)!.shapes.at(-1)!.geom.kind).toBe("rectangle");
  });
});
