import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { writePlot } from "../src/document/plot-store.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/index.ts";
import { deviceField, nextSequence, sequenceInName } from "../src/document/device.ts";
import { parsePatchingTable, parsePatchingXlsx, patchingXlsxPathFor, serializePatchingXlsx } from "../src/document/patching.ts";
import { applyScheduleExcelOn, parseScheduleTable, parseScheduleXlsx, serializeScheduleXlsx } from "../src/document/schedule.ts";
import { importSummary } from "../src/document/excel-import.ts";
import { autoRoomsFor, excelLocation, withAutoLocations, zoneRoomsOf } from "../src/document/auto-location.ts";
import { nextTagPreview } from "../src/shell/place-bar.ts";

/**
 * Two decisions the owner made after the seventh review (2026-09-29):
 * tags keep going after the highest (C-1-99 then C-1-100), and the Excel
 * Location column carries the room, which stays automatic on the way back.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

function job(): PlotDocument {
  return apply(createProject({ name: "Decisions" }), { type: "createSheet", section: "B", buildingFloor: 1 });
}

function names(doc: PlotDocument): string[] {
  return doc.devices.map((device) => device.name);
}

describe("tag numbers keep going after the highest", () => {
  const importC199 = (doc: PlotDocument) =>
    apply(doc, { type: "openSchedule", kind: "camera" }, { type: "applyScheduleExcel", kind: "camera", rows: parseScheduleTable([["Tag", "Type"], ["C-1-99", "C"]]) });

  it("places C-1-100 after an import brought in C-1-99, never filling C-1-03", () => {
    let doc = apply(job(), { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 3, yIn: 3 }, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 3 });
    doc = importC199(doc);
    expect(names(doc)).toEqual(["C-1-01", "C-1-02", "C-1-99"]);
    doc = apply(doc, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 5, yIn: 3 }, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 6, yIn: 3 });
    expect(names(doc).slice(3)).toEqual(["C-1-100", "C-1-101"]);
  });

  it("an Unplaced Device made by hand also takes C-1-100", () => {
    const doc = apply(importC199(job()), { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 });
    expect(names(doc)).toEqual(["C-1-99", "C-1-100"]);
  });

  it("a new Excel row with a tag Plot cannot read still numbers after the highest", () => {
    const doc = apply(importC199(job()), { type: "applyScheduleExcel", kind: "camera", rows: parseScheduleTable([["Tag", "Type"], ["C-1-99", "C"], ["C-lobby", "C"]]) });
    const lobby = doc.devices.find((device) => device.name === "C-lobby")!;
    expect(lobby.sequence).toBe(100);
    expect(names(apply(doc, { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 })).at(-1)).toBe("C-1-101");
  });

  it("the place bar's preview says the tag the next drop gets", () => {
    const doc = importC199(job());
    const block = doc.stencil.blocks.find((item) => item.id === "block-c")!;
    expect(nextTagPreview(doc, block, 1)).toBe("C-1-100");
  });

  it("a gap left by a Delete is never filled", () => {
    let doc = job();
    for (let i = 0; i < 4; i += 1) doc = apply(doc, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 3 + i, yIn: 3 });
    doc = { ...doc, deviceDeleteMode: "gap" };
    const second = doc.devices[1]!.id;
    doc = apply(doc, { type: "deleteDevice", deviceId: second, mode: "gap" });
    doc = apply(doc, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 8, yIn: 3 });
    expect(names(doc)).toEqual(["C-1-01", "C-1-03", "C-1-04", "C-1-05"]);
  });

  it("a tag typed in a Schedule counts, so the next drop never twins it", () => {
    let doc = apply(job(), { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 3, yIn: 3 });
    doc = apply(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "tag", value: "C-1-07" });
    doc = apply(doc, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 3 });
    expect(names(doc)).toEqual(["C-1-07", "C-1-08"]);
  });

  it("reads a tag's number by its Series", () => {
    const series = job().stencil.series.find((item) => item.id === "series-c")!;
    expect(sequenceInName("C-1-100", series, 1)).toBe(100);
    expect(sequenceInName("c-1-07", series, 1)).toBe(7);
    expect(sequenceInName("C-2-07", series, 1)).toBeNull();
    expect(sequenceInName("CR-1-07", series, 1)).toBeNull();
    expect(nextSequence([], "series-c", 1, series)).toBe(1);
  });
});

/** A 10 x 6 room in 0.2 in walls, named Library 103, with a camera in it and one Unplaced. */
function roomJob(): PlotDocument {
  let doc = apply(
    job(),
    { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
    { type: "drawZone", sheetId: S, at: P(5, 5), name: "Library 103" },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 5, yIn: 5 },
  );
  doc = apply(doc, { type: "openSchedule", kind: "camera" });
  return doc;
}

function zoneId(doc: PlotDocument): string {
  return findSheet(doc, S)!.shapes.find((shape) => shape.geom.kind === "zone")!.id;
}

function rename(doc: PlotDocument, name: string): PlotDocument {
  return apply(doc, { type: "editWalls", sheetId: S, edit: { op: "zoneName", shapeId: zoneId(doc), name } });
}

/** What the grid shows for the camera: typed, or the room it sits in. */
function shownLocation(doc: PlotDocument): string {
  const camera = doc.devices[0]!;
  return deviceField(camera, "location") || (zoneRoomsOf(doc)[camera.id] ?? "");
}

describe("Excel's Location column is the room (Camera Schedule)", () => {
  it("exports the room the camera sits in", async () => {
    const doc = roomJob();
    const shown = withAutoLocations(doc, autoRoomsFor(doc));
    const rows = await parseScheduleXlsx(serializeScheduleXlsx(shown, "camera"));
    expect(rows[0]!.location).toBe("Library 103");
    expect(deviceField(doc.devices[0]!, "location")).toBe("");
  });

  it("re-imports the same room as automatic, so a later Zone rename flows through", () => {
    let doc = apply(roomJob(), { type: "exportSchedule", kind: "camera" });
    expect(doc.scheduleCopies.camera[0]!.autoLocation).toBe("Library 103");
    doc = apply(doc, { type: "applyScheduleExcel", kind: "camera", rows: parseScheduleTable([["Tag", "Location"], ["C-1-01", "Library 103"]]) });
    expect(deviceField(doc.devices[0]!, "location")).toBe("");
    expect(shownLocation(rename(doc, "Media Center"))).toBe("Media Center");
  });

  it("stores a different room as typed, and it survives a Zone rename", () => {
    let doc = apply(roomJob(), { type: "exportSchedule", kind: "camera" });
    doc = apply(doc, { type: "applyScheduleExcel", kind: "camera", rows: parseScheduleTable([["Tag", "Location"], ["C-1-01", "Server Room"]]) });
    expect(deviceField(doc.devices[0]!, "location")).toBe("Server Room");
    expect(shownLocation(rename(doc, "Media Center"))).toBe("Server Room");
  });

  it("a room renamed between export and import is not typed back from the old file", () => {
    let doc = apply(roomJob(), { type: "exportSchedule", kind: "camera" });
    doc = rename(doc, "Media Center");
    doc = apply(doc, { type: "applyScheduleExcel", kind: "camera", rows: parseScheduleTable([["Tag", "Location"], ["C-1-01", "Library 103"]]) });
    expect(deviceField(doc.devices[0]!, "location")).toBe("");
    expect(shownLocation(doc)).toBe("Media Center");
  });

  it("an untouched round trip of a typed room counts no Device as changed (2026-10-22)", () => {
    let doc = roomJob();
    const id = doc.devices[0]!.id;
    doc = apply(doc, { type: "editScheduleField", deviceId: id, field: "location", value: "Library 103" }, { type: "exportSchedule", kind: "camera" });
    const result = applyScheduleExcelOn({ document: doc, kind: "camera", rows: parseScheduleTable([["Tag", "Location"], ["C-1-01", "Library 103"]]), rooms: autoRoomsFor(doc) });
    expect(deviceField(result.devices.find((device) => device.id === id)!, "location")).toBe("");
    expect(result.report.updated).toEqual([]);
    expect(importSummary(result.report)).toBe("Nothing changed");
  });

  it("reads Excel's cell against the room: same is blank, different is typed", () => {
    expect(excelLocation(" Library 103 ", "d1", { d1: "Library 103" })).toBe("");
    expect(excelLocation("Lobby", "d1", { d1: "Library 103" })).toBe("Lobby");
    expect(excelLocation("Old name", "d1", {}, "Old name")).toBe("");
    expect(excelLocation("", "d1", {})).toBe("");
  });
});

describe("Excel's Location column is the room (Patching Schedule)", () => {
  function patchJob(): PlotDocument {
    return apply(roomJob(), { type: "buildPatchingSchedule" }, { type: "openSchedule", kind: "patching" });
  }

  it("exports the room, and the same room comes back automatic", async () => {
    let doc = apply(patchJob(), { type: "exportSchedule", kind: "patching" });
    const shown = withAutoLocations(doc, autoRoomsFor(doc));
    const rows = await parsePatchingXlsx(serializePatchingXlsx(shown));
    expect(rows[0]!.location).toBe("Library 103");
    doc = apply(doc, { type: "applyPatchingExcel", rows });
    expect(deviceField(doc.devices[0]!, "location")).toBe("");
    expect(shownLocation(rename(doc, "Media Center"))).toBe("Media Center");
  });

  it("a different room is stored as typed", () => {
    let doc = apply(patchJob(), { type: "exportSchedule", kind: "patching" });
    doc = apply(doc, { type: "applyPatchingExcel", rows: parsePatchingTable([["Tag", "Location"], ["C-1-01", "IDF 2"]]) });
    expect(deviceField(doc.devices[0]!, "location")).toBe("IDF 2");
    expect(shownLocation(rename(doc, "Media Center"))).toBe("IDF 2");
  });

  it("the workbook saved beside the .plt carries the room too", async () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-r8-"));
    const file = path.join(folder, "Decisions.plt");
    writePlot({ document: patchJob(), path: file, create: true, baseRevision: null });
    const rows = await parsePatchingXlsx(new Uint8Array(readFileSync(patchingXlsxPathFor(file))));
    expect(rows[0]!.location).toBe("Library 103");
  });
});
