import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { findDimensionLink } from "../src/document/dimension-links.ts";
import type { DimensionGeom } from "../src/document/dimension.ts";
import type { WallGeom } from "../src/document/walls.ts";
import type { ZoneGeom } from "../src/document/zones.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** A room of four Walls with a door, a Zone inside it, and a Dimension tied to two wall corners. */
function roomSheet(): PlotDocument {
  let doc = apply(
    createProject({ name: "Dup" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawWalls", sheetId: "B1", points: [P(2, 2), P(10, 2), P(10, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
  );
  const north = findSheet(doc, "B1")!.shapes.find((s) => s.geom.kind === "wall" && (s.geom as WallGeom).a.yIn === 2 && (s.geom as WallGeom).b.yIn === 2)!;
  doc = apply(
    doc,
    { type: "editWalls", sheetId: "B1", edit: { op: "addOpening", shapeId: north.id, id: "d1", kind: "door", offsetIn: 3, widthIn: 1, side: 1 } },
    { type: "drawZone", sheetId: "B1", at: P(5, 5), name: "Lobby" },
  );
  const sheet = findSheet(doc, "B1")!;
  return apply(doc, {
    type: "drawDimension",
    sheetId: "B1",
    a: P(2, 2),
    b: P(10, 2),
    angleRad: 0,
    offsetIn: -0.5,
    aLink: findDimensionLink(sheet, [], P(2, 2)),
    bLink: findDimensionLink(sheet, [], P(10, 2)),
  });
}

describe("Duplicate Sheet with walls, openings, zones and dimensions", () => {
  it("copies every element with new ids and keeps the Dimension tied to the copied walls", () => {
    const doc = apply(roomSheet(), { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false });
    const src = findSheet(doc, "B1")!;
    const dup = findSheet(doc, "B2")!;
    const kinds = (shapes: typeof src.shapes) => shapes.map((s) => s.geom.kind).sort();
    expect(kinds(dup.shapes)).toEqual(kinds(src.shapes));
    const srcIds = new Set(src.shapes.map((s) => s.id));
    expect(dup.shapes.every((s) => !srcIds.has(s.id))).toBe(true);
    expect(dup.name).toBe("Sheet B02");
    expect(dup.titleBlock.drawingTitle).toBe("Sheet B02");
    const door = dup.shapes.flatMap((s) => (s.geom.kind === "wall" ? (s.geom as WallGeom).openings : []));
    expect(door).toHaveLength(1);
    expect((dup.shapes.find((s) => s.geom.kind === "zone")!.geom as ZoneGeom).name).toBe("Lobby");
    const dim = dup.shapes.find((s) => s.geom.kind === "dimension")!.geom as DimensionGeom;
    const dupIds = new Set(dup.shapes.map((s) => s.id));
    for (const link of [dim.aLink, dim.bLink]) {
      expect(link && link.kind !== "device" ? dupIds.has(link.shapeId) : false).toBe(true);
    }
  });

  it("ties a Dimension on a Device to the Device's copy, or drops the tie without Devices", () => {
    let doc = apply(roomSheet(), { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 5 });
    const sheet = findSheet(doc, "B1")!;
    const device = doc.devices.find((d) => d.placement.kind === "placed")!;
    doc = apply(doc, { type: "drawDimension", sheetId: "B1", a: P(6, 5), b: P(10, 5), angleRad: 0, offsetIn: 0.5, aLink: findDimensionLink(sheet, doc.devices, P(6, 5)) });
    const linkOf = (d: PlotDocument, id: string) => {
      const dims = findSheet(d, id)!.shapes.filter((s) => s.geom.kind === "dimension").map((s) => s.geom as DimensionGeom);
      return dims.find((g) => g.a.yIn === 5)!.aLink;
    };
    expect(linkOf(doc, "B1")).toEqual({ kind: "device", deviceId: device.id });
    const withDevices = apply(doc, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true });
    const copy = withDevices.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === "B2")!;
    expect(linkOf(withDevices, "B2")).toEqual({ kind: "device", deviceId: copy.id });
    const without = apply(doc, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false });
    expect(linkOf(without, "B2")).toBeNull();
  });

  it("moves the copied Dimension with a copied wall, and leaves the original alone", () => {
    let doc = apply(roomSheet(), { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false });
    const dup = findSheet(doc, "B2")!;
    const dim = dup.shapes.find((s) => s.geom.kind === "dimension")!.geom as DimensionGeom;
    const tied = dim.aLink && dim.aLink.kind !== "device" ? dim.aLink.shapeId : "";
    doc = apply(doc, { type: "moveShapes", sheetId: "B2", shapeIds: [tied], dxIn: 0, dyIn: 1 });
    const moved = findSheet(doc, "B2")!.shapes.find((s) => s.geom.kind === "dimension")!.geom as DimensionGeom;
    const original = findSheet(doc, "B1")!.shapes.find((s) => s.geom.kind === "dimension")!.geom as DimensionGeom;
    expect(moved.a.yIn).not.toBeCloseTo(2, 3);
    expect(original.a.yIn).toBeCloseTo(2, 6);
    expect(moved.aLink).not.toBeNull();
  });
});
