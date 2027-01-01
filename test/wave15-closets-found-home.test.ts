import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { deviceHome } from "../src/document/closet-homes.ts";
import { renderClosetsPaneHtml } from "../src/sheet/closets-pane.ts";

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

const planSheets = (doc: PlotDocument) => allSheets(doc).filter((sheet) => sheet.kind === "plan");

describe("Closets panel found-closet suggestions (#611)", () => {
  it("does not suggest adding a Floor 2 closet for an access panel already homed to MDF via deviceHome", () => {
    let doc = newProjectDocument({ name: "Pass149 From Walkthru" });
    const b1 = planSheets(doc)[0]!;
    doc = act(
      doc,
      { type: "setSheetBuildingFloor", sheetId: b1.id, buildingFloor: 2 },
      { type: "setSheetBuilding", sheetId: b1.id, building: "East" } as PlotAction,
      { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "", buildingFloor: 2, building: "East" } } as PlotAction,
      { type: "placeClosetSpot", closetId: "closet-mdf", sheetId: b1.id } as PlotAction,
      { type: "dropDevice", sheetId: b1.id, blockId: "block-acp", xIn: 6, yIn: 6 } as PlotAction,
    );

    const acp = doc.devices.find((device) => device.blockId === "block-acp")!;
    expect(acp.homeClosetId).toBeUndefined();
    expect(deviceHome(doc, acp)?.closet.id).toBe("closet-mdf");

    const sheet = planSheets(doc)[0]!;
    const html = renderClosetsPaneHtml(doc, sheet, true);
    expect(html).not.toContain("data-cl-found");
    expect(html).not.toContain("data-cl-adopt=");
    expect(html).not.toContain("Floor 2 closet");
  });

  it("still offers Add it for a genuinely unhomed panel in another building with no closet", () => {
    let doc = newProjectDocument({ name: "Campus" });
    const eastSheet = planSheets(doc)[0]!;
    doc = act(
      doc,
      { type: "setSheetBuildingFloor", sheetId: eastSheet.id, buildingFloor: 2 },
      { type: "setSheetBuilding", sheetId: eastSheet.id, building: "East" } as PlotAction,
      { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "", buildingFloor: 2, building: "East" } } as PlotAction,
      { type: "dropDevice", sheetId: eastSheet.id, blockId: "block-acp", xIn: 6, yIn: 6 } as PlotAction,
      { type: "createSheet", section: "B", name: "West 2nd Floor", buildingFloor: 2 },
    );
    const westSheet = planSheets(doc).at(-1)!;
    doc = act(
      doc,
      { type: "setSheetBuilding", sheetId: westSheet.id, building: "West" } as PlotAction,
      { type: "dropDevice", sheetId: westSheet.id, blockId: "block-sw", xIn: 8, yIn: 6 } as PlotAction,
    );

    const eastAcp = doc.devices.find((device) => device.blockId === "block-acp")!;
    const westSw = doc.devices.find((device) => device.blockId === "block-sw")!;
    expect(deviceHome(doc, eastAcp)?.closet.id).toBe("closet-mdf");
    expect(deviceHome(doc, westSw)).toBeNull();

    const html = renderClosetsPaneHtml(doc, westSheet, true);
    expect(html).toContain("data-cl-found");
    expect(html).toContain('data-cl-adopt="2"');
    expect(html).toContain("Floor 2 closet");
    expect(html).toContain(westSw.name);
    expect(html).not.toContain(eastAcp.name);
  });

  it("still offers Add it for an unnamed panel on a different floor with no closet until a floor rule covers it", () => {
    let doc = newProjectDocument({ name: "Two-Story East" });
    const floor1 = planSheets(doc)[0]!;
    doc = act(
      doc,
      { type: "setSheetBuilding", sheetId: floor1.id, building: "East" } as PlotAction,
      { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "", buildingFloor: 1, building: "East" } } as PlotAction,
      { type: "createSheet", section: "B", name: "East 2nd Floor", buildingFloor: 2 },
    );
    const floor2 = planSheets(doc).at(-1)!;
    doc = act(
      doc,
      { type: "setSheetBuilding", sheetId: floor2.id, building: "East" } as PlotAction,
      { type: "dropDevice", sheetId: floor2.id, blockId: "block-acp", xIn: 6, yIn: 6 } as PlotAction,
    );

    const acp = doc.devices.find((device) => device.blockId === "block-acp")!;
    const beforeRule = renderClosetsPaneHtml(doc, floor2, true);
    expect(beforeRule).toContain("data-cl-found");
    expect(beforeRule).toContain('data-cl-adopt="2"');
    expect(beforeRule).toContain(acp.name);

    doc = act(doc, { type: "setFloorRule", buildingFloor: 2, building: "East", closetId: "closet-mdf" } as PlotAction);
    const afterRule = renderClosetsPaneHtml(doc, floor2, true);
    expect(afterRule).not.toContain("data-cl-found");
    expect(afterRule).not.toContain("data-cl-adopt=");
  });

  it("still offers Add it for an explicitly named second closet room on the same floor", () => {
    let doc = newProjectDocument({ name: "Two Closets Floor 1" });
    const floor1 = planSheets(doc)[0]!;
    doc = act(
      doc,
      { type: "addCloset", closet: { id: "closet-mdf", name: "MDF", room: "120", buildingFloor: 1, building: "" } } as PlotAction,
      { type: "dropDevice", sheetId: floor1.id, blockId: "block-acp", xIn: 6, yIn: 6 } as PlotAction,
    );
    const acp = doc.devices.find((device) => device.blockId === "block-acp")!;
    doc = act(doc, { type: "editScheduleField", deviceId: acp.id, field: "location", value: "IDF 110" });

    const html = renderClosetsPaneHtml(doc, floor1, true);
    expect(html).toContain('data-cl-adopt-name="IDF 110"');
  });
});
