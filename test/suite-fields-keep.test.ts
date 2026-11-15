import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { deviceSuiteId } from "../src/document/device.ts";
import { findSheet } from "../src/document/sheet.ts";

type Action = Parameters<typeof applyAction>[0]["action"];

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** A job with one plan Sheet and two Devices on it. */
function job(): PlotDocument {
  const doc = apply(createProject({ name: "Suite" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  const blockId = doc.stencil.blocks.find((block) => block.categoryId === "cameras")!.id;
  return apply(
    doc,
    { type: "dropDevice", sheetId: "B1", blockId, xIn: 4, yIn: 4 },
    { type: "dropDevice", sheetId: "B1", blockId, xIn: 8, yIn: 4 },
  );
}

/** The job as a .plt holding the suite fields an import writes (suite spec KAL-584). */
function withSuiteFields(doc: PlotDocument): string {
  const raw = JSON.parse(serializePlot(doc));
  raw.stencil.categories[0].libraryEntryId = "lib-camera";
  raw.stencil.blocks[0].libraryEntryId = "lib-camera-ptz";
  raw.devices[0].suiteId = "walkthru-node-7";
  raw.devices[0].wing = "East";
  for (const section of raw.sections) {
    for (const sheet of section.sheets) if (sheet.id === "B1") Object.assign(sheet, { building: "HP 20", wing: "North" });
  }
  return JSON.stringify(raw);
}

describe("suite fields survive open and save", () => {
  it("keeps the suite id, library links and wings through a reopen", () => {
    const opened = parsePlot(withSuiteFields(job()));
    const again = parsePlot(serializePlot(opened));
    expect(again.stencil.categories[0]!.libraryEntryId).toBe("lib-camera");
    expect(again.stencil.blocks[0]!.libraryEntryId).toBe("lib-camera-ptz");
    expect(again.devices[0]!.suiteId).toBe("walkthru-node-7");
    expect(again.devices[0]!.wing).toBe("East");
    expect(findSheet(again, "B1")!.wing).toBe("North");
    expect(findSheet(again, "B1")!.building).toBe("HP 20");
  });

  it("keeps them after an edit and a save", () => {
    const opened = parsePlot(withSuiteFields(job()));
    const moved = apply(opened, { type: "setSheetBuildingFloor", sheetId: "B1", buildingFloor: 2 });
    const again = parsePlot(serializePlot(moved));
    expect(again.devices.find((device) => device.suiteId === "walkthru-node-7")?.wing).toBe("East");
    expect(findSheet(again, "B1")!.wing).toBe("North");
  });

  it("opens and saves an older job without them unchanged", () => {
    // Opening a job tidies it once (old defaults filled in), so compare the first save with the next.
    const text = serializePlot(parsePlot(serializePlot(job())));
    expect(text).not.toMatch(/suiteId|libraryEntryId|"wing"/);
    expect(serializePlot(parsePlot(text))).toBe(text);
  });

  it("drops blank or broken values instead of saving them", () => {
    const raw = JSON.parse(serializePlot(job()));
    raw.devices[0].suiteId = "   ";
    raw.devices[1].suiteId = 42;
    raw.stencil.categories[0].libraryEntryId = "";
    const again = parsePlot(serializePlot(parsePlot(JSON.stringify(raw))));
    expect(again.devices.every((device) => device.suiteId === undefined)).toBe(true);
    expect(again.stencil.categories[0]!.libraryEntryId).toBeUndefined();
  });

  it("knows a Plot-made Device by its own id", () => {
    const doc = job();
    expect(deviceSuiteId(doc.devices[0]!)).toBe(doc.devices[0]!.id);
  });
});

describe("Duplicate Page and suite ids", () => {
  it("keeps every source Device's suite id and gives each copy its own", () => {
    const opened = parsePlot(withSuiteFields(job()));
    const doc = apply(opened, { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true });
    const source = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B1");
    const copies = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B2");
    expect(source.map((device) => device.suiteId)).toContain("walkthru-node-7");
    expect(copies).toHaveLength(2);
    // A copy on floor 2 is another real camera, so two Devices never share one suite id.
    const ids = doc.devices.map(deviceSuiteId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(copies.every((device) => device.suiteId === undefined && device.wing === undefined)).toBe(true);
  });

  it("carries the Page's building and wing to the copy", () => {
    const doc = apply(parsePlot(withSuiteFields(job())), { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: false });
    const copy = findSheet(doc, "B2")!;
    expect(copy.building).toBe("HP 20");
    expect(copy.wing).toBe("North");
  });
});
