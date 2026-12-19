import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { drawWallScene } from "../src/document/print-walls.ts";
import { WALL_SOLID, wallScene } from "../src/document/wall-scene.ts";
import { wallSceneBelowSvg } from "../src/sheet/wall-svg.ts";
import { parseWallGeom } from "../src/document/walls.ts";

/**
 * Isaiah, 2026-10-06: a wall's Fill said Solid but looked the same as None.
 * Solid used to paint the wall white, which on white paper is invisible.
 * Now Solid paints a gray poche, Hatch paints 45° lines, None stays hollow,
 * on the desk and on the issued PDF alike.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

function room(): PlotDocument {
  const doc = apply(createProject({ name: "Fill" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  return apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
}

function withFill(doc: PlotDocument, fill: "solid" | "hatch" | "none"): PlotDocument {
  const ids = findSheet(doc, S)!.shapes.filter((s) => s.geom.kind === "wall").map((s) => s.id);
  return apply(doc, { type: "editWalls", sheetId: S, edit: { op: "fill", shapeIds: ids, fill } });
}

function pdfOps(doc: PlotDocument): string {
  const sheet = findSheet(doc, S)!;
  const page = new PdfPageBuilder();
  drawWallScene(page, sheet, wallScene(sheet));
  return page.build().operators;
}

function deskSvg(doc: PlotDocument): string {
  return wallSceneBelowSvg(wallScene(findSheet(doc, S)!), 96);
}

const poche = "0.729 0.729 0.729 rg";

describe("a wall's Fill", () => {
  it("starts Solid, and Solid paints the gray poche on the desk and on paper", () => {
    const doc = room();
    expect(WALL_SOLID).not.toBe("#ffffff");
    expect(wallScene(findSheet(doc, S)!).fills?.map((area) => area.fill)).toEqual(["solid"]);
    expect(deskSvg(doc)).toContain(`fill="${WALL_SOLID}"`);
    expect(pdfOps(doc)).toContain(poche);
    expect(pdfOps(doc)).toMatch(/ f\*/);
  });

  it("None leaves the wall hollow on both", () => {
    const doc = withFill(room(), "none");
    expect(deskSvg(doc)).not.toContain(`fill="${WALL_SOLID}"`);
    expect(deskSvg(doc)).not.toContain("wall-fill");
    expect(pdfOps(doc)).not.toContain(poche);
    expect(pdfOps(doc)).not.toMatch(/ f\*/);
  });

  it("Hatch lays clipped 45° lines on both", () => {
    const doc = withFill(room(), "hatch");
    const svg = deskSvg(doc);
    expect(svg).toContain("wall-hatch");
    expect(svg).toContain("clip-path=");
    const ops = pdfOps(doc);
    expect(ops).toMatch(/W\* n/);
    expect((ops.match(/ l S/g) ?? []).length).toBeGreaterThan(50);
    expect(ops).not.toContain(poche);
  });

  it("the three look different from each other", () => {
    const solid = deskSvg(room());
    const hatch = deskSvg(withFill(room(), "hatch"));
    const none = deskSvg(withFill(room(), "none"));
    expect(new Set([solid, hatch, none]).size).toBe(3);
    expect(new Set([pdfOps(room()), pdfOps(withFill(room(), "hatch")), pdfOps(withFill(room(), "none"))]).size).toBe(3);
  });

  it("one wall of a closed room keeps its own Fill, not the room's", () => {
    const doc = room();
    const top = findSheet(doc, S)!.shapes.find((s) => s.geom.kind === "wall" && s.geom.a.yIn === 2 && s.geom.b.yIn === 2)!;
    const one = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "fill", shapeIds: [top.id], fill: "none" } });
    const solid = wallScene(findSheet(one, S)!).fills!.filter((area) => area.fill === "solid");
    expect(solid.length).toBe(1);
    // The north run (y = 2, 0.1 either side) is no longer inside the gray.
    // Only the mitred corners of the side walls reach up to it.
    const north = solid[0]!.rings[0]!.filter((p) => p.yIn < 2.05);
    expect(north.every((p) => p.xIn <= 2.11 || p.xIn >= 11.89)).toBe(true);
    expect(deskSvg(one)).not.toBe(deskSvg(doc));
    expect(pdfOps(one)).not.toBe(pdfOps(doc));
  });

  it("the Stroke weight of any wall shows on the desk and prints", () => {
    const doc = room();
    const ids = findSheet(doc, S)!.shapes.filter((s) => s.geom.kind === "wall").map((s) => s.id);
    const heavy = apply(doc, { type: "setShapeStroke", sheetId: S, shapeId: ids[2]!, stroke: { weightIn: 0.05 } });
    expect(deskSvg(heavy)).not.toBe(deskSvg(doc));
    expect(pdfOps(heavy)).not.toBe(pdfOps(doc));
    // A thinner pick on one wall of a joined room shows too, on that wall's faces only.
    const thin = apply(doc, { type: "setShapeStroke", sheetId: S, shapeId: ids[0]!, stroke: { weightIn: 0.008 } });
    expect(deskSvg(thin)).not.toBe(deskSvg(doc));
    expect(pdfOps(thin)).not.toBe(pdfOps(doc));
    const body = wallScene(findSheet(thin, S)!).bodies[0]!;
    expect(new Set(body.edges?.map((e) => e.weightIn))).toEqual(new Set([0.008, 0.02]));
  });

  it("a new wall takes the Wall tool's Next wall Fill", () => {
    const doc = apply(createProject({ name: "Next" }), { type: "createSheet", section: "B", buildingFloor: 1 });
    const hollow = apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2)], thicknessIn: 0.2, fill: { kind: "none" } });
    const wall = findSheet(hollow, S)!.shapes.find((s) => s.geom.kind === "wall")!;
    expect(wall.geom.kind === "wall" && wall.geom.fill).toBe("none");
    expect(wallScene(findSheet(hollow, S)!).fills ?? []).toEqual([]);
    const plain = apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2)], thicknessIn: 0.2 });
    expect(wallScene(findSheet(plain, S)!).fills?.length).toBe(1);
  });

  it("survives a save and reload", () => {
    const doc = withFill(room(), "hatch");
    const wall = findSheet(doc, S)!.shapes.find((s) => s.geom.kind === "wall")!;
    const back = parseWallGeom(JSON.parse(JSON.stringify(wall.geom)));
    expect(back.fill).toBe("hatch");
    expect(parseWallGeom({ ...JSON.parse(JSON.stringify(wall.geom)), fill: "bogus" }).fill).toBe("solid");
  });
});
