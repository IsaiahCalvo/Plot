import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { titleLinesThatDiffer } from "../src/document/issue-better.ts";
import { allSheets } from "../src/document/sheet.ts";

/**
 * KAL-669, blind test 05 (NWR7), gap 2. On a two-building job the address typed on B01 reached B03 (blank, Ag Ed),
 * then no edit but one on B03 itself could change or blank it: job check kept failing titleBlock with two values.
 * An edit on a Sheet of no building (A01) speaks for the set and reaches every Sheet that read the same.
 */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const address = (doc: PlotDocument, sheetId: string, value: string) => act(doc, { type: "editTitleBlockField", sheetId, edit: { field: "address", value } });
const addresses = (doc: PlotDocument) => Object.fromEntries(allSheets(doc).map((sheet) => [sheet.id, sheet.titleBlock.address]));

function campus(): PlotDocument {
  let doc = act(createProject({ name: "NWR7" }), { type: "createFrontSheets" });
  for (let floor = 1; floor <= 3; floor += 1) doc = act(doc, { type: "createSheet", section: "B", buildingFloor: floor });
  doc = act(doc, { type: "setSheetBuilding", sheetId: "B1", building: "Main Building" });
  doc = act(doc, { type: "setSheetBuilding", sheetId: "B2", building: "Main Building" });
  return act(doc, { type: "setSheetBuilding", sheetId: "B3", building: "Ag Ed" });
}

describe("a set-wide address on a campus job", () => {
  it("reaches every Sheet, and a blank on A01 clears it from every Sheet, the other building's too", () => {
    let doc = address(campus(), "B1", "100 Battistoni Drive");
    expect(new Set(Object.values(addresses(doc)))).toEqual(new Set(["100 Battistoni Drive"]));
    doc = address(doc, "B1", "");
    doc = address(doc, "A1", "");
    expect(addresses(doc)).toMatchObject({ A1: "", B1: "", B2: "", B3: "" });
    expect(new Set(Object.values(addresses(doc)))).toEqual(new Set([""]));
  });

  it("ends with one address on every Sheet, so the title block lines agree", () => {
    let doc = address(campus(), "B1", "100 Battistoni Drive");
    doc = address(doc, "B1", "");
    doc = address(doc, "A1", "");
    doc = address(doc, "B1", "Winsted, CT");
    expect(new Set(Object.values(addresses(doc)))).toEqual(new Set(["Winsted, CT"]));
    expect(titleLinesThatDiffer(allSheets(doc)).filter((w) => w.kind === "titleDiffers" && w.field === "address")).toEqual([]);
  });

  it("changes every Sheet that read the same from A01, and still leaves a building typed differently alone", () => {
    let doc = address(campus(), "B1", "100 Battistoni Drive");
    doc = address(doc, "B3", "Ag Ed, 2 Farm Road");
    doc = address(doc, "A1", "Winsted, CT");
    expect(addresses(doc)).toMatchObject({ A1: "Winsted, CT", B1: "Winsted, CT", B2: "Winsted, CT", B3: "Ag Ed, 2 Farm Road" });
  });
});
