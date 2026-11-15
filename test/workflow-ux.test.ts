import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { findSheet } from "../src/document/sheet.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";
import { deviceLinksSection } from "../src/sheet/typical-fields.ts";
import { panelAction } from "../src/shell/selection-panel.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

function job(): PlotDocument {
  return applyAction({ document: noAutoSchedules(createProject({ name: "Lincoln MS" })), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

function type(document: PlotDocument, sheetId: string, field: "systemsDescription" | "site" | "address", value: string): PlotDocument {
  return applyAction({ document, action: { type: "editTitleBlockField", sheetId, edit: { field, value } } });
}

describe("a new Sheet takes the set-wide title lines", () => {
  it("copies Systems Description, site and address from the Sheet he filled", () => {
    let document = job();
    document = type(document, "B1", "systemsDescription", "Security Systems");
    document = type(document, "B1", "site", "Lincoln Middle School");
    document = type(document, "B1", "address", "12 Main St");
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
    const second = findSheet(document, "B2")!;
    expect(second.titleBlock.systemsDescription).toBe("Security Systems");
    expect(second.titleBlock.site).toBe("Lincoln Middle School");
    expect(second.titleBlock.address).toBe("12 Main St");
    expect(second.titleBlock.drawingTitle).toBe("Sheet B02");
  });

  it("leaves the first Sheet of a job blank", () => {
    expect(findSheet(job(), "B1")!.titleBlock.systemsDescription).toBe("");
  });
});

describe("Issue lists gaps in the set", () => {
  it("names Unplaced Devices and blank Systems Description", () => {
    let document = job();
    expect(setWarnings(document).map(setWarningText).some((text) => text.startsWith("Systems Description is blank on B01"))).toBe(true);
    const blockId = document.stencil.blocks[0]!.id;
    document = applyAction({ document, action: { type: "createUnplacedDevice", blockId } });
    const warnings = setWarnings(document);
    const texts = warnings.map(setWarningText);
    // No Device is on a plan yet, so the job reads as plan-less on purpose and Unplaced does not warn (hub job 87 gap 3).
    expect(texts.some((text) => /Unplaced, so no plan shows/.test(text))).toBe(false);
    // The first Device fills a blank Systems Description with its system (Hazlet walk T1).
    expect(texts.some((text) => text.startsWith("Systems Description is blank"))).toBe(false);
    expect(findSheet(document, "B1")!.titleBlock.systemsDescription).not.toBe("");
    expect(renderPrintDialogHtml(printPromptFrom(document))).toContain("data-print-set-list");
    expect(renderPrintDialogHtml(printPromptFrom(job()))).toContain('data-print-field="systemsDescription"');
  });

  it("says nothing once the set is whole", () => {
    // A hand-drawn wall counts as a floor plan; an empty plan Sheet now warns (bughunt 26).
    const drawn = applyAction({ document: job(), action: { type: "drawLine", sheetId: "B1", a: { xIn: 3, yIn: 2 }, b: { xIn: 8, yIn: 2 } } });
    const document = type(drawn, "B1", "systemsDescription", "Security Systems");
    expect(setWarnings(document)).toEqual([]);
    expect(renderPrintDialogHtml(printPromptFrom(document))).not.toContain("data-print-set-list");
  });
});

describe("a Device's Typical picker in a job with no Typicals", () => {
  it("says where Typicals come from", () => {
    let document = job();
    const blockId = document.stencil.blocks[0]!.id;
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId, xIn: 3, yIn: 3 } });
    expect(document.typicals).toHaveLength(0);
    panelAction.provide(() => undefined);
    expect(deviceLinksSection(document, document.devices[0]!)).toContain("Pick one here and Plot adds it to the job");
  });
});
