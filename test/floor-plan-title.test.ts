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
});
