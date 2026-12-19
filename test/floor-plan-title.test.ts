import { describe, expect, it } from "vitest";
import { floorPlanTitle, parseFloor } from "../src/document/floor-label.ts";
import { applyAction, createProject } from "../src/document/index.ts";
import { allSheets } from "../src/document/sheet.ts";

describe("a new floor plan Sheet is named by its floor", () => {
  it("reads as the first plan of a job does", () => {
    expect(floorPlanTitle(1)).toBe("First Floor Plan");
    expect(floorPlanTitle(2)).toBe("Second Floor Plan");
    expect(floorPlanTitle(12)).toBe("Twelfth Floor Plan");
    expect(floorPlanTitle(13)).toBe("13th Floor Plan");
    expect(floorPlanTitle(22)).toBe("22nd Floor Plan");
    expect(floorPlanTitle(-1)).toBe("Basement Floor Plan");
    expect(floorPlanTitle(-2)).toBe("Basement 2 Floor Plan");
    expect(floorPlanTitle(parseFloor("R")!)).toBe("Roof Plan");
    expect(floorPlanTitle(parseFloor("LL")!)).toBe("Lower Level Plan");
    expect(floorPlanTitle(parseFloor("M")!)).toBe("Mezzanine Plan");
  });

  it("a plan takes a building, and gives it up when the field is cleared", () => {
    let document = applyAction({ document: createProject({ name: "Two Buildings" }), action: { type: "createSheet", section: "B", name: floorPlanTitle(2), buildingFloor: 2 } });
    const id = allSheets(document).find((sheet) => sheet.name === "Second Floor Plan")!.id;
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: id, building: "Annex" } });
    expect(allSheets(document).find((sheet) => sheet.id === id)!.building).toBe("Annex");
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: id, building: "" } });
    expect(allSheets(document).find((sheet) => sheet.id === id)!.building).toBeUndefined();
  });

  it("a plan titled by its floor takes its building's name when the job has another building, and a typed title stays", () => {
    const title = (doc: ReturnType<typeof createProject>, id: string) => { const sheet = allSheets(doc).find((item) => item.id === id)!; return sheet.titleBlock.drawingTitle || sheet.name; };
    let document = createProject({ name: "Two Buildings" });
    document = applyAction({ document, action: { type: "createSheet", section: "B", name: floorPlanTitle(1), buildingFloor: 1 } });
    document = applyAction({ document, action: { type: "createSheet", section: "B", name: floorPlanTitle(1), buildingFloor: 1 } });
    const [main, annex] = allSheets(document).filter((sheet) => sheet.kind === "plan").map((sheet) => sheet.id) as [string, string];
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: annex, building: "Annex" } });
    expect(title(document, annex)).toBe("Annex First Floor Plan");
    expect(title(document, main)).toBe("First Floor Plan");
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: annex, building: "Gym" } });
    expect(title(document, annex)).toBe("Gym First Floor Plan");
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: annex, building: "" } });
    expect(title(document, annex)).toBe("First Floor Plan");
    document = applyAction({ document, action: { type: "editTitleBlockField", sheetId: annex, edit: { field: "drawingTitle", value: "Shop" } } });
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: annex, building: "Annex" } });
    expect(title(document, annex)).toBe("Shop");
    // One building named on every plan: no prefix (Cape May PD's plans read "First Floor Plan").
    let one = createProject({ name: "One Building" });
    one = applyAction({ document: one, action: { type: "createSheet", section: "B", name: floorPlanTitle(1), buildingFloor: 1 } });
    const only = allSheets(one).find((sheet) => sheet.kind === "plan")!.id;
    one = applyAction({ document: one, action: { type: "setSheetBuilding", sheetId: only, building: "Police Department" } });
    expect(title(one, only)).toBe("First Floor Plan");
  });

  it("naming a plan's building takes a closet whose first tag is there, not one that only shows a second tag there", () => {
    let document = createProject({ name: "Two Buildings" });
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const [main, annex] = allSheets(document).filter((sheet) => sheet.kind === "plan").map((sheet) => sheet.id) as [string, string];
    document = { ...document, closets: [{ id: "closet:1", name: "MDF", buildingFloor: 1, room: "", building: "", contents: [] }] } as typeof document;
    document = applyAction({ document, action: { type: "placeClosetSpot", closetId: "closet:1", sheetId: main, at: { xIn: 2, yIn: 2 } } });
    document = applyAction({ document, action: { type: "placeClosetSpot", closetId: "closet:1", sheetId: annex, at: { xIn: 2, yIn: 2 } } });
    expect(document.closets![0]!.spot?.sheetId).toBe(main);
    expect(document.closets![0]!.moreSpots?.[0]?.sheetId).toBe(annex);
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: annex, building: "Annex" } });
    expect(document.closets![0]!.building).toBe("");
    document = applyAction({ document, action: { type: "setSheetBuilding", sheetId: main, building: "Main Hall" } });
    expect(document.closets![0]!.building).toBe("Main Hall");
  });
});
