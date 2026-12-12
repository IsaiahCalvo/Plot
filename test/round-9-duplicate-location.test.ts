import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { deviceField } from "../src/document/device.ts";
import { zoneRoomsOf } from "../src/document/auto-location.ts";

/**
 * Round 9, critique 8 leftover: Duplicate Sheet copied a typed Location
 * ("Server Room") onto floor 2. The copy's Devices now take their room from
 * the Zones on the new Sheet, which stays automatic.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function floorOne(): PlotDocument {
  let doc = apply(
    createProject({ name: "Duplicate rooms" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
    { type: "drawZone", sheetId: S, at: P(5, 5), name: "Library 103" },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 9, yIn: 6 },
  );
  const [typed, auto] = doc.devices;
  doc = apply(
    doc,
    { type: "editScheduleField", deviceId: typed!.id, field: "location", value: "Server Room" },
    { type: "editScheduleField", deviceId: typed!.id, field: "model", value: "P3265-LVE" },
    { type: "editScheduleField", deviceId: auto!.id, field: "mountHeight", value: "10'" },
  );
  return doc;
}

describe("Duplicate Sheet leaves typed Locations behind", () => {
  for (const copyPatch of [false, true]) {
    it(`the copies read their room from the new Sheet's Zones (network facts ${copyPatch ? "copied" : "left"})`, () => {
      const before = floorOne();
      const doc = apply(before, { type: "duplicateSheet", sheetId: S, buildingFloor: 2, bringDevices: true, copyPatch });
      const copies = doc.devices.filter((device) => device.buildingFloor === 2);
      expect(copies.map((device) => device.name)).toEqual(["C-2-01", "C-2-02"]);
      expect(copies.map((device) => deviceField(device, "location"))).toEqual(["", ""]);
      // The room is automatic: the Zone the copy sits in on floor 2.
      const rooms = zoneRoomsOf(doc);
      expect(copies.map((device) => rooms[device.id])).toEqual(["Library 103", "Library 103"]);
      // The other Schedule facts still carry, and floor 1 keeps its typed room.
      expect(deviceField(copies[0]!, "model")).toBe("P3265-LVE");
      expect(deviceField(copies[1]!, "mountHeight")).toBe("10'");
      expect(deviceField(doc.devices.find((device) => device.name === "C-1-01")!, "location")).toBe("Server Room");
    });
  }
});
