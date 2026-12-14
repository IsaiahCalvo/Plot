import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { drawingNumber } from "../src/document/sheet.ts";
import { renderSheetTabStripHtml } from "../src/shell/title-bar.ts";

describe("Drawing Numbers read the way the firm's sets print them", () => {
  it("pads a one-digit number and leaves the rest alone", () => {
    expect(drawingNumber("B1")).toBe("B01");
    expect(drawingNumber("B12")).toBe("B12");
    expect(drawingNumber("PS3")).toBe("PS03");
    expect(drawingNumber("B01")).toBe("B01");
  });

  it("names a new Sheet, shows its tab and renames it through the Drawing Title", () => {
    let d = applyAction({ document: createProject({ name: "Numbers" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    expect(findSheet(d, "B1")!.name).toBe("Page B01");
    expect(renderSheetTabStripHtml({ document: d, selectedSheetId: "B1", busy: false })).toContain('data-value="B01">B01</span></button>');
    d = applyAction({ document: d, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "drawingTitle", value: "First Floor" } } });
    expect(findSheet(d, "B1")!.name).toBe("First Floor");
    expect(findSheet(d, "B1")!.titleBlock.drawingTitle).toBe("First Floor");
  });
});
