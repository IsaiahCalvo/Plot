import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { parseScheduleTable } from "../src/document/schedule.ts";
import { tagCounterKey } from "../src/document/device.ts";
import { parseTagCounters, tagInSeries } from "../src/document/tag-counters.ts";
import { nextTagPreview } from "../src/shell/place-bar.ts";

/**
 * Round 9: tags are never reused. The PLT keeps a high-water counter per
 * Series and floor, so deleting the highest tag does not free its number.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const C1 = tagCounterKey("series-c", 1);

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
const drop = (xIn = 3): Action => ({ type: "dropDevice", sheetId: S, blockId: "block-c", xIn, yIn: 3 });
const job = () => apply(createProject({ name: "Counter" }), { type: "createSheet", section: "B", buildingFloor: 1 });
const names = (doc: PlotDocument) => doc.devices.map((device) => device.name);
const idOf = (doc: PlotDocument, name: string) => doc.devices.find((device) => device.name === name)!.id;
const reload = (doc: PlotDocument) => parsePlot(serializePlot(doc));

describe("deleting the highest tag does not free its number", () => {
  for (const mode of ["gap", "resequence"] as const) {
    it(`C-1-03 deleted (${mode}) makes the next drop C-1-04`, () => {
      let doc = apply(job(), drop(3), drop(4), drop(5));
      doc = apply(doc, { type: "deleteDevice", deviceId: idOf(doc, "C-1-03"), mode });
      expect(doc.tagCounters?.[C1]).toBe(3);
      doc = apply(doc, drop(6));
      expect(names(doc)).toEqual(["C-1-01", "C-1-02", "C-1-04"]);
    });
  }

  it("the place bar's preview says the same number", () => {
    let doc = apply(job(), drop(3), drop(4));
    doc = apply(doc, { type: "deleteDevice", deviceId: idOf(doc, "C-1-02"), mode: "gap" });
    const block = doc.stencil.blocks.find((item) => item.id === "block-c")!;
    expect(nextTagPreview(doc, block, 1)).toBe("C-1-03");
  });

  it("the counter is saved in the .plt and the number stays retired after a reload", () => {
    let doc = apply(job(), drop(3), drop(4));
    doc = apply(doc, { type: "deleteDevice", deviceId: idOf(doc, "C-1-02"), mode: "gap" });
    const text = serializePlot(doc);
    expect(JSON.parse(text).tagCounters).toEqual({ [C1]: 2 });
    doc = apply(parsePlot(text), drop(5));
    expect(names(doc)).toEqual(["C-1-01", "C-1-03"]);
  });

  it("each floor and each Series keeps its own counter", () => {
    let doc = apply(job(), { type: "createSheet", section: "B", buildingFloor: 2 }, drop(3), drop(4));
    doc = apply(doc, { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 3, yIn: 3 }, { type: "dropDevice", sheetId: S, blockId: "block-dc", xIn: 5, yIn: 5 });
    expect(doc.tagCounters?.[C1]).toBe(2);
    expect(doc.tagCounters?.[tagCounterKey("series-c", 2)]).toBe(1);
    expect(names(doc)).toContain("C-2-01");
  });
});

describe("an old .plt without the counter", () => {
  const legacy = (doc: PlotDocument): string => {
    const raw = JSON.parse(serializePlot(doc));
    delete raw.tagCounters;
    return JSON.stringify(raw);
  };

  it("is seeded from its highest tag on open", () => {
    const old = parsePlot(legacy(apply(job(), drop(3), drop(4), drop(5))));
    expect(old.tagCounters?.[C1]).toBe(3);
    const doc = apply(old, { type: "deleteDevice", deviceId: idOf(old, "C-1-03"), mode: "gap" }, drop(6));
    expect(names(doc)).toEqual(["C-1-01", "C-1-02", "C-1-04"]);
  });

  it("a saved counter is never lowered by the Devices, and junk in it is dropped", () => {
    const raw = JSON.parse(serializePlot(apply(job(), drop(3))));
    raw.tagCounters = { [C1]: 40, "series-c@2": -3, "bad": 5, "series-c@3": "7" };
    const doc = parsePlot(JSON.stringify(raw));
    expect(doc.tagCounters).toEqual({ [C1]: 40 });
    expect(names(apply(doc, drop(4)))).toEqual(["C-1-01", "C-1-41"]);
    expect(parseTagCounters(null)).toEqual({});
    expect(parseTagCounters([1, 2])).toEqual({});
  });

  it("an old file whose Devices sit above a lower saved counter takes the Devices' number", () => {
    const raw = JSON.parse(serializePlot(apply(job(), drop(3), drop(4), drop(5))));
    raw.tagCounters = { [C1]: 1 };
    expect(parsePlot(JSON.stringify(raw)).tagCounters?.[C1]).toBe(3);
  });
});

describe("undo and redo put the counter back exactly", () => {
  it("undo of a drop lowers it to what it was; redo raises it; undo of a delete keeps it", () => {
    const history = createHistory();
    let doc = job();
    history.reset(doc);
    const step = (action: Action, label: string) => (doc = applyWithHistory({ history, document: doc, action, label }));
    step(drop(3), "Drop C-1-01");
    step(drop(4), "Drop C-1-02");
    step({ type: "deleteDevice", deviceId: idOf(doc, "C-1-02"), mode: "gap" }, "Delete C-1-02");
    expect(doc.tagCounters?.[C1]).toBe(2);
    doc = history.undo()!.document; // the delete
    expect(names(doc)).toEqual(["C-1-01", "C-1-02"]);
    expect(doc.tagCounters?.[C1]).toBe(2);
    doc = history.undo()!.document; // the second drop
    expect(doc.tagCounters?.[C1]).toBe(1);
    // A drop now is C-1-02 again: that number was never kept, the undo took it back.
    expect(names(apply(doc, drop(5)))).toEqual(["C-1-01", "C-1-02"]);
    doc = history.redo()!.document;
    expect(doc.tagCounters?.[C1]).toBe(2);
    doc = history.redo()!.document;
    expect(names(doc)).toEqual(["C-1-01"]);
    expect(names(apply(doc, drop(5)))).toEqual(["C-1-01", "C-1-03"]);
  });
});

describe("Excel and hand-typed tags raise the counter", () => {
  it("an imported C-1-99, deleted again, still makes the next C-1-100", () => {
    let doc = apply(job(), drop(3), { type: "openSchedule", kind: "camera" });
    doc = apply(doc, { type: "applyScheduleExcel", kind: "camera", rows: parseScheduleTable([["Tag", "Type"], ["C-1-01", "C"], ["C-1-99", "C"]]) });
    expect(doc.tagCounters?.[C1]).toBe(99);
    doc = apply(doc, { type: "deleteDevice", deviceId: idOf(doc, "C-1-99"), mode: "gap" }, drop(5));
    expect(names(doc)).toEqual(["C-1-01", "C-1-100"]);
  });

  it("a tag typed as C-1-20 and typed back leaves 20 retired", () => {
    let doc = apply(job(), drop(3));
    const id = doc.devices[0]!.id;
    doc = apply(doc, { type: "editScheduleField", deviceId: id, field: "tag", value: "C-1-20" });
    doc = apply(doc, { type: "editScheduleField", deviceId: id, field: "tag", value: "C-1-01" });
    expect(doc.tagCounters?.[C1]).toBe(20);
    expect(names(apply(doc, drop(4)))).toEqual(["C-1-01", "C-1-21"]);
  });

  it("a typed tag on another floor raises that floor's counter", () => {
    let doc = apply(job(), drop(3));
    doc = apply(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "tag", value: "C-3-12" });
    expect(doc.tagCounters?.[tagCounterKey("series-c", 3)]).toBe(12);
  });

  it("reads floor and number from a tag by its Series", () => {
    const series = job().stencil.series.find((item) => item.id === "series-c")!;
    expect(tagInSeries("C-2-07", series)).toEqual({ floor: 2, sequence: 7 });
    expect(tagInSeries("c-1-100", series)).toEqual({ floor: 1, sequence: 100 });
    expect(tagInSeries("C-lobby", series)).toBeNull();
  });
});

describe("Duplicate Sheet and a floor change", () => {
  it("copies raise the new floor's counter; moving a Sheet off a floor leaves that floor's numbers retired", () => {
    let doc = apply(job(), drop(3), drop(4));
    doc = apply(doc, { type: "duplicateSheet", sheetId: S, buildingFloor: 2, bringDevices: true });
    expect(doc.tagCounters?.[tagCounterKey("series-c", 2)]).toBe(2);
    doc = apply(doc, { type: "setSheetBuildingFloor", sheetId: S, buildingFloor: 3 });
    expect(doc.tagCounters?.[C1]).toBe(2);
    doc = apply(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
    const floorOne = doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.buildingFloor === 1)!;
    doc = apply(doc, { type: "dropDevice", sheetId: floorOne.id, blockId: "block-c", xIn: 3, yIn: 3 });
    expect(names(doc).at(-1)).toBe("C-1-03");
  });
});
