import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { workbookZip } from "./xlsx-fixture.ts";
import { applyAction, createProject } from "../src/document/index.ts";
import { isPlainNumber, readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";
import { applyPatchingExcelOn, parsePatchingTable } from "../src/document/patching.ts";
import { importSummary } from "../src/document/excel-import.ts";
import { findInProject } from "../src/sheet/find-search.ts";
import { duplicateCells } from "../src/sheet/schedule-link.ts";
import { looksLikeRoom, nearestRoom, roomWords } from "../src/sheet/room-labels.ts";

function camerasOn(count: number) {
  let document = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (let i = 0; i < count; i += 1) {
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3 + i, yIn: 3 } });
  }
  return document;
}

describe("xlsx the way Excel writes it (workflow audit 4 and 13)", () => {
  it("reads a self-closing blank cell without shifting the row", async () => {
    const sheet = `<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Tag</t></is></c><c r="B1" t="inlineStr"><is><t>Description</t></is></c><c r="C1" t="inlineStr"><is><t>IP</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>C-1-01</t></is></c><c r="B2" s="1"/><c r="C2" t="inlineStr"><is><t>10.0.0.5</t></is></c></row><row r="3"/></sheetData>`;
    const rows = await readXlsxSheet(workbookZip({ sheets: [{ name: "Sheet1", xml: sheet }] }));
    expect(rows[1]).toEqual(["C-1-01", "", "10.0.0.5"]);
  });

  it("writes numbers as numbers, a bold frozen header and fitted widths, and reads them back", async () => {
    const bytes = writeXlsxSheet({ sheetName: "Patching Schedule", rows: [["Tag", "VLAN", "IP", "Port"], ["C-1-01", "20", "10.20.1.5", "01"]] });
    const xml = strFromU8(unzipSync(bytes)["xl/worksheets/sheet1.xml"]!);
    expect(xml).toContain(`<c r="B2"><v>20</v></c>`);
    expect(xml).toContain(`<c r="D2" t="inlineStr"><is><t xml:space="preserve">01</t></is></c>`);
    expect(xml).toContain(`state="frozen"`);
    expect(xml).toMatch(/<c r="A1" s="1" t="inlineStr">/);
    expect(xml).toContain(`<col min="3" max="3" width="12" customWidth="1"/>`);
    expect((await readXlsxSheet(bytes))[1]).toEqual(["C-1-01", "20", "10.20.1.5", "01"]);
    expect(isPlainNumber("10.20.1.5")).toBe(false);
    expect(isPlainNumber("1.50")).toBe(false);
    expect(isPlainNumber("12")).toBe(true);
  });
});

describe("a short Excel file changes only the columns it has", () => {
  it("does not blank the switch when the file has only Tag and IP", () => {
    let document = camerasOn(1);
    const id = document.devices[0]!.id;
    document = applyAction({ document, action: { type: "editPatchingField", deviceId: id, field: "switch", value: "SW-IDF120" } });
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    const rows = parsePatchingTable([["Tag", "IP"], ["C-1-01", "10.0.0.9"]]);
    const result = applyPatchingExcelOn({ document, rows });
    const camera = result.devices.find((device) => device.id === id)!;
    expect(camera.patch.switch).toBe("SW-IDF120");
    expect(camera.patch.ip).toBe("10.0.0.9");
    expect(importSummary(result.report)).toBe("Updated 1 Device");
  });
});

describe("Find", () => {
  it("finds a tag with or without dashes first, then rooms and IPs, then note text", () => {
    let document = camerasOn(3);
    const [a, b] = document.devices;
    document = applyAction({ document, action: { type: "editScheduleField", deviceId: b!.id, field: "location", value: "Office 104" } });
    document = applyAction({ document, action: { type: "editPatchingField", deviceId: a!.id, field: "ip", value: "10.20.1.104" } });
    expect(findInProject(document, "c102").map((hit) => (hit.kind === "device" ? hit.tag : ""))).toEqual(["C-1-02"]);
    const hits = findInProject(document, "104");
    expect(hits.map((hit) => (hit.kind === "device" ? `${hit.tag} ${hit.field}` : ""))).toEqual(["C-1-01 IP", "C-1-02 Location"]);
    expect(findInProject(document, "  ")).toEqual([]);
  });
});

describe("Schedule marks and room names", () => {
  it("marks an IP or a switch port another row already uses", () => {
    const keys = ["tag", "switch", "switchPort", "ip"] as const;
    const cells = [["C-1-01", "SW-1", "3", "10.0.0.2"], ["C-2-01", "SW-1", "3", "10.0.0.2"], ["C-2-02", "SW-2", "3", ""]];
    expect(duplicateCells(keys, cells).sort()).toEqual([[0, 2], [0, 3], [1, 2], [1, 3]]);
  });

  it("takes the nearest capitalised room label within reach, in plain words", () => {
    expect(looksLikeRoom("OFFICE 104")).toBe(true);
    expect(looksLikeRoom("120'-0\"")).toBe(false);
    expect(looksLikeRoom("SCALE: 1/8\" = 1'-0\"")).toBe(false);
    expect(looksLikeRoom("Sample drawing")).toBe(false);
    expect(roomWords("IDF 120")).toBe("IDF 120");
    expect(roomWords("OPEN OFFICE")).toBe("Open Office");
    const labels = [{ text: "OFFICE 104", xIn: 2, yIn: 2 }, { text: "LOBBY", xIn: 10, yIn: 2 }];
    expect(nearestRoom(labels, 3, 2.5, 4)).toBe("Office 104");
    expect(nearestRoom(labels, 20, 20, 4)).toBe("");
  });
});
