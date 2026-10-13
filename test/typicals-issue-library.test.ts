import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { tbdWarnings, tbdWarningText } from "../src/document/typical-issue.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { emptyTypicalsLibrary, mergeLibraries, saveTypicalToLibrary } from "../src/document/typicals-library.ts";
import { actionForEdit, gridViewOf } from "../src/sheet/schedule-grid-map.ts";

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

function job(): PlotDocument {
  const lib = builtinTypicalsLibrary();
  let doc = act(createProject({ name: "Issue" }), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_N1, cableTypes: lib.cableTypes, id: "n1" });
  doc = act(doc, { type: "setBlockDefaultTypical", blockId: "block-c", typicalId: "n1" });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 });
  doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 8, yIn: 4 });
  doc = act(doc, { type: "createUnplacedDevice", blockId: "block-c" });
  return doc;
}

describe("Issue warns about every TBD", () => {
  it("lists each Device still TBD, where it sits, and which half", () => {
    let doc = job();
    expect(tbdWarnings(doc)).toEqual([]);
    const [cam, wap, spare] = doc.devices;
    doc = act(doc, { type: "setDeviceLinkText", deviceId: wap!.id, field: "typical", text: "TBD" });
    doc = act(doc, { type: "setDeviceLinkText", deviceId: cam!.id, field: "cable", text: "tbd" });
    doc = act(doc, { type: "setDeviceLinkText", deviceId: spare!.id, field: "typical", text: "TBD" });
    const warnings = tbdWarnings(doc);
    expect(warnings.map(tbdWarningText)).toEqual([
      "C-1-01 on B01: Cable is TBD.",
      "WAP-1-01 on B01: Typical and Cable are TBD.",
      "C-1-02 unplaced: Typical and Cable are TBD.",
    ]);
    const html = renderPrintDialogHtml(printPromptFrom(doc));
    expect(html).toContain("3 Devices still say TBD");
    expect(html.match(/data-print-tbd="/g)).toHaveLength(3);
  });

  it("does not stop the set: Issue still goes out with a TBD", () => {
    let doc = job();
    doc = act(doc, { type: "setDeviceLinkText", deviceId: doc.devices[1]!.id, field: "typical", text: "TBD" });
    expect(() => act(doc, { type: "issueSet" })).not.toThrow();
  });
});

describe("the EDC library", () => {
  it("copies into a job with a free code and the job's own cables, then saves back one version up", () => {
    const lib = builtinTypicalsLibrary();
    let doc = act(createProject({ name: "Lib" }), { type: "addTypical", kind: "door", family: "A", id: "mine" });
    doc = act(doc, { type: "copyLibraryTypical", typical: BUILTIN_A1, cableTypes: lib.cableTypes, id: "copy" });
    const copy = doc.typicals.find((item) => item.id === "copy")!;
    expect(`${copy.family}${copy.number}`).toBe("A2");
    expect(copy.library).toEqual({ id: "lib-door-a1", version: 1 });
    const cable = copy.defaultCable;
    expect(cable.kind === "list" && doc.cableTypes.some((type) => type.id === cable.items[0]!.cableTypeId)).toBe(true);
    doc = act(doc, { type: "editTypical", typicalId: "copy", patch: { subtitle: "Edited in the job" } });
    const saved = saveTypicalToLibrary(emptyTypicalsLibrary(), doc.typicals.find((item) => item.id === "copy")!, doc.cableTypes, new Date("2026-09-30T00:00:00Z"));
    expect(saved.typicals).toHaveLength(1);
    expect(saved.typicals[0]!.library).toEqual({ id: "lib-door-a1", version: 2 });
    expect(saved.cableTypes.map((type) => type.code)).toEqual(["L"]);
    const shown = mergeLibraries(lib, saved);
    expect(shown.typicals.filter((item) => item.library?.id === "lib-door-a1").map((item) => item.subtitle)).toEqual(["Edited in the job"]);
  });
});

describe("the schedule grid's Cable and Typical columns", () => {
  it("shows the bubble's halves, marks ones set by hand, and turns a typed cell into one edit", () => {
    let doc = job();
    doc = act(doc, { type: "setDeviceLinkText", deviceId: doc.devices[0]!.id, field: "cable", text: "(2)A1" });
    const view = gridViewOf(doc, "camera");
    const cable = view.columns.findIndex((column) => column.key === "cable");
    const typical = view.columns.findIndex((column) => column.key === "typical");
    expect(view.cells[0]![cable]).toBe("(2)A1");
    expect(view.cells[0]![typical]).toBe("N2");
    expect(view.overridden?.has(`${doc.devices[0]!.id}:cable`)).toBe(true);
    expect(view.typicalSource).toEqual(["", "N2", "TBD"]);
    expect(actionForEdit("camera", { deviceId: "d", key: "typical", value: " tbd " })).toEqual({ type: "setDeviceLinkText", deviceId: "d", field: "typical", text: "tbd" });
  });
});
