import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { parsePatchingTable } from "../src/document/patching.ts";
import { parseScheduleTable } from "../src/document/schedule.ts";
import { planTableImport } from "../src/document/tables/excel.ts";
import { tableData } from "../src/document/tables/index.ts";
import { headingKey, oldHeadingOf, sameHeading } from "../src/document/tables/old-headings.ts";

/**
 * KAL-592: the schedules write the suite words (Page, Block), and a
 * spreadsheet written before them, with its Sheet and Device Name columns,
 * still imports.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]) => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

describe("old headings read as the new ones", () => {
  it("matches only the headings that were renamed", () => {
    expect(sameHeading("Sheet", "Page")).toBe(true);
    expect(sameHeading(" device  name ", "Block Name")).toBe(true);
    expect(sameHeading("Device Description", "Block Description")).toBe(true);
    // A paging or alarm Zone stays a Zone, and never meets Location.
    expect(sameHeading("Zone", "Location")).toBe(false);
    expect(headingKey("Zone Type")).toBe("zone type");
    expect(oldHeadingOf("Block Name")).toBe("Device Name");
    expect(oldHeadingOf("Tag")).toBeNull();
  });

  it("reads a Camera Schedule's old Sheet column as the Page column", () => {
    const old = parseScheduleTable([["Tag", "Type", "Sheet", "Description"], ["C-1-01", "C", "B01", "Lobby"]]);
    const now = parseScheduleTable([["Tag", "Type", "Page", "Description"], ["C-1-01", "C", "B01", "Lobby"]]);
    expect(old[0]?.sheet).toBe("B01");
    expect(old).toEqual(now);
  });

  it("knows an old Patching export by its Sheet column and skips its closet headings", () => {
    const head = ["Tag", "Description", "Sheet", "Location", "Switch", "Switch port", "Patch-panel port", "VLAN", "IP", "Subnet mask", "Gateway", "MAC"];
    const rows = parsePatchingTable([head, ["MDF", "", "", "", "", "", "", "", "", "", "", ""], ["C-1-01", "Lobby", "B01", "", "SW-1", "4", "", "", "10.0.0.9", "", "", ""]]);
    expect(rows.map((row) => row.tag)).toEqual(["C-1-01"]);
  });

  it("imports an old Demolition List by its Device Name column", () => {
    let doc = apply(createProject({ name: "Old words" }), { type: "createSheet", section: "B", buildingFloor: 1 });
    doc = apply(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 });
    const tag = doc.devices[0]!.name;
    doc = apply(doc, { type: "setDeviceStatus", deviceIds: [doc.devices[0]!.id], status: "remove" });
    const data = tableData(doc, "demo");
    const headers = data.columns.map((column) => column.header);
    expect(headers).toContain("Block Name");
    expect(headers).toContain("Page");
    // The file as Plot wrote it before the suite words.
    const old = headers.map((header) => (header === "Block Name" ? "Device Name" : header === "Block Description" ? "Device Description" : header === "Page" ? "Sheet" : header));
    const row = data.rows[0]!.cells.map((cell, at) => (headers[at] === "Block Description" ? "Take down with care" : cell));
    const plan = planTableImport({ shown: doc, id: "demo", rows: [old, row] });
    expect(plan.report.notImported).toEqual([]);
    expect(plan.report.changed).toEqual([tag]);
    expect(plan.edits.map((edit) => edit.value)).toEqual(["Take down with care"]);
  });
});
