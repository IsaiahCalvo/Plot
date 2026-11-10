import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { floorAbove, floorLabel, floorPlanTitle, floorsApart, floorText, GROUND_FLOOR, isBelowGrade, isBuildingFloor, LOWER_LEVEL, parseFloor } from "../src/document/floor-label.ts";
import { floorName } from "../src/document/riser/riser-words.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

describe("a ground floor under floor 1", () => {
  it("is typed G or Ground and prints Ground Floor, G in a tag", () => {
    for (const typed of ["G", "g", "GF", "Ground", "Ground Floor"]) expect(parseFloor(typed)).toBe(GROUND_FLOOR);
    expect(parseFloor("0")).toBeNull();
    expect(isBuildingFloor(GROUND_FLOOR)).toBe(true);
    expect(floorLabel(GROUND_FLOOR)).toBe("G");
    expect(floorText(GROUND_FLOOR)).toBe("Ground Floor");
    expect(floorPlanTitle(GROUND_FLOOR)).toBe("Ground Floor Plan");
    expect(floorName(GROUND_FLOOR, "Annex")).toBe("Annex, Ground Floor");
  });

  it("is at grade, one floor under 1 and one over the Lower Level and P1", () => {
    expect(isBelowGrade(GROUND_FLOOR)).toBe(false);
    expect(floorsApart(GROUND_FLOOR, 1)).toBe(1);
    expect(floorsApart(GROUND_FLOOR, 3)).toBe(3);
    expect(floorsApart(GROUND_FLOOR, -1)).toBe(1);
    expect(floorsApart(GROUND_FLOOR, LOWER_LEVEL)).toBe(1);
    expect(floorAbove(GROUND_FLOOR)).toBe(1);
    expect([2, GROUND_FLOOR, -1, LOWER_LEVEL, 1].sort((a, b) => a - b)).toEqual([-1, LOWER_LEVEL, GROUND_FLOOR, 1, 2]);
  });

  it("tags a Device on a ground floor plan C-G-01", () => {
    let document = newProjectDocument({ name: "Ground" });
    document = applyAction({ document, action: { type: "setSheetBuildingFloor", sheetId: "B1", buildingFloor: GROUND_FLOOR } });
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
    expect(document.devices.at(-1)!.name).toBe("C-G-01");
  });
});
