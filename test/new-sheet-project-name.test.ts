import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

describe("a Sheet added later reads the set's project name", () => {
  it("takes the name typed in the title block, not the job's file name", () => {
    let document = newProjectDocument({ name: "Davion" });
    document = applyAction({ document, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "projectName", value: "Davion Inc." } } });
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
    const names = document.sections.flatMap((section) => section.sheets).map((sheet) => sheet.titleBlock.projectName);
    expect(new Set(names)).toEqual(new Set(["Davion Inc."]));
  });
});
