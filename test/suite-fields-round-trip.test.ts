import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";

type Action = Parameters<typeof applyAction>[0]["action"];

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** A job with two placed cameras on B1, saved as Plot writes it today (no suite fields). */
function plainJob(): PlotDocument {
  return apply(
    createProject({ name: "Suite", now: new Date("2026-11-15T00:00:00Z") }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 8, yIn: 4 },
  );
}

/** The same job as another suite app would write it: suite ids, library links and Wings (KAL-584). */
function suiteJob(): PlotDocument {
  const raw = JSON.parse(serializePlot(plainJob())) as Record<string, any>;
  raw.devices = raw.devices.map((device: Record<string, unknown>, index: number) => ({ ...device, suiteId: `wt-node-${index + 1}`, wing: "East" }));
  raw.stencil.categories = raw.stencil.categories.map((category: Record<string, unknown>) => ({ ...category, libraryEntryId: `lib-${String(category.id)}` }));
  raw.stencil.blocks = raw.stencil.blocks.map((block: Record<string, unknown>) => ({ ...block, libraryEntryId: `lib-${String(block.id)}` }));
  for (const section of raw.sections) for (const sheet of section.sheets) sheet.wing = "East";
  return parsePlot(JSON.stringify(raw));
}

describe("suite fields survive open and save (KAL-589)", () => {
  it("keeps every suite field through open, save and open again", () => {
    const opened = suiteJob();
    const again = parsePlot(serializePlot(opened));
    expect(again.devices.map((device) => device.suiteId)).toEqual(["wt-node-1", "wt-node-2"]);
    expect(again.devices.every((device) => device.wing === "East")).toBe(true);
    expect(again.stencil.categories.every((category) => category.libraryEntryId === `lib-${category.id}`)).toBe(true);
    expect(again.stencil.blocks.find((block) => block.id === "block-c")?.libraryEntryId).toBe("lib-block-c");
    expect(findSheet(again, "B1")?.wing).toBe("East");
    expect(JSON.parse(serializePlot(again))).toEqual(JSON.parse(serializePlot(opened)));
  });

  it("leaves an older job without them exactly as it was", () => {
    const text = serializePlot(plainJob());
    const opened = parsePlot(text);
    // Same data (Plot may reorder keys inside a Notes frame on open, as before).
    expect(JSON.parse(serializePlot(opened))).toEqual(JSON.parse(text));
    expect(text).not.toMatch(/"suiteId"|"libraryEntryId"|"wing"/);
  });

  it("drops a blank or non-text suite field instead of saving junk", () => {
    const raw = JSON.parse(serializePlot(plainJob())) as Record<string, any>;
    raw.devices[0].suiteId = "  ";
    raw.devices[1].suiteId = 42;
    const opened = parsePlot(JSON.stringify(raw));
    expect(opened.devices.map((device) => device.suiteId)).toEqual([undefined, undefined]);
  });

  it("Duplicate Page keeps each placed Block's suite id", () => {
    const doc = apply(suiteJob(), { type: "duplicateSheet", sheetId: "B1", buildingFloor: 2, bringDevices: true });
    const copies = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === "B2");
    expect(copies).toHaveLength(2);
    expect(copies.map((device) => device.suiteId).sort()).toEqual(["wt-node-1", "wt-node-2"]);
    expect(findSheet(doc, "B2")?.wing).toBe("East");
  });
});
