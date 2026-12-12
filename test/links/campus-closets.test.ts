import { describe, expect, it } from "vitest";
import { deviceHome } from "../../src/document/closet-homes.ts";
import { equipmentOf, homeClosetOf } from "../../src/document/links/index.ts";
import { modelFindings } from "../../src/document/links/document.ts";
import type { PlotDocument } from "../../src/document/model.ts";
import { act, schoolJob, withClosets } from "../riser-helpers.ts";

/** Two buildings, each with its own closet on floor 1: Main on B1, the gym on B2. */
function campus(): PlotDocument {
  let doc = schoolJob(2, { cameras: 1, doors: 0 });
  doc = act(doc, { type: "setSheetBuilding", sheetId: "B1", building: "Main" });
  doc = act(doc, { type: "setSheetBuildingFloor", sheetId: "B2", buildingFloor: 1 });
  doc = act(doc, { type: "setSheetBuilding", sheetId: "B2", building: "Gym" });
  return withClosets(doc, [
    { id: "mdf", name: "MDF", floor: 1, room: "1-03", building: "Main" },
    { id: "gym", name: "IDF G", floor: 1, building: "Gym" },
  ]);
}

const onSheet = (doc: PlotDocument, sheetId: string) =>
  doc.devices.find((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId)!;

function landIn(doc: PlotDocument, deviceId: string, sw: string, closetId: string): PlotDocument {
  let next = act(doc, { type: "editPatchingField", deviceId, field: "switch", value: sw });
  next = act(next, { type: "editPatchingField", deviceId, field: "switchPort", value: "4" });
  const eq = equipmentOf(next).find((item) => item.name === sw)!;
  return act(next, { type: "editEquipment", equipmentId: eq.id, patch: { closetId } });
}

const wrong = (doc: PlotDocument) => modelFindings(doc).map((item) => item.text).filter((text) => text.startsWith("Wrong closet"));

describe("the Links checker on a campus", () => {
  it("homes a gym Device to the gym closet, the same as the riser", () => {
    const doc = campus();
    const gymCam = onSheet(doc, "B2");
    const mainCam = onSheet(doc, "B1");
    expect(homeClosetOf(doc, gymCam)?.closet.id).toBe("gym");
    expect(deviceHome(doc, gymCam)?.closet.id).toBe("gym");
    expect(homeClosetOf(doc, mainCam)?.closet.id).toBe("mdf");
    for (const device of doc.devices) expect(homeClosetOf(doc, device)?.closet.id).toBe(deviceHome(doc, device)?.closet.id);
  });

  it("does not flag a gym camera punched down in the gym closet", () => {
    const doc = campus();
    expect(wrong(landIn(doc, onSheet(doc, "B2").id, "SW-G", "gym"))).toEqual([]);
  });

  it("still flags a main building camera punched down in the gym", () => {
    const doc = campus();
    expect(wrong(landIn(doc, onSheet(doc, "B1").id, "SW-G", "gym"))).toEqual([expect.stringContaining("belongs to MDF")]);
  });

  it("keeps the floor rule for the right building", () => {
    let doc = withClosets(campus(), [{ id: "gym2", name: "IDF G2", floor: 1, building: "Gym" }]);
    doc = act(doc, { type: "setFloorRule", buildingFloor: 1, closetId: "gym2", building: "Gym" });
    expect(homeClosetOf(doc, onSheet(doc, "B2"))).toMatchObject({ closet: { id: "gym2" }, why: "rule" });
    expect(homeClosetOf(doc, onSheet(doc, "B1"))).toMatchObject({ closet: { id: "mdf" }, why: "nearest" });
  });
});
