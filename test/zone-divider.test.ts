import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { createHistory, historyLabel } from "../src/document/history.ts";
import { withDeviceField } from "../src/document/device.ts";
import { ringArea, zoneNameAt, type ZoneGeom } from "../src/document/zones.ts";

/**
 * Rayon's Location divider (DV) as Plot's fourth Elements tool: a line that bounds
 * Zones like a Wall's face, splits a Zone it crosses, and moves a Device's
 * Location to the piece it now sits in. src/document/zone-divide.ts.
 */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** A 10 x 6 open floor inside 0.2 in walls: inside faces 2.1..11.9 by 2.1..7.9. */
function openOffice(): Doc {
  const doc = applyAction({ document: createProject({ name: "Divider" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
}

function zones(doc: Doc): { id: string; geom: ZoneGeom }[] {
  return findSheet(doc, S)!.shapes.filter((s) => s.geom.kind === "zone") as { id: string; geom: ZoneGeom }[];
}

function dividers(doc: Doc) {
  return findSheet(doc, S)!.shapes.filter((s) => s.geom.kind === "divider");
}

describe("Location divider bounds Zones like a Wall", () => {
  it("makes a Zone from one click inside walls plus a divider", () => {
    // Wall face to wall face at x = 5: the open office's west end is its own room.
    const doc = apply(openOffice(), { type: "drawZoneDivider", sheetId: S, a: P(5, 2.1), b: P(5, 7.9) });
    expect(dividers(doc)).toHaveLength(1);
    expect(dividers(doc)[0]!.layerId).toBe("layer-zones");
    const west = apply(doc, { type: "drawZone", sheetId: S, at: P(3, 5), name: "Reception" });
    const zone = zones(west)[0]!.geom;
    expect(Math.max(...zone.points.map((p) => p.xIn))).toBeCloseTo(5, 1);
    expect(Math.min(...zone.points.map((p) => p.xIn))).toBeCloseTo(2.1, 6);
    const east = apply(west, { type: "drawZone", sheetId: S, at: P(9, 5) });
    expect(Math.min(...zones(east)[1]!.geom.points.map((p) => p.xIn))).toBeCloseTo(5, 1);
  });

  it("closes an open side of a room that the architect left without a wall", () => {
    const doc = applyAction({ document: createProject({ name: "U" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    // A U of walls, open along the south; the divider closes it.
    const u = apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 8), P(2, 2), P(8, 2), P(8, 8)], thicknessIn: 0.2 });
    expect(() => apply(u, { type: "drawZone", sheetId: S, at: P(5, 5) })).toThrow(/closed/);
    const closed = apply(u, { type: "drawZoneDivider", sheetId: S, a: P(2, 8), b: P(8, 8) }, { type: "drawZone", sheetId: S, at: P(5, 5) });
    expect(zones(closed)).toHaveLength(1);
  });
});

describe("drawing a divider across a Zone splits it", () => {
  it("keeps the name on the larger piece and names the other the next Room", () => {
    const lobby = apply(openOffice(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Open Office" });
    const split = apply(lobby, { type: "drawZoneDivider", sheetId: S, a: P(9, 2.1), b: P(9, 7.9), zoneIds: ["z2"] });
    const [big, small] = zones(split);
    expect(big!.id).toBe(zones(lobby)[0]!.id);
    expect(big!.geom.name).toBe("Open Office");
    expect(small!.id).toBe("z2");
    expect(small!.geom.name).toBe("Room 2");
    expect(ringArea(big!.geom.points)).toBeGreaterThan(ringArea(small!.geom.points));
    // The new Zone is last, so the draw picks it and he can name it at once.
    expect(findSheet(split, S)!.shapes.at(-1)!.id).toBe("z2");
  });

  it("splits twice, and a divider across two Zones splits both", () => {
    const one = apply(openOffice(), { type: "drawZoneDivider", sheetId: S, a: P(7, 2.1), b: P(7, 7.9) });
    const two = apply(one, { type: "drawZone", sheetId: S, at: P(4, 5), name: "West" }, { type: "drawZone", sheetId: S, at: P(10, 5), name: "East" });
    const across = apply(two, { type: "drawZoneDivider", sheetId: S, a: P(2.1, 5), b: P(11.9, 5) });
    expect(zones(across).map((z) => z.geom.name).sort()).toEqual(["East", "Room 3", "Room 4", "West"]);
    const again = apply(across, { type: "drawZoneDivider", sheetId: S, a: P(4, 2.1), b: P(4, 5) });
    expect(zones(again)).toHaveLength(5);
  });

  it("leaves the Zone whole when the divider stops short", () => {
    const lobby = apply(openOffice(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Lobby" });
    const short = apply(lobby, { type: "drawZoneDivider", sheetId: S, a: P(6, 2.1), b: P(6, 5) });
    expect(zones(short)).toHaveLength(1);
    expect(dividers(short)).toHaveLength(1);
    expect(ringArea(zones(short)[0]!.geom.points)).toBeCloseTo(ringArea(zones(lobby)[0]!.geom.points), 6);
  });

  it("gives a Device the name of the piece it now sits in", () => {
    let doc = apply(openOffice(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Open Office" });
    doc = apply(doc, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 5 }, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 10.5, yIn: 5 });
    doc = { ...doc, devices: doc.devices.map((d) => withDeviceField(d, "location", "Open Office")) };
    const split = apply(doc, { type: "drawZoneDivider", sheetId: S, a: P(9, 2.1), b: P(9, 7.9) });
    expect(split.devices.map((d) => d.fields?.location)).toEqual(["Open Office", "Room 2"]);
    // A blank Location reads the Zone it sits in, so it follows the split too.
    expect(zoneNameAt(findSheet(split, S)!.shapes, P(10.5, 5))).toBe("Room 2");
    expect(zoneNameAt(findSheet(split, S)!.shapes, P(4, 5))).toBe("Open Office");
  });

  it("is one undo step, split included, and named Location divider", () => {
    const lobby = apply(openOffice(), { type: "drawZone", sheetId: S, at: P(5, 5), name: "Lobby" });
    const history = createHistory();
    history.checkpoint({ document: lobby, label: "start", policy: "normal" });
    const action: Action = { type: "drawZoneDivider", sheetId: S, a: P(9, 2.1), b: P(9, 7.9) };
    const split = apply(lobby, action);
    expect(historyLabel(action)).toBe("Location divider");
    history.checkpoint({ document: split, label: "Location divider", policy: "normal" });
    const undone = history.undo()!.document;
    expect(zones(undone)).toHaveLength(1);
    expect(dividers(undone)).toHaveLength(0);
    expect(zones(history.redo()!.document)).toHaveLength(2);
  });

  it("refuses on a locked Zones Layer, and survives the .plt", () => {
    const locked = apply(openOffice(), { type: "setSheetLayerLocked", sheetId: S, layerId: "layer-zones", locked: true });
    expect(() => apply(locked, { type: "drawZoneDivider", sheetId: S, a: P(5, 2.1), b: P(5, 7.9) })).toThrow(/locked/);
    const doc = apply(openOffice(), { type: "drawZoneDivider", sheetId: S, a: P(5, 2.1), b: P(5, 7.9) });
    expect(findSheet(parsePlot(serializePlot(doc)), S)!.shapes).toEqual(findSheet(doc, S)!.shapes);
  });

  it("does not print: the Issue PDF is the same with or without it", async () => {
    const doc = openOffice();
    const withDivider = apply(doc, { type: "drawZoneDivider", sheetId: S, a: P(5, 2.1), b: P(5, 7.9) });
    const size = async (d: Doc) => (await renderIssuePdf(d)).length;
    expect(await size(withDivider)).toBe(await size(doc));
  });
});
