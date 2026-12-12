import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, serializePlot } from "../src/document/index.ts";
import { shoelace } from "../src/document/hatch-region.ts";
import { LAYER_WALLS } from "../src/document/walls.ts";
import { lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { viewCone } from "../src/document/view-cone-geometry.ts";
import { planWalls } from "../src/document/view-cone-resolve.ts";
import { flatConeFills } from "../src/document/view-cone-flat.ts";
import type { Shape } from "../src/document/shapes.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });
const apply = (document: Doc, ...actions: Action[]): Doc => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const blank = (): Doc => applyAction({ document: createProject({ name: "ConeHatch" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
const shapes = (doc: Doc): readonly Shape[] => findSheet(doc, S)!.shapes;
const hatchGeom = (doc: Doc) =>
  shapes(doc).find((s) => s.geom.kind === "polyline" && s.geom.region === "hatch")!.geom as Extract<Shape["geom"], { kind: "polyline" }>;

describe("view cone wall clipping (#584)", () => {
  const CD43 = lensForProduct("Verkada CD43")!;
  const QUARTER = 0.25 / 12;

  it("clips a CD43 Observe cone and its DORI bands crisply at L-shaped walls", () => {
    const apex = P(8, 8);
    // L-shaped walls crossing the left side of the 101° cone aimed straight up (heading 0).
    const topWall: [typeof apex, typeof apex] = [P(5, 5), P(7, 5)];
    const rightWall: [typeof apex, typeof apex] = [P(7, 5), P(7, 7)];
    const cone = viewCone({
      lens: CD43,
      view: { headingDeg: 0, purpose: "observe" },
      heightM: 2.74,
      paperInPerWorldIn: QUARTER,
      apex,
      walls: [topWall, rightWall],
      bands: true,
    })!;
    const poly = cone.polygons[0]!;
    // Every vertex inside the angular sector of the L-wall must stop on or before the wall, never behind it.
    // Specifically, no cone vertex can lie strictly past the L-wall in the region x < 7 && y < 5 behind topWall/rightWall
    // along sight lines that pass through the L-wall (headings between corner (5,5) and corner (7,7)).
    const behindL = poly.filter((pt) => {
      const dx = pt.xIn - apex.xIn;
      const dy = pt.yIn - apex.yIn;
      const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
      // Corner (5,5) is at atan2(-3, 3) = 315°, corner (7,7) is at atan2(-1, 1) = 315°,
      // corner (7,5) is at atan2(-1, 3) = 341.565°. Sight lines between 315.1° and 341.4° must hit topWall (y >= 5).
      return deg > 315.1 && deg < 341.4 && pt.yIn < 5 - 1e-4;
    });
    expect(behindL).toEqual([]);
    // Must include the exact L-corner (7, 5) on the clipped cone polygon.
    expect(poly.some((pt) => Math.hypot(pt.xIn - 7, pt.yIn - 5) < 1e-3)).toBe(true);
    // Unblocked rays to the right (heading +20°) still reach full Observe distance (> 10 in at 1/4"=1').
    const rightReach = Math.max(...poly.filter((pt) => pt.xIn > apex.xIn).map((pt) => Math.hypot(pt.xIn - apex.xIn, pt.yIn - apex.yIn)));
    expect(rightReach).toBeGreaterThan(10);
    // DORI bands reaching past the wall are also clipped.
    expect((cone.bands ?? []).length).toBeGreaterThan(0);
    for (const band of cone.bands ?? []) {
      const bandBehind = band.polygons[0]!.filter((pt) => {
        const deg = ((Math.atan2(pt.xIn - apex.xIn, -(pt.yIn - apex.yIn)) * 180) / Math.PI + 360) % 360;
        return deg > 315.1 && deg < 341.4 && pt.yIn < 5 - 1e-4;
      });
      expect(bandBehind).toEqual([]);
    }
  });

  it("clips a narrow wall (< 3° angular span) that would slip between coarse 3° arc rays", () => {
    const apex = P(8, 8);
    // At 10 in straight up, a 0.25 in wide pillar spans only ~1.43° (< 3° ARC_STEP_DEG).
    // Position it off-center at x = 8.15..8.40 so it falls strictly between the 0° and ~2.97° arc rays.
    const pillar: [typeof apex, typeof apex] = [P(8.15, 4), P(8.30, 4)];
    const cone = viewCone({
      lens: CD43,
      view: { headingDeg: 0, purpose: "observe" },
      heightM: 2.74,
      paperInPerWorldIn: QUARTER,
      apex,
      walls: [pillar],
    })!;
    const poly = cone.polygons[0]!;
    // Both endpoints of the narrow pillar must appear on the clipped polygon.
    expect(poly.some((pt) => Math.hypot(pt.xIn - 8.15, pt.yIn - 4) < 1e-3)).toBe(true);
    expect(poly.some((pt) => Math.hypot(pt.xIn - 8.30, pt.yIn - 4) < 1e-3)).toBe(true);
  });

  it("clips a 360° fisheye cone cleanly and unions multiple clipped cones via flatConeFills", () => {
    const CF83 = lensForProduct("Verkada CF83-E")!;
    const apex = P(5, 5);
    const wall: [typeof apex, typeof apex] = [P(6, 3), P(6, 7)];
    const c1 = viewCone({ lens: CF83, view: { headingDeg: 0 }, heightM: 3, paperInPerWorldIn: QUARTER, apex, walls: [wall] })!;
    const c2 = viewCone({ lens: CF83, view: { headingDeg: 0 }, heightM: 3, paperInPerWorldIn: QUARTER, apex: P(5.2, 5.2), walls: [wall] })!;
    // No vertex of c1 between corners (6,3) and (6,7) should cross x = 6.
    const crossed = c1.polygons[0]!.filter((pt) => pt.yIn > 3.05 && pt.yIn < 6.95 && pt.xIn > 6 + 1e-4);
    expect(crossed).toEqual([]);
    const merged = flatConeFills([
      { rings: c1.polygons, alpha: 0.1, color: "#0ea5e9" },
      { rings: c2.polygons, alpha: 0.1, color: "#0ea5e9" },
    ]);
    expect(merged.length).toBe(1);
    expect(merged[0]!.rings.length).toBeGreaterThan(0);
  });

  it("excludes walls on hidden layers from planWalls", async () => {
    const { setLayerStateOn } = await import("../src/document/layers.ts");
    const doc = apply(
      blank(),
      { type: "drawWall", sheetId: S, a: P(5, 5), b: P(7, 5), thicknessIn: 0.125 },
    );
    const sheet = findSheet(doc, S)!;
    expect(planWalls(sheet)).toHaveLength(1);
    const hiddenSheet = { ...sheet, layerStates: setLayerStateOn(sheet.layerStates, LAYER_WALLS, { hidden: true }) };
    expect(planWalls(hiddenSheet)).toHaveLength(0);
  });
});

describe("hatch follows moved boundary walls (#585)", () => {
  it("retraces a room hatch when the bottom wall is dragged outward (with door on top wall and after reload)", () => {
    let doc = apply(
      blank(),
      { type: "drawWalls", sheetId: S, points: [P(2, 2), P(6, 2), P(6, 5)], thicknessIn: 0.125 },
    );
    const topWall = shapes(doc)[0]!.id;
    doc = apply(
      doc,
      { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: topWall, kind: "door", offsetIn: 2, widthIn: 0.75 } },
      { type: "drawWalls", sheetId: S, points: [P(6, 5), P(2, 5), P(2, 2)], thicknessIn: 0.125 },
      { type: "drawHatch", sheetId: S, at: P(4, 3.5) },
    );
    doc = parsePlot(serializePlot(doc));
    const bottomWall = shapes(doc)[2]!.id;
    const beforeMaxY = Math.max(...hatchGeom(doc).points.map((p) => p.yIn));
    expect(beforeMaxY).toBeCloseTo(4.9375, 4);

    // Simulate incremental pointer drag frames + (0, 0) release.
    let moved = doc;
    for (let i = 0; i < 5; i += 1) {
      moved = apply(moved, { type: "moveShapes", sheetId: S, shapeIds: [bottomWall], dxIn: 0, dyIn: 0.05 });
    }
    moved = apply(moved, { type: "moveShapes", sheetId: S, shapeIds: [bottomWall], dxIn: 0, dyIn: 0 });
    expect(hatchGeom(moved).boundBy).toEqual(["walls"]);
    const afterMaxY = Math.max(...hatchGeom(moved).points.map((p) => p.yIn));
    expect(afterMaxY).toBeCloseTo(5.1875, 4);
  });

  it("stretches face-snapped perpendicular walls and keeps the hatch bound when the bottom wall moves", () => {
    let doc = apply(
      blank(),
      { type: "drawWall", sheetId: S, a: P(2, 2), b: P(6, 2), thicknessIn: 0.125 },
      { type: "drawWall", sheetId: S, a: P(6, 2), b: P(6, 5), thicknessIn: 0.125 },
      // Bottom wall snapped to the inner face of the side walls (x = 5.9375 and 2.0625) instead of centerlines (6 and 2).
      { type: "drawWall", sheetId: S, a: P(5.9375, 5), b: P(2.0625, 5), thicknessIn: 0.125 },
      { type: "drawWall", sheetId: S, a: P(2, 5), b: P(2, 2), thicknessIn: 0.125 },
      { type: "drawHatch", sheetId: S, at: P(4, 3.5) },
    );
    const bottomWall = shapes(doc)[2]!.id;
    let moved = doc;
    for (let i = 0; i < 5; i += 1) {
      moved = apply(moved, { type: "moveShapes", sheetId: S, shapeIds: [bottomWall], dxIn: 0, dyIn: 0.05 });
    }
    expect(hatchGeom(moved).boundBy).toEqual(["walls"]);
    const afterMaxY = Math.max(...hatchGeom(moved).points.map((p) => p.yIn));
    expect(afterMaxY).toBeCloseTo(5.1875, 4);
  });

  it("retraces a wall-bounded hatch with an island inside instead of unbinding it", () => {
    let doc = apply(
      blank(),
      { type: "drawWalls", sheetId: S, points: [P(2, 2), P(6, 2), P(6, 5), P(2, 5)], closed: true, thicknessIn: 0.125 },
      // Small island rectangle off to one side of the room (does not contain the room midpoint).
      { type: "drawRectangle", sheetId: S, a: P(2.4, 2.4), b: P(3.0, 3.0) },
      { type: "drawHatch", sheetId: S, at: P(4.5, 3.5) },
    );
    const bottomWall = shapes(doc)[2]!.id;
    expect(hatchGeom(doc).boundBy).toContain("walls");
    expect(hatchGeom(doc).holes).toHaveLength(1);

    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: [bottomWall], dxIn: 0, dyIn: 0.25 });
    expect(hatchGeom(moved).boundBy).toContain("walls");
    expect(hatchGeom(moved).holes).toHaveLength(1);
    const afterMaxY = Math.max(...hatchGeom(moved).points.map((p) => p.yIn));
    expect(afterMaxY).toBeCloseTo(5.1875, 4);
  });

  it("follows when all four room walls move together or when a wall moves past the old midpoint", () => {
    const doc = apply(
      blank(),
      { type: "drawWalls", sheetId: S, points: [P(2, 2), P(6, 2), P(6, 5), P(2, 5)], closed: true, thicknessIn: 0.125 },
      { type: "drawHatch", sheetId: S, at: P(4, 3.5) },
    );
    const wallIds = shapes(doc).filter((s) => s.geom.kind === "wall").map((s) => s.id);
    const shifted = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: wallIds, dxIn: 3, dyIn: 2 });
    expect(hatchGeom(shifted).boundBy).toEqual(["walls"]);
    expect(Math.min(...hatchGeom(shifted).points.map((p) => p.xIn))).toBeCloseTo(5.0625, 4);
    expect(Math.max(...hatchGeom(shifted).points.map((p) => p.yIn))).toBeCloseTo(6.9375, 4);

    // Shrink bottom wall upward past the old midpoint (3.5 -> 3.0): hatch shrinks cleanly inside the remaining room.
    const bottomWall = wallIds[2]!;
    const shrunk = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: [bottomWall], dxIn: 0, dyIn: -2 });
    expect(hatchGeom(shrunk).boundBy).toEqual(["walls"]);
    expect(Math.max(...hatchGeom(shrunk).points.map((p) => p.yIn))).toBeCloseTo(2.9375, 4);
    expect(Math.abs(shoelace(hatchGeom(shrunk).points))).toBeGreaterThan(2);
  });
});
