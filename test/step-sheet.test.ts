import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlot } from "../src/document/index.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { sheetToShowStep } from "../src/shell/step-sheet.ts";

/**
 * Undo and Redo open the Sheet their step shows on (broken-feel audit,
 * 2026-11-10): a nudge on B01 undone from another Sheet changed the job and
 * left the screen as it was.
 */

const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const device = doc.devices.find((item) => item.placement.kind === "placed")!;
const home = device.placement.kind === "placed" ? device.placement.sheetId : "";
const otherPlan = allSheets(doc).find((sheet) => sheet.kind === "plan" && sheet.id !== home)!.id;
const drawn = allSheets(doc).find((sheet) => sheet.kind !== "plan")!.id;

describe("the Sheet an undo step shows on", () => {
  const moved = act(doc, { type: "moveDevices", sheetId: home, deviceIds: [device.id], dxIn: 0.25, dyIn: 0 });

  it("stays when the open Sheet shows the step", () => {
    expect(sheetToShowStep(moved, doc, home)).toBeNull();
  });

  it("opens the plan a moved Device is on, from another plan and from a page Plot draws", () => {
    expect(sheetToShowStep(moved, doc, otherPlan)).toBe(home);
    expect(sheetToShowStep(moved, doc, drawn)).toBe(home);
    expect(sheetToShowStep(doc, moved, drawn)).toBe(home);
  });

  it("stays on a page Plot draws when the step changes what that page reads", () => {
    const renamed = act(doc, { type: "setDevicesField", deviceIds: [device.id], field: "location", value: "Room 101" });
    expect(sheetToShowStep(renamed, doc, drawn)).toBeNull();
    // A plan that holds none of it still gives way to the Device's own plan.
    expect(sheetToShowStep(renamed, doc, otherPlan)).toBe(home);
  });

  it("stays when nothing changed", () => {
    expect(sheetToShowStep(doc, doc, drawn)).toBeNull();
  });
});

describe("a Sheet an undo brings back", () => {
  it("opens, whatever page is open; a page Plot draws coming back opens nothing", () => {
    const gone = act(doc, { type: "deleteSheet", sheetId: otherPlan } as PlotAction);
    expect(allSheets(gone).some((sheet) => sheet.id === otherPlan)).toBe(false);
    // Undo of the delete, from a page Plot draws and from the other plan.
    expect(sheetToShowStep(gone, doc, drawn)).toBe(otherPlan);
    expect(sheetToShowStep(gone, doc, home)).toBe(otherPlan);
    // Redo of the delete: the Sheet is gone, so nothing opens for it.
    expect(sheetToShowStep(doc, gone, home)).toBeNull();
    const made = allSheets(doc).find((sheet) => sheet.generated)!;
    const without: PlotDocument = { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.filter((sheet) => sheet.id !== made.id) })) };
    expect(sheetToShowStep(without, doc, home)).toBeNull();
  });

  it("stays on the plan when the step only makes Plot swap one of its own pages for another", () => {
    const fresh = newProjectDocument({ name: "Keys", systemsDescription: "", jobNumber: "" });
    const plan = allSheets(fresh).find((sheet) => sheet.kind === "plan")!.id;
    const placed = act(fresh, { type: "dropDevice", sheetId: plan, blockId: "block-cr", xIn: 5, yIn: 5 });
    const withCloset = act(placed, { type: "addCloset", closet: { buildingFloor: 1, building: "" } });
    // The closet turns G01 from the Cable Schedule into the Enclosure Schedule: Undo on the plan opened G01.
    expect(sheetToShowStep(withCloset, placed, plan)).toBeNull();
    expect(sheetToShowStep(placed, withCloset, plan)).toBeNull();
  });
});
