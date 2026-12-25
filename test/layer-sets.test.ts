import { afterEach, describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { isLayerHidden, isLayerLocked, isLayerNoPrint, setLayerWalkView, LAYER_CAMERAS, LAYER_DIMENSIONS, LAYER_DOORS, LAYER_SHAPES, LAYER_TAGS, LAYER_UNDERLAY } from "../src/document/layers.ts";
import { parseLayerSets } from "../src/document/layer-sets.ts";
import { keepLayerWalkOn, walkHidden, walkPick, walkStep } from "../src/document/layer-walk.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const states = (document: PlotDocument, id: string) => findSheet(document, id)!.layerStates;

/** Two plan Pages and a schedule-free job: B1 and B2. */
function job(): PlotDocument {
  return apply(
    createProject({ name: "Layer sets" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "createSheet", section: "B", name: "Level 2", buildingFloor: 2 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 },
  );
}

/** "Cameras only" saved from B1: Doors and Shapes hidden, Cameras locked, Dimensions not printed. */
function withSet(): PlotDocument {
  return apply(
    job(),
    { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_DOORS, hidden: true },
    { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_SHAPES, hidden: true },
    { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_CAMERAS, locked: true },
    { type: "setLayerPrint", layerId: LAYER_DIMENSIONS, print: false },
    { type: "saveLayerSet", sheetId: "B1", name: "  Cameras   only ", id: "set-1" },
    // Then B1 goes back to everything shown, unlocked and printed.
    { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_DOORS, hidden: false },
    { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_SHAPES, hidden: false },
    { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_CAMERAS, locked: false },
    { type: "setLayerPrint", layerId: LAYER_DIMENSIONS, print: true },
  );
}

describe("Layer sets (AutoCAD's Layer States)", () => {
  it("saves every Layer's show, lock and print under a clean name", () => {
    const set = withSet().layerSets![0]!;
    expect(set.name).toBe("Cameras only");
    expect(set.layers).toHaveLength(withSet().layers.length);
    expect(set.layers.find((entry) => entry.layerId === LAYER_DOORS)).toMatchObject({ hidden: true, locked: false, noPrint: false });
    expect(set.layers.find((entry) => entry.layerId === LAYER_CAMERAS)).toMatchObject({ hidden: false, locked: true });
    expect(set.layers.find((entry) => entry.layerId === LAYER_DIMENSIONS)?.noPrint).toBe(true);
  });

  it("applies to this Page only, sets print for the job, and undoes in one step", () => {
    const history = createHistory();
    const start = withSet();
    history.reset(start);
    const on = applyWithHistory({ history, document: start, action: { type: "applyLayerSet", setId: "set-1", sheetId: "B1" }, label: "Apply" });
    expect(isLayerHidden(states(on, "B1"), LAYER_DOORS)).toBe(true);
    expect(isLayerLocked(states(on, "B1"), LAYER_CAMERAS)).toBe(true);
    expect(isLayerNoPrint(on.layers, LAYER_DIMENSIONS)).toBe(true);
    expect(isLayerHidden(states(on, "B2"), LAYER_DOORS)).toBe(false);
    const back = history.undo()!.document;
    expect(isLayerHidden(states(back, "B1"), LAYER_DOORS)).toBe(false);
    expect(isLayerNoPrint(back.layers, LAYER_DIMENSIONS)).toBe(false);
  });

  it("applies to every plan Page at once", () => {
    const on = apply(withSet(), { type: "applyLayerSet", setId: "set-1", sheetId: null });
    for (const id of ["B1", "B2"]) {
      expect(isLayerHidden(states(on, id), LAYER_SHAPES)).toBe(true);
      expect(isLayerLocked(states(on, id), LAYER_CAMERAS)).toBe(true);
    }
  });

  it("leaves a Layer made after the save alone and lets go of an Isolate", () => {
    let doc = apply(withSet(), { type: "addLayer", id: "layer-new", name: "Pull boxes" });
    doc = apply(doc, { type: "setSheetLayerHidden", sheetId: "B1", layerId: "layer-new", hidden: true }, { type: "isolateLayers", sheetId: "B1", layerIds: [LAYER_CAMERAS] });
    const on = apply(doc, { type: "applyLayerSet", setId: "set-1", sheetId: "B1" });
    expect(isLayerHidden(states(on, "B1"), "layer-new")).toBe(true);
    expect(findSheet(on, "B1")!.layerIsolation).toBeUndefined();
    expect(isLayerHidden(states(on, "B1"), LAYER_DIMENSIONS)).toBe(false);
  });

  it("updates a set saved again under its name, renames and deletes", () => {
    const again = apply(withSet(), { type: "saveLayerSet", sheetId: "B1", name: "CAMERAS ONLY" });
    expect(again.layerSets).toHaveLength(1);
    expect(again.layerSets![0]!.layers.find((entry) => entry.layerId === LAYER_DOORS)?.hidden).toBe(false);
    const two = apply(again, { type: "saveLayerSet", sheetId: "B1", name: "Doors", id: "set-2" });
    expect(() => apply(two, { type: "renameLayerSet", setId: "set-2", name: "cameras only" })).toThrow(/already exists/);
    expect(() => apply(two, { type: "renameLayerSet", setId: "set-2", name: "   " })).toThrow(/name/);
    const renamed = apply(two, { type: "renameLayerSet", setId: "set-2", name: "Access" });
    expect(renamed.layerSets!.map((set) => set.name)).toEqual(["Cameras only", "Access"]);
    expect(apply(renamed, { type: "deleteLayerSet", setId: "set-1" }).layerSets!.map((set) => set.id)).toEqual(["set-2"]);
  });

  it("saves in the PLT, and an old job with none still opens", () => {
    const doc = withSet();
    expect(parsePlot(serializePlot(doc)).layerSets).toEqual(doc.layerSets);
    const old = JSON.parse(serializePlot(job()));
    delete old.layerSets;
    expect(parsePlot(JSON.stringify(old)).layerSets).toBeUndefined();
    expect(parseLayerSets([{ id: "x", name: "Ok", layers: [{ layerId: LAYER_DOORS, hidden: true }, { bad: 1 }] }, { id: 3 }, "junk"])).toEqual([
      { id: "x", name: "Ok", layers: [{ layerId: LAYER_DOORS, hidden: true, locked: false, noPrint: false }] },
    ]);
  });
});

describe("Layer Walk", () => {
  afterEach(() => setLayerWalkView(null));

  it("shows the picked Layers, hides the rest, and leaves the floor plan and tags alone", () => {
    const doc = job();
    const sheet = findSheet(doc, "B1")!;
    const hidden = walkHidden(sheet, doc.layers, [LAYER_CAMERAS]);
    expect(hidden.get(LAYER_CAMERAS)).toBe(false);
    expect(hidden.get(LAYER_DOORS)).toBe(true);
    expect(hidden.has(LAYER_UNDERLAY)).toBe(false);
    expect(hidden.has(LAYER_TAGS)).toBe(false);
  });

  it("changes what the desk reads without touching the job, and stops on its own after a Layer edit", () => {
    const doc = apply(job(), { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_CAMERAS, hidden: true });
    const sheet = findSheet(doc, "B1")!;
    setLayerWalkView({ states: sheet.layerStates, hidden: walkHidden(sheet, doc.layers, [LAYER_CAMERAS]) });
    expect(isLayerHidden(sheet.layerStates, LAYER_CAMERAS)).toBe(false);
    expect(isLayerHidden(sheet.layerStates, LAYER_DOORS)).toBe(true);
    expect(isLayerHidden(states(job(), "B1"), LAYER_DOORS)).toBe(false);
    expect(parsePlot(serializePlot(doc)).sections.flatMap((s) => s.sheets).find((s) => s.id === "B1")!.layerStates).toEqual(sheet.layerStates);
    const edited = apply(doc, { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_SHAPES, hidden: true });
    expect(isLayerHidden(states(edited, "B1"), LAYER_CAMERAS)).toBe(true);
    setLayerWalkView(null);
    expect(isLayerHidden(sheet.layerStates, LAYER_CAMERAS)).toBe(true);
  });

  it("Keep writes what the walk shows as one step", () => {
    const doc = job();
    const kept = apply(doc, { type: "keepLayerWalk", sheetId: "B1", layerIds: [LAYER_CAMERAS, LAYER_DOORS] });
    const sheet = findSheet(doc, "B1")!;
    for (const [id, hidden] of walkHidden(sheet, doc.layers, [LAYER_CAMERAS, LAYER_DOORS])) expect(isLayerHidden(states(kept, "B1"), id)).toBe(hidden);
    expect(() => keepLayerWalkOn(sheet, doc.layers, [])).toThrow(/Pick a Layer/);
  });

  it("picks one, adds with Ctrl, takes a run with Shift, and steps with Up and Down", () => {
    const order = ["a", "b", "c", "d"];
    expect(walkPick(["a"], "a", "c", "only", order)).toEqual(["c"]);
    expect(walkPick(["a"], "a", "c", "toggle", order)).toEqual(["a", "c"]);
    expect(walkPick(["a", "c"], "c", "a", "toggle", order)).toEqual(["c"]);
    expect(walkPick(["b"], "b", "d", "range", order)).toEqual(["b", "c", "d"]);
    expect(walkStep(null, 1, order)).toBe("a");
    expect(walkStep(null, -1, order)).toBe("d");
    expect(walkStep("b", 1, order)).toBe("c");
    expect(walkStep("d", 1, order)).toBe("d");
    expect(walkStep("a", -1, order)).toBe("a");
  });
});
