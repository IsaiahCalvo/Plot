import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { addedSheetsSince, toastWithAddedSheets } from "../src/sheet/typical-fields.ts";

describe("#607: setting a Typical mentions auto-added Sheets in the toast", () => {
  it("appends auto-added Sheets (with title when one Sheet is added) and stays unchanged when none are added", () => {
    const library = builtinTypicalsLibrary();
    const a1 = library.typicals.find((t) => t.id === "lib-door-a1") ?? library.typicals.find((t) => t.family === "A" && t.number === 1)!;
    expect(a1).toBeDefined();

    // Job with a Camera (which already creates G01 and O01) and a Door (no Typical yet, no L01 yet).
    let doc = newProjectDocument({ name: "Typical Toast" });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 6, yIn: 4 } });
    const door = doc.devices.find((d) => d.blockId === "block-d")!;

    // Setting Door Typical A1 from the library auto-adds Door Details (L01) and any newly needed schedule/diagram sheets.
    const action: PlotAction = {
      type: "copyLibraryTypical",
      typical: a1,
      cableTypes: library.cableTypes,
      id: "typical-a1-test",
      deviceIds: [door.id],
    };
    const after = applyAction({ document: doc, action });
    const added = addedSheetsSince(doc, after);
    expect(added.length).toBeGreaterThan(0);
    expect(added.map((s) => s.sheet)).toContain("L01");

    const toast = toastWithAddedSheets(action, doc, after, "A1 added to this job and set");
    expect(toast).toContain("A1 added to this job and set · Added ");
    for (const one of added) expect(toast).toContain(one.sheet);

    // When exactly one Sheet is added, the toast includes its title in parentheses (e.g. "Added N01 (Camera Schedule)").
    const oneSheetBefore = after;
    const oneSheetAfter = applyAction({
      document: oneSheetBefore,
      action: { type: "createSheet", section: "N", name: "Camera Schedule", buildingFloor: 1 },
    });
    const setTypicalAction: PlotAction = {
      type: "setDeviceTypical",
      deviceIds: [door.id],
      value: { kind: "ref", typicalId: "typical-a1-test" },
    };
    expect(toastWithAddedSheets(setTypicalAction, oneSheetBefore, oneSheetAfter, "Typical set")).toBe(
      "Typical set · Added N01 (Camera Schedule)",
    );

    // When no new Sheets are added, the toast stays unchanged.
    const afterSecondSet = applyAction({ document: after, action: setTypicalAction });
    expect(addedSheetsSince(after, afterSecondSet)).toEqual([]);
    expect(toastWithAddedSheets(setTypicalAction, after, afterSecondSet, "Typical set")).toBe("Typical set");

    // Non-Typical actions keep their own toast unchanged.
    const createAction: PlotAction = { type: "createSheet", section: "B", name: "Second Floor Plan", buildingFloor: 2 };
    const afterCreate = applyAction({ document: after, action: createAction });
    expect(toastWithAddedSheets(createAction, after, afterCreate, "Page added")).toBe("Page added");
  });
});
