import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, renderIssuePdf, serializePlot } from "../src/document/index.ts";
import { doorTag, DOOR_TAG_H_IN, wallFrame } from "../src/document/openings.ts";
import { doorGroups } from "../src/document/door-groups.ts";
import { wallScene, zoneTagLines } from "../src/document/wall-scene.ts";
import { cleanDoorNumber, DOOR_NUMBER_MAX, type Opening, type WallGeom } from "../src/document/walls.ts";
import { parseZoneGeom, zoneNameAt, zoneRoomLabel, type ZoneGeom } from "../src/document/zones.ts";
import { zoneRoomsOf } from "../src/document/auto-location.ts";
import type { Device } from "../src/document/device.ts";
import { parseShape } from "../src/document/shapes.ts";

/**
 * Door numbers on Openings (a tag by the leaf, on the swing side, upright)
 * and room numbers on Zones (a line under the name, and "NAME NUMBER" as the
 * schedules' Location). Old PLTs load unchanged; bad values drop on read.
 */

type Doc = ReturnType<typeof createProject>;
type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: Doc, ...actions: Action[]): Doc {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** A 10 x 6 room with a door on its south wall, and a Zone named Office. */
function room(): Doc {
  const doc = apply(createProject({ name: "Numbers" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  const walled = apply(doc, { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 });
  const south = findSheet(walled, S)!.shapes.find((s) => s.geom.kind === "wall" && s.geom.a.yIn === 8)!;
  return apply(
    walled,
    { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: south.id, id: "door-1", kind: "door", offsetIn: 5, widthIn: 0.75, side: 1 } },
    { type: "drawZone", sheetId: S, at: P(5, 5), name: "Office" },
  );
}

function door(doc: Doc): { wall: WallGeom; wallId: string; opening: Opening } {
  const shape = findSheet(doc, S)!.shapes.find((s) => s.geom.kind === "wall" && s.geom.openings.length > 0)!;
  const wall = shape.geom as WallGeom;
  return { wall, wallId: shape.id, opening: wall.openings[0]! };
}

function zone(doc: Doc): { id: string; geom: ZoneGeom } {
  return findSheet(doc, S)!.shapes.find((s) => s.geom.kind === "zone") as { id: string; geom: ZoneGeom };
}

function numberDoor(doc: Doc, number: string): Doc {
  const { wallId, opening } = door(doc);
  return apply(doc, { type: "editWalls", sheetId: S, edit: { op: "setOpening", shapeId: wallId, openingId: opening.id, patch: { number } } });
}

describe("door numbers", () => {
  it("sets, trims, cuts to fit, and clears with an empty number", () => {
    const doc = numberDoor(room(), "  104A ");
    expect(door(doc).opening.number).toBe("104A");
    expect(door(numberDoor(doc, "")).opening.number).toBeUndefined();
    expect(door(numberDoor(doc, "1234567890ABC")).opening.number).toHaveLength(DOOR_NUMBER_MAX);
    expect(cleanDoorNumber(42)).toBe("");
  });

  it("drops the number when the door becomes a window", () => {
    const doc = numberDoor(room(), "104A");
    const { wallId, opening } = door(doc);
    const window = apply(doc, { type: "editWalls", sheetId: S, edit: { op: "setOpening", shapeId: wallId, openingId: opening.id, patch: { kind: "window" } } });
    expect(door(window).opening.number).toBeUndefined();
    expect(doorTag(door(window).wall, door(window).opening)).toBeNull();
  });

  it("sits on the swing side, just past the swing, as Schneider's sets tag a door", () => {
    const { wall, opening } = door(numberDoor(room(), "104A"));
    const tag = doorTag(wall, opening)!;
    const f = wallFrame(wall);
    // How far the tag stands off the wall's center line, toward the side it swings to.
    const across = (tag.at.xIn - wall.a.xIn) * f.n.xIn + (tag.at.yIn - wall.a.yIn) * f.n.yIn;
    expect(Math.sign(across)).toBe(opening.side);
    // The pill's near edge clears the leaf's full swing, so the arc never runs through it.
    expect(Math.abs(across) - DOOR_TAG_H_IN / 2).toBeGreaterThan(f.h + opening.widthIn);
    expect(Math.abs(across)).toBeLessThan(f.h + opening.widthIn + DOOR_TAG_H_IN * 2);
    const along = (tag.at.xIn - wall.a.xIn) * f.d.xIn + (tag.at.yIn - wall.a.yIn) * f.d.yIn;
    expect(along).toBeCloseTo(opening.offsetIn, 6);
    // Flip the swing and the tag follows it to the other face.
    const flipped = doorTag(wall, { ...opening, side: -1 })!;
    expect(Math.sign((flipped.at.xIn - wall.a.xIn) * f.n.xIn + (flipped.at.yIn - wall.a.yIn) * f.n.yIn)).toBe(-1);
  });

  it("keeps a fixed paper size whatever the wall's length or angle", () => {
    const { wall, opening } = door(numberDoor(room(), "104A"));
    const turned: WallGeom = { ...wall, a: P(0, 0), b: P(4, 4) };
    expect(doorTag(turned, opening)!.heightIn).toBe(doorTag(wall, opening)!.heightIn);
    expect(doorTag(turned, opening)!.widthIn).toBe(doorTag(wall, opening)!.widthIn);
  });

  it("saves, reopens, and an old door with no number loads unchanged", () => {
    const doc = numberDoor(room(), "104A");
    expect(door(parsePlot(serializePlot(doc))).opening.number).toBe("104A");
    expect(door(parsePlot(serializePlot(room()))).opening).not.toHaveProperty("number");
    const bad = parseShape({ id: "w", stroke: {}, geom: { kind: "wall", a: P(0, 0), b: P(4, 0), thicknessIn: 0.2, openings: [{ id: "o", kind: "window", offsetIn: 2, widthIn: 1, number: "9" }] } });
    expect((bad.geom as WallGeom).openings[0]).not.toHaveProperty("number");
  });

  it("names the door on the Door Schedule when hardware sits by it", () => {
    const doc = numberDoor(room(), "104A");
    const reader = { id: "r", name: "CR-1", blockId: "b", fields: {}, placement: { kind: "placed", sheetId: S, xIn: 7, yIn: 7.7 } } as unknown as Device;
    const groups = doorGroups([reader], doc.sections.flatMap((s) => s.sheets));
    expect(groups[0]!.name).toBe("104A");
  });
});

describe("room numbers", () => {
  function numberRoom(doc: Doc, number: string): Doc {
    return apply(doc, { type: "editWalls", sheetId: S, edit: { op: "zoneNumber", shapeId: zone(doc).id, number } });
  }

  it("sets, clears, and loads an old Zone with no number unchanged", () => {
    const doc = numberRoom(room(), " 104 ");
    expect(zone(doc).geom.number).toBe("104");
    expect(zone(numberRoom(doc, "")).geom).not.toHaveProperty("number");
    expect(zone(parsePlot(serializePlot(doc))).geom.number).toBe("104");
    expect(parseZoneGeom({ points: [P(0, 0), P(1, 0), P(1, 1)], name: "A", number: 7 })).not.toHaveProperty("number");
  });

  it("shows on its own line under the name, the tag still centered", () => {
    const lines = zoneTagLines({ name: "OFFICE", number: "104", area: "120 sq ft" });
    expect(lines.map((line) => line.text)).toEqual(["OFFICE", "104", "120 sq ft"]);
    expect(lines[0]!.dyIn).toBeLessThan(lines[1]!.dyIn);
    expect(lines[1]!.dyIn).toBeLessThan(lines[2]!.dyIn);
    expect(lines[0]!.dyIn + lines[2]!.dyIn).toBeCloseTo(-0.055 + 0.115, 6);
    // Without a number the tag is exactly as before.
    expect(zoneTagLines({ name: "OFFICE", number: "", area: "a" }).map((line) => line.dyIn)).toEqual([-0.055, -0.055 + 0.17]);
  });

  it("makes the Location NAME NUMBER", () => {
    const doc = numberRoom(room(), "104");
    expect(zoneRoomLabel(zone(doc).geom)).toBe("Office 104");
    expect(zoneNameAt(findSheet(doc, S)!.shapes, P(5, 5))).toBe("Office 104");
    const device = { id: "d", name: "C-1", blockId: "b", fields: {}, placement: { kind: "placed", sheetId: S, xIn: 5, yIn: 5 } } as unknown as Device;
    expect(zoneRoomsOf({ devices: [device], sections: doc.sections })).toEqual({ d: "Office 104" });
    expect(wallScene(findSheet(doc, S)!).zones[0]!.number).toBe("104");
  });

  it("prints the door tag and the room number", async () => {
    const doc = numberRoom(numberDoor(room(), "104A"), "104");
    const text = Buffer.from(await renderIssuePdf(doc)).toString("latin1");
    const streams = [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)]
      .map((m) => {
        const raw = Buffer.from(m[1]!, "latin1");
        try { return inflateSync(raw).toString("latin1"); } catch { return raw.toString("latin1"); }
      })
      .join("\n");
    expect(streams).toContain("(104A) Tj");
    expect(streams).toContain("(104) Tj");
  });
});
