import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { createHistory } from "../src/document/history.ts";
import type { WallGeom } from "../src/document/walls.ts";
import { zoneLabelPoint, type ZoneGeom } from "../src/document/zones.ts";
import { distanceToShape } from "../src/document/shapes.ts";

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function base(): Doc {
  return applyAction({ document: createProject({ name: "Walls" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function walls(document: Doc) {
  return (findSheet(document, S)?.shapes ?? []).filter((shape) => shape.geom.kind === "wall") as { id: string; layerId: string; geom: WallGeom }[];
}

function room(): Doc {
  return apply(base(), { type: "drawWalls", sheetId: S, points: [P(2, 2), P(10, 2), P(10, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
}

describe("Walls", () => {
  it("draws a closed room as four joined walls on the Walls layer in one action", () => {
    const doc = room();
    expect(walls(doc)).toHaveLength(4);
    expect(walls(doc).every((w) => w.layerId === "layer-walls" && w.geom.thicknessIn === 0.2)).toBe(true);
    expect(walls(doc)[3]!.geom.b).toEqual(P(2, 2));
  });

  it("refuses a wall on a locked Walls layer and a wall too thin", () => {
    const locked = apply(base(), { type: "setSheetLayerLocked", sheetId: S, layerId: "layer-walls", locked: true });
    expect(() => apply(locked, { type: "drawWalls", sheetId: S, points: [P(1, 1), P(3, 1)] })).toThrow(/locked/);
    expect(() => apply(base(), { type: "drawWalls", sheetId: S, points: [P(1, 1), P(3, 1)], thicknessIn: 0.001 })).toThrow(/thin/);
    expect(() => apply(base(), { type: "drawWalls", sheetId: S, points: [P(1, 1), P(1, 1)] })).toThrow();
  });

  it("stretches the two joined sides when one side of a room moves", () => {
    const doc = room();
    const east = walls(doc)[1]!;
    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: [east.id], dxIn: 2, dyIn: 0 });
    const [north, e, south] = walls(moved);
    expect(e!.geom.a).toEqual(P(12, 2));
    expect(north!.geom.b).toEqual(P(12, 2));
    expect(south!.geom.a).toEqual(P(12, 8));
  });

  it("drags a corner and both walls at that corner follow", () => {
    const doc = room();
    const north = walls(doc)[0]!;
    const next = apply(doc, { type: "setShapeEnd", sheetId: S, shapeId: north.id, end: "b", point: P(11, 1) });
    expect(walls(next)[1]!.geom.a).toEqual(P(11, 1));
  });

  it("sets thickness and length from the panel", () => {
    const doc = room();
    const ids = walls(doc).map((w) => w.id);
    const thick = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "thickness", shapeIds: ids, thicknessIn: 0.3 } });
    expect(walls(thick).every((w) => w.geom.thicknessIn === 0.3)).toBe(true);
    const long = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "length", shapeId: ids[0]!, lengthIn: 10 } });
    expect(walls(long)[0]!.geom.b).toEqual(P(12, 2));
    expect(walls(long)[1]!.geom.a).toEqual(P(12, 2));
  });
});

describe("Openings", () => {
  function withDoor(): Doc {
    const doc = room();
    const north = walls(doc)[0]!;
    return apply(doc, { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: north.id, id: "d1", kind: "door", offsetIn: 4, widthIn: 1, side: 1 } });
  }

  it("hosts a door on its wall and moves with the wall", () => {
    const doc = withDoor();
    const north = walls(doc)[0]!;
    expect(north.geom.openings).toHaveLength(1);
    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: walls(doc).map((w) => w.id), dxIn: 1, dyIn: 1 });
    expect(walls(moved)[0]!.geom.openings[0]!.offsetIn).toBe(4);
    expect(walls(moved)[0]!.geom.a).toEqual(P(3, 3));
  });

  it("flips the swing, changes width and kind, clamps to the wall, and deletes", () => {
    let doc = withDoor();
    const id = walls(doc)[0]!.id;
    doc = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "setOpening", shapeId: id, openingId: "d1", patch: { side: -1, hinge: "end", widthIn: 1.5, kind: "double" } } });
    expect(walls(doc)[0]!.geom.openings[0]).toMatchObject({ side: -1, hinge: "end", widthIn: 1.5, kind: "double" });
    doc = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "setOpening", shapeId: id, openingId: "d1", patch: { offsetIn: 100 } } });
    expect(walls(doc)[0]!.geom.openings[0]!.offsetIn).toBeCloseTo(8 - 0.75, 6);
    expect(() => apply(doc, { type: "editWalls", sheetId: S, edit: { op: "setOpening", shapeId: id, openingId: "d1", patch: { widthIn: 50 } } })).toThrow(/wider/);
    doc = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "deleteOpening", shapeId: id, openingId: "d1" } });
    expect(walls(doc)[0]!.geom.openings).toHaveLength(0);
  });

  it("moves a door onto another wall", () => {
    const doc = withDoor();
    const [north, east] = walls(doc);
    const next = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "moveOpening", shapeId: north!.id, openingId: "d1", toShapeId: east!.id, offsetIn: 3 } });
    expect(walls(next)[0]!.geom.openings).toHaveLength(0);
    expect(walls(next)[1]!.geom.openings[0]).toMatchObject({ id: "d1", offsetIn: 3 });
  });

  it("refuses door edits on a locked Openings layer", () => {
    const doc = apply(withDoor(), { type: "setSheetLayerLocked", sheetId: S, layerId: "layer-openings", locked: true });
    expect(() => apply(doc, { type: "editWalls", sheetId: S, edit: { op: "deleteOpening", shapeId: walls(doc)[0]!.id, openingId: "d1" } })).toThrow(/locked/);
  });

  it("keeps its doors when the wall is turned, mirrored or copied", () => {
    const doc = withDoor();
    const north = walls(doc)[0]!;
    const turned = apply(doc, { type: "rotateShape", sheetId: S, shapeId: north.id, deg: 90 });
    const door = walls(turned)[0]!.geom.openings[0]!;
    // Close, not exact: the 11x17 scale (24/11) leaves float noise in the world-inch round trip.
    expect(door.id).toBe("d1");
    expect(door.offsetIn).toBeCloseTo(4, 9);
    expect(door.widthIn).toBeCloseTo(1, 9);
    const mirrored = apply(doc, { type: "mirrorShape", sheetId: S, shapeId: north.id, a: P(0, 5), b: P(20, 5) });
    expect(walls(mirrored)[0]!.geom.a.yIn).toBeCloseTo(8, 6);
    expect(walls(mirrored)[0]!.geom.openings).toHaveLength(1);
    const copied = apply(doc, { type: "copyShape", sheetId: S, shapeId: north.id, dxIn: 0, dyIn: 3 });
    expect(walls(copied)).toHaveLength(5);
    expect(walls(copied)[4]!.geom.openings[0]!.offsetIn).toBe(4);
  });

  it("round-trips walls, openings and zones through the .plt", () => {
    const doc = apply(withDoor(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Lobby" });
    const back = parsePlot(serializePlot(doc));
    expect(findSheet(back, S)!.shapes).toEqual(findSheet(doc, S)!.shapes);
  });

  it("undoes a whole room in one step", () => {
    const history = createHistory();
    const start = base();
    history.checkpoint({ document: start, label: "start", policy: "normal" });
    const doc = room();
    history.checkpoint({ document: doc, label: "Draw Walls", policy: "normal" });
    expect(walls(history.undo()!.document)).toHaveLength(0);
  });
});

describe("Zones", () => {
  it("follows its Walls: moving a side or thickening them refits the outline and area", () => {
    const doc = apply(room(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Lobby" });
    const east = walls(doc).find((w) => w.geom.a.xIn === 10 && w.geom.b.xIn === 10)!;
    const zoneOf = (d: Doc) => findSheet(d, S)!.shapes.find((s) => s.geom.kind === "zone")!.geom as ZoneGeom;
    const moved = apply(doc, { type: "moveShapes", sheetId: S, shapeIds: [east.id], dxIn: 2, dyIn: 0 });
    expect(Math.max(...zoneOf(moved).points.map((p) => p.xIn))).toBeCloseTo(11.9, 6);
    expect(zoneOf(moved).name).toBe("Lobby");
    const thick = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "thickness", shapeIds: walls(doc).map((w) => w.id), thicknessIn: 0.4 } });
    expect(Math.min(...zoneOf(thick).points.map((p) => p.xIn))).toBeCloseTo(2.2, 6);
  });

  it("finds the room from one click inside, at the inside faces", () => {
    const doc = apply(room(), { type: "drawZone", sheetId: S, at: P(5, 5) });
    const zone = findSheet(doc, S)!.shapes.at(-1)!;
    expect(zone.layerId).toBe("layer-zones");
    const geom = zone.geom as ZoneGeom;
    expect(geom.name).toBe("Room 1");
    const xs = geom.points.map((p) => p.xIn);
    expect(Math.min(...xs)).toBeCloseTo(2.1, 6);
    expect(Math.max(...xs)).toBeCloseTo(9.9, 6);
  });

  it("sets the tag clear of a partition, and a Zone is picked by its floor only", () => {
    const doc = apply(room(), { type: "drawWalls", sheetId: S, points: [P(6, 2), P(6, 6)], thicknessIn: 0.2 }, { type: "drawZone", sheetId: S, at: P(3, 5) });
    const zone = findSheet(doc, S)!.shapes.at(-1)!;
    const at = zoneLabelPoint((zone.geom as ZoneGeom).points);
    expect(Math.abs(at.xIn - 6)).toBeGreaterThan(0.5);
    expect(distanceToShape(P(5, 5), zone)).toBe(0);
    expect(distanceToShape(P(2, 5), zone)).toBe(Number.POSITIVE_INFINITY);
  });

  it("refuses a click outside any closed room", () => {
    expect(() => apply(room(), { type: "drawZone", sheetId: S, at: P(15, 15) })).toThrow(/inside a room/);
  });
});

describe("Issue prints walls as on screen", () => {
  it("fills the wall body gray (Solid) with the room left open, cuts the door, and draws its swing", async () => {
    const doc = apply(room(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Lobby" });
    const north = walls(doc)[0]!;
    const withDoor = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: north.id, kind: "door", offsetIn: 4, widthIn: 1 } });
    const text = Array.from(await renderIssuePdf(withDoor), (b) => String.fromCharCode(b)).join("");
    // Solid walls fill gray (wall-fill.test.ts), even-odd so the room stays open, then the outline.
    expect(text).toMatch(/0.729 0.729 0.729 rg\n[^\n]* h f\*/);
    expect(text).toMatch(/ h s/);
    expect(text).toMatch(/1 1 1 rg/);
    // The door leaf and its quarter arc (a Bezier) are drawn.
    expect(text).toMatch(/ c S/);
    expect(text).toContain("(Lobby) Tj");
    const hidden = apply(withDoor, { type: "setSheetLayerHidden", sheetId: S, layerId: "layer-walls", hidden: true }, { type: "setSheetLayerHidden", sheetId: S, layerId: "layer-zones", hidden: true });
    const plain = Array.from(await renderIssuePdf(hidden), (b) => String.fromCharCode(b)).join("");
    expect(plain).not.toMatch(/0.729 0.729 0.729 rg\n[^\n]* h f\*/);
    expect(plain).not.toContain("(Lobby) Tj");
  });
});
