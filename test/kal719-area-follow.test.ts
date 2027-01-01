import { describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { runsLeavingFloor } from "../src/document/pathway-floors.ts";
import { pathwayScene } from "../src/document/pathway-scene.ts";
import { keyPlanSheets, planFurniture } from "../src/document/plan-furniture.ts";
import { noteBuilding } from "../src/document/note-refs.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import type { FloorArea } from "../src/document/floor-areas.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

/**
 * KAL-719, blind test 02 (Bellmawr): one plan Sheet holds several floors (floor areas, KAL-717). The "SEE B02"
 * words on a run that leaves the floor and the key plan went by the Sheet's floor; they follow the area now.
 */

const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const sheet = (doc: PlotDocument, id: string) => allSheets(doc).find((one) => one.id === id)!;
const onSheet = (doc: PlotDocument, sheetId: string) => doc.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheetId).map((d) => d.id);
const area = (id: string, x: number, floor: number, extra: Partial<FloorArea> = {}): FloorArea => ({ id, xIn: x, yIn: 0, widthIn: 5, heightIn: 10, buildingFloor: floor, ...extra });
const withAreas = (doc: PlotDocument, sheetId: string, areas: FloorArea[]) =>
  act(doc, { type: "setSheetBuildingFloor", sheetId, buildingFloor: sheet(doc, sheetId).buildingFloor, floorAreas: areas });

/** B1: a basement area on the left, the rest the first floor, with the MDF drawn on the first floor part. */
function basementJob(): PlotDocument {
  let doc = withClosets(schoolJob(2, { cameras: 1, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1, room: "1-03" }]);
  doc = withAreas(doc, "B1", [area("bsmt", 0, -1)]);
  return act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: p(8, 4) });
}

describe("a run on a Sheet of several floors", () => {
  it("ends on a riser mark when it ends in an area of another floor, and names no SEE for this same page", () => {
    let doc = basementJob();
    doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "low", kind: "homeRun", points: [p(1, 9), p(3, 9)], deviceIds: [], toLabel: "MDF" });
    doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "main", kind: "homeRun", points: [p(6, 9), p(8, 9)], deviceIds: [], toLabel: "MDF" });
    const b1 = sheet(doc, "B1");
    expect([...runsLeavingFloor(doc, b1)]).toEqual([["low", { way: "up" }]]);
    const low = pathwayScene(b1, doc.devices, runsLeavingFloor(doc, b1)).find((d) => d.id === "low")!;
    expect(low.labels.map((label) => label.text)).toEqual(["UP TO MDF"]);
  });

  it("names the other Sheet that shows the closet", () => {
    let doc = withClosets(schoolJob(2, { cameras: 1, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 2 }]);
    doc = withAreas(doc, "B1", [area("bsmt", 0, -1)]);
    doc = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B2", at: p(4, 4) });
    doc = act(doc, { type: "drawPathway", sheetId: "B1", id: "low", kind: "homeRun", points: [p(1, 9), p(3, 9)], deviceIds: onSheet(doc, "B1"), toLabel: "MDF" });
    expect([...runsLeavingFloor(doc, sheet(doc, "B1"))]).toEqual([["low", { way: "up", see: "B02" }]]);
  });

  it("leaves a Sheet with no areas as it was", () => {
    let doc = withClosets(schoolJob(2, { cameras: 1, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = act(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: p(4, 4) });
    doc = act(doc, { type: "drawPathway", sheetId: "B2", id: "hr", kind: "homeRun", points: [p(1, 9), p(9, 9)], deviceIds: [], toLabel: "MDF" });
    expect([...runsLeavingFloor(doc, sheet(doc, "B2"))]).toEqual([["hr", { way: "down", see: "B01" }]]);
    expect(runsLeavingFloor(doc, sheet(doc, "B1")).size).toBe(0);
  });
});

describe("the key plan on a Sheet of several floors", () => {
  it("keys a Sheet with an area of this floor beside the floor's own Sheet", () => {
    let doc = schoolJob(3, { cameras: 0, doors: 0 });
    const ids = (list: { id: string }[]) => list.map((one) => drawingNumber(one.id));
    // One Sheet per floor: no key plan anywhere.
    expect(keyPlanSheets(doc, sheet(doc, "B2"))).toEqual([]);
    // B1 now shows part of the second floor as well.
    doc = withAreas(doc, "B1", [area("second", 5, 2)]);
    expect(ids(keyPlanSheets(doc, sheet(doc, "B2")))).toEqual(["B01", "B02"]);
    expect(ids(keyPlanSheets(doc, sheet(doc, "B1")))).toEqual(["B01", "B02"]);
    expect(keyPlanSheets(doc, sheet(doc, "B3"))).toEqual([]);
    const furniture = planFurniture(doc, sheet(doc, "B2"));
    const numbers = furniture!.column.drawing.prims.flatMap((prim) => (prim.t === "text" && prim.tag === "keyNumber" ? [prim.s] : []));
    expect(numbers).toEqual(["B01", "B02"]);
  });

  it("goes by the area's Building, not only its floor", () => {
    let doc = schoolJob(2, { cameras: 0, doors: 0 });
    doc = withAreas(doc, "B1", [area("annex", 5, 2, { building: "Annex" })]);
    expect(keyPlanSheets(doc, sheet(doc, "B2"))).toEqual([]);
  });
});

describe("general notes on a Sheet whose areas all name one Building", () => {
  it("read for that Building, and for none when the areas name two", () => {
    expect(noteBuilding({ buildingFloor: 1, floorAreas: [area("a", 0, -1, { building: "Burke" }), area("b", 5, 1, { building: "Burke" })] })).toBe("Burke");
    expect(noteBuilding({ buildingFloor: 1, floorAreas: [area("a", 0, -1, { building: "Burke" }), area("b", 5, 1, { building: "Park" })] })).toBeUndefined();
    expect(noteBuilding({ buildingFloor: 1, floorAreas: [area("a", 0, -1, { building: "Burke" }), area("b", 5, 1)] })).toBeUndefined();
    expect(noteBuilding({ buildingFloor: 1, building: "Gym", floorAreas: [area("a", 0, -1, { building: "Burke" })] })).toBe("Gym");
  });
});
