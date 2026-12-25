import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createProject,
  encodeUnderlayBytes,
  findSheet,
  formatSheetInSet,
  openPlot,
  parsePlot,
  placedDevicesOnSheet,
  savePlot,
  serializePlot,
} from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";
import { retitleForFloor } from "../src/document/duplicate.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-duplicate-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withSheet(floor = 1) {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B", buildingFloor: floor },
  });
}

function drop(document: ReturnType<typeof createProject>, blockId: string, xIn = 4, yIn = 3, sheetId = "B1") {
  return applyAction({
    document,
    action: { type: "dropDevice", sheetId, blockId, xIn, yIn },
  });
}

function placeUnderlay(document: ReturnType<typeof createProject>, sheetId = "B1") {
  return applyAction({
    document,
    action: {
      type: "placeUnderlay",
      sheetId,
      fileName: "earth.png",
      mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
      sourceWidth: 48,
      sourceHeight: 32,
    },
  });
}

function duplicate(
  document: ReturnType<typeof createProject>,
  buildingFloor: number,
  bringDevices: boolean,
  sheetId = "B1",
) {
  return applyAction({
    document,
    action: { type: "duplicateSheet", sheetId, buildingFloor, bringDevices },
  });
}

describe("Duplicate Sheet", () => {
  it("defaults Bring Devices to yes and remembers the last choice", () => {
    const created = createProject({ name: "Adelphi Site" });
    expect(created.duplicateBringDevices).toBe(true);

    let document = withSheet();
    document = drop(document, "block-c");
    const without = duplicate(document, 2, false);
    expect(without.duplicateBringDevices).toBe(false);
    const withDevices = duplicate(without, 3, true);
    expect(withDevices.duplicateBringDevices).toBe(true);

    const opened = openPlot({
      path: savePlot({
        document: withDevices,
        path: path.join(tempDir(), "Adelphi Site.plt"),
      }),
    });
    expect(opened.duplicateBringDevices).toBe(true);
  });

  it("copies Devices as new objects renamed from the new floor", () => {
    let document = withSheet(1);
    document = drop(document, "block-c", 4, 3);
    document = drop(document, "block-c", 6, 3);
    const source = document.devices.map((device) => device.id);
    document = duplicate(document, 2, true);

    const floor1 = placedDevicesOnSheet(document.devices, "B1");
    const floor2 = placedDevicesOnSheet(document.devices, "B2");
    expect(floor1.map((device) => device.name)).toEqual(["C-1-01", "C-1-02"]);
    expect(floor2.map((device) => device.name)).toEqual(["C-2-01", "C-2-02"]);
    expect(floor2.map((device) => device.id).some((id) => source.includes(id))).toBe(false);
    expect(floor2[0]?.placement).toMatchObject({ kind: "placed", sheetId: "B2", xIn: 4, yIn: 3 });
    expect(floor2[1]?.placement).toMatchObject({ kind: "placed", sheetId: "B2", xIn: 6, yIn: 3 });
  });

  it("leaves Devices off the copy when Bring Devices is no", () => {
    let document = withSheet(1);
    document = drop(document, "block-c");
    document = placeUnderlay(document);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = applyAction({
      document,
      action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "drawingTitle", value: "Level 1" } },
    });
    document = duplicate(document, 2, false);

    expect(placedDevicesOnSheet(document.devices, "B1").map((device) => device.name)).toEqual(["C-1-01"]);
    expect(placedDevicesOnSheet(document.devices, "B2")).toEqual([]);
    expect(findSheet(document, "B2")?.viewport.underlay?.source.fileName).toBe("earth.png");
    expect(findSheet(document, "B2")?.notes?.notes).toHaveLength(1);
    expect(findSheet(document, "B2")?.titleBlock.drawingTitle).toBe("Level 1");
  });

  it("keeps title block, Underlay, Notes, Markers, and Shapes independent after the copy", () => {
    let document = withSheet(1);
    document = drop(document, "block-c", 5, 4);
    document = placeUnderlay(document);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    const noteId = findSheet(document, "B1")!.notes!.notes[0]!.id;
    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B1", noteId, text: "Mount at 9 ft" },
    });
    document = applyAction({
      document,
      action: { type: "addMarker", sheetId: "B1", noteId, xIn: 8, yIn: 6 },
    });
    document = applyAction({
      document,
      action: { type: "drawLine", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 } },
    });
    document = applyAction({
      document,
      action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "site", value: "Adelphi" } },
    });
    document = duplicate(document, 2, true);

    const sourceBefore = findSheet(document, "B1")!;
    const copy = findSheet(document, "B2")!;
    expect(copy.notes?.notes[0]?.id).not.toBe(sourceBefore.notes?.notes[0]?.id);
    expect(copy.markers[0]?.id).not.toBe(sourceBefore.markers[0]?.id);
    expect(copy.markers[0]?.noteId).toBe(copy.notes?.notes[0]?.id);
    expect(copy.shapes[0]?.id).not.toBe(sourceBefore.shapes[0]?.id);

    document = applyAction({
      document,
      action: { type: "editNote", sheetId: "B2", noteId: copy.notes!.notes[0]!.id, text: "Changed on copy" },
    });
    document = applyAction({ document, action: { type: "nudgeUnderlay", sheetId: "B2", xIn: 1.5, yIn: 0.5 } });
    document = applyAction({
      document,
      // The site is typed once for the set now, so the copy's own field is its drawing title.
      action: { type: "editTitleBlockField", sheetId: "B2", edit: { field: "drawingTitle", value: "Copy title" } },
    });
    const sourceDeviceBefore = placedDevicesOnSheet(document.devices, "B1")[0]!;
    const copiedDevice = placedDevicesOnSheet(document.devices, "B2")[0]!;
    document = applyAction({
      document,
      action: { type: "setShapeStroke", sheetId: "B2", shapeId: copy.shapes[0]!.id, stroke: { color: "#c00" } },
    });
    document = applyAction({
      document,
      action: { type: "resizeDevice", deviceId: copiedDevice.id, widthIn: 2.2, heightIn: 2.2 },
    });

    const source = findSheet(document, "B1")!;
    expect(source.notes?.notes[0]?.text).toBe("Mount at 9 ft");
    expect(source.titleBlock.site).toBe("Adelphi");
    expect(source.titleBlock.drawingTitle).not.toBe("Copy title");
    expect(source.viewport.underlay?.placement).toEqual(sourceBefore.viewport.underlay?.placement);
    expect(source.shapes[0]?.stroke.color).not.toBe("#c00");
    const sourceDevice = placedDevicesOnSheet(document.devices, "B1")[0]!;
    expect(sourceDevice.id).not.toBe(copiedDevice.id);
    expect(sourceDevice.placement).toEqual(sourceDeviceBefore.placement);
    expect(sourceDevice.placement).toMatchObject({ kind: "placed", sheetId: "B1", xIn: 5, yIn: 4 });
    const resized = placedDevicesOnSheet(document.devices, "B2")[0]!;
    expect(resized.placement).toMatchObject({ kind: "placed", sheetId: "B2", widthIn: 2.2, heightIn: 2.2 });
  });

  it("saves and opens both Sheets and both Device sets", () => {
    let document = withSheet(1);
    document = drop(document, "block-c");
    document = drop(document, "block-d", 7, 4);
    document = placeUnderlay(document);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = duplicate(document, 2, true);

    const opened = openPlot({
      path: savePlot({
        document,
        path: path.join(tempDir(), "Adelphi Site.plt"),
      }),
    });
    expect(opened.sections[1]?.sheets.map((sheet) => sheet.id)).toEqual(["B1", "B2"]);
    expect(placedDevicesOnSheet(opened.devices, "B1").map((device) => device.name)).toEqual(["C-1-01", "D-1-01"]);
    expect(placedDevicesOnSheet(opened.devices, "B2").map((device) => device.name)).toEqual(["C-2-01", "D-2-01"]);
    expect(findSheet(opened, "B2")?.viewport.underlay?.source.fileName).toBe("earth.png");
    expect(findSheet(opened, "B2")?.notes?.notes).toHaveLength(1);
  });

  it("keeps Sheet in Set honest after the new Sheet exists", () => {
    let document = withSheet(1);
    expect(formatSheetInSet(document, "B1")).toBe("1 of 1");
    document = duplicate(document, 2, false);
    expect(formatSheetInSet(document, "B1")).toBe("1 of 2");
    expect(formatSheetInSet(document, "B2")).toBe("2 of 2");
    document = duplicate(document, 3, false, "B2");
    expect(formatSheetInSet(document, "B3")).toBe("3 of 3");
  });

  it("allows the same floor and continues the Series on that floor", () => {
    let document = withSheet(1);
    document = drop(document, "block-c");
    document = duplicate(document, 1, true);
    expect(placedDevicesOnSheet(document.devices, "B1").map((device) => device.name)).toEqual(["C-1-01"]);
    expect(placedDevicesOnSheet(document.devices, "B2").map((device) => device.name)).toEqual(["C-1-02"]);
  });

  it("rejects an empty or invalid building floor", () => {
    const document = withSheet(1);
    expect(() => duplicate(document, 0, true)).toThrow(/Type a floor of 1 or more/);
    expect(() => duplicate(document, 1.25, true)).toThrow(/Type a floor of 1 or more/);
    expect(() => duplicate(document, -12, true)).toThrow(/Type a floor of 1 or more/);
  });

  it("names a new Page Page B01, and gives a copy the new number whether its source says Page or Sheet (KAL-592)", () => {
    const fresh = withSheet(1);
    expect(findSheet(fresh, "B1")!.name).toBe("Page B01");
    expect(findSheet(duplicate(fresh, 2, false), "B2")!.name).toBe("Page B02");
    const old = { ...fresh, sections: fresh.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => ({ ...sheet, name: "Sheet B01", titleBlock: { ...sheet.titleBlock, drawingTitle: "Sheet B01" } })) })) };
    const copy = findSheet(duplicate(old, 2, false), "B2")!;
    expect(copy.name).toBe("Page B02");
    expect(copy.titleBlock.drawingTitle).toBe("Page B02");
  });

  it("duplicates a Sheet with no Devices", () => {
    let document = withSheet(1);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = duplicate(document, 2, true);
    expect(document.devices).toEqual([]);
    expect(findSheet(document, "B2")?.notes?.notes).toHaveLength(1);
    expect(findSheet(document, "B2")?.id).toBe("B2");
  });

  it("duplicates twice in a row from the source and from the copy", () => {
    let document = withSheet(1);
    document = drop(document, "block-c");
    document = duplicate(document, 2, true);
    document = duplicate(document, 2, true, "B1");
    document = duplicate(document, 3, true, "B2");
    expect(document.sections[1]?.sheets.map((sheet) => sheet.id)).toEqual(["B1", "B2", "B3", "B4"]);
    expect(placedDevicesOnSheet(document.devices, "B2").map((device) => device.name)).toEqual(["C-2-01"]);
    expect(placedDevicesOnSheet(document.devices, "B3").map((device) => device.name)).toEqual(["C-2-02"]);
    expect(placedDevicesOnSheet(document.devices, "B4").map((device) => device.name)).toEqual(["C-3-01"]);
  });

  it("does not copy Unplaced Devices onto the new Sheet", () => {
    let document = withSheet(1);
    document = applyAction({
      document,
      action: { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 },
    });
    document = drop(document, "block-c", 4, 3);
    document = duplicate(document, 2, true);
    expect(document.devices.filter((device) => device.placement.kind === "unplaced")).toHaveLength(1);
    expect(placedDevicesOnSheet(document.devices, "B2").map((device) => device.name)).toEqual(["C-2-01"]);
  });

  it("opens an older PLT without a remembered choice as Bring Devices yes", () => {
    const created = withSheet(1);
    const raw = JSON.parse(serializePlot(created)) as { duplicateBringDevices?: boolean };
    delete raw.duplicateBringDevices;
    const opened = parsePlot(`${JSON.stringify(raw, null, 2)}\n`);
    expect(opened.duplicateBringDevices).toBe(true);
  });
});

describe("Duplicate Sheet for the next floor (workflow audit 5)", () => {
  it("clears network facts and revisions by default, and takes the title from the dialog", () => {
    let document = withSheet(1);
    document = drop(document, "block-c");
    const cameraId = document.devices[0]!.id;
    document = applyAction({ document, action: { type: "editPatchingField", deviceId: cameraId, field: "ip", value: "10.20.1.102" } });
    document = applyAction({ document, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "drawingTitle", value: "First Floor Security Plan" } } });
    document = applyAction({ document, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "revision", row: 0, column: "number", value: "0" } } });
    const copy = applyAction({
      document,
      action: { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true, title: "Second Floor Security Plan" },
    });
    const b2 = findSheet(copy, "B2")!;
    expect(b2.titleBlock.drawingTitle).toBe("Second Floor Security Plan");
    expect(b2.titleBlock.revisions.every((row) => row.number === "")).toBe(true);
    expect(findSheet(copy, "B1")!.titleBlock.revisions[0]!.number).toBe("0");
    const floor2 = placedDevicesOnSheet(copy.devices, "B2");
    expect(floor2.map((device) => [device.name, device.patch.ip])).toEqual([["C-2-01", ""]]);
    expect(copy.devices.find((device) => device.id === cameraId)!.patch.ip).toBe("10.20.1.102");

    const kept = applyAction({
      document,
      action: { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true, copyPatch: true, copyRevisions: true },
    });
    expect(placedDevicesOnSheet(kept.devices, "B2")[0]!.patch.ip).toBe("10.20.1.102");
    expect(findSheet(kept, "B2")!.titleBlock.revisions[0]!.number).toBe("0");
  });

  it("swaps the floor word in a title", () => {
    expect(retitleForFloor("First Floor Security Plan", 1, 2)).toBe("Second Floor Security Plan");
    expect(retitleForFloor("FIRST FLOOR PLAN", 1, 3)).toBe("THIRD FLOOR PLAN");
    expect(retitleForFloor("Level 1 Access Control", 1, 2)).toBe("Level 2 Access Control");
    expect(retitleForFloor("1st Floor Cameras", 1, 2)).toBe("2nd Floor Cameras");
    expect(retitleForFloor("Security Plan", 1, 2)).toBe("Security Plan");
  });
});
