import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, parsePlot, serializePlot, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { defaultPurgePicks, namesId, purgeList, purgeWords, type PurgeKind } from "../src/document/purge.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const ids = (doc: PlotDocument, kind: PurgeKind): string[] => purgeList(doc).find((group) => group.kind === kind)?.items.map((item) => item.id) ?? [];
const blockId = (doc: PlotDocument, name: string): string => doc.stencil.blocks.find((block) => block.name === name)!.id;

/** A plan Page and one camera on it: nothing to clean up yet. */
function job(): PlotDocument {
  return apply(
    createProject({ name: "Purge" }),
    { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
    { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 },
  );
}

/** A job with one unused thing of each kind: a Block, its Category, a Typical, a Layer and a Layer set. */
function messy(): PlotDocument {
  let doc = apply(
    job(),
    { type: "addBlock", name: "Pull box", figure: "equipment", prefix: "PB", category: "Pathway parts" },
    { type: "addTypical", kind: "door", family: "C", id: "c-spare" },
    { type: "addLayer", id: "layer-gone", name: "Old notes" },
    { type: "saveLayerSet", sheetId: "B1", name: "Old only", id: "set-old" },
  );
  // The set names only the Old notes Layer, which is then deleted.
  doc = { ...doc, layerSets: doc.layerSets!.map((set) => ({ ...set, layers: set.layers.filter((entry) => entry.layerId === "layer-gone") })) };
  doc = apply(doc, { type: "deleteLayer", layerId: "layer-gone", moveTo: null }, { type: "addLayer", id: "layer-empty", name: "Pull boxes" });
  return doc;
}

describe("Purge lists only what nothing uses", () => {
  it("finds nothing in a fresh job: built-in Layers, Blocks and Categories stay", () => {
    expect(purgeList(job())).toEqual([]);
  });

  it("lists one unused thing of each kind", () => {
    const doc = messy();
    expect(ids(doc, "blocks")).toEqual([blockId(doc, "Pull box")]);
    expect(purgeList(doc).find((g) => g.kind === "categories")!.items.map((i) => i.name)).toEqual(["Pathway parts"]);
    expect(ids(doc, "typicals")).toEqual(["c-spare"]);
    expect(ids(doc, "layers")).toEqual(["layer-empty"]);
    expect(ids(doc, "layerSets")).toEqual(["set-old"]);
  });

  it("keeps a Block one Device on one Page uses, and so its Category", () => {
    let doc = messy();
    doc = apply(doc, { type: "dropDevice", sheetId: "B1", blockId: blockId(doc, "Pull box"), xIn: 6, yIn: 6 });
    expect(ids(doc, "blocks")).toEqual([]);
    expect(ids(doc, "categories")).toEqual([]);
  });

  it("keeps a Layer with one Annotation on one Page", () => {
    let doc = apply(messy(), { type: "drawLine", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } } as Action);
    const line = findSheet(doc, "B1")!.shapes.at(-1)!;
    expect(line.layerId).toBe(LAYER_SHAPES);
    doc = apply(doc, { type: "moveItemsToLayer", sheetId: "B1", items: [{ kind: "shape", id: line.id }], layerId: "layer-empty" });
    expect(ids(doc, "layers")).toEqual([]);
  });

  it("keeps a Layer only hidden or locked on a Page: that is view state", () => {
    const doc = apply(messy(), { type: "setSheetLayerHidden", sheetId: "B1", layerId: "layer-empty", hidden: true });
    expect(ids(doc, "layers")).toEqual(["layer-empty"]);
  });

  it("keeps a Typical a Device names, a Block defaults to, or a note names by code", () => {
    const base = messy();
    const device = base.devices[0]!.id;
    expect(ids(apply(base, { type: "setDeviceTypical", deviceIds: [device], value: { kind: "ref", typicalId: "c-spare", override: true } } as Action), "typicals")).toEqual([]);
    expect(ids(apply(base, { type: "setBlockDefaultTypical", blockId: blockId(base, "Pull box"), typicalId: "c-spare" }), "typicals")).toEqual([]);
    expect(ids(apply(base, { type: "addNoteItem", sheetId: "B1", text: "Wire the doors per Type C1." }), "typicals")).toEqual([]);
  });

  it("never lists a pinned Typical, and starts a Typical he made unticked", () => {
    const pinned = apply(messy(), { type: "editTypical", typicalId: "c-spare", patch: { pinned: true } });
    expect(ids(pinned, "typicals")).toEqual([]);
    const spare = purgeList(messy()).find((g) => g.kind === "typicals")!.items[0]!;
    expect(spare.risky).toBe("You made this Typical");
    expect(defaultPurgePicks(purgeList(messy())).some((pick) => pick.id === "c-spare")).toBe(false);
  });

  it("keeps a Layer set that still names a live Layer", () => {
    const doc = apply(job(), { type: "saveLayerSet", sheetId: "B1", name: "All", id: "set-all" });
    expect(ids(doc, "layerSets")).toEqual([]);
  });

  it("reads a word-like id only as a whole string", () => {
    expect(namesId('{"description":"network switch"}', "network")).toBe(false);
    expect(namesId('{"categoryId":"network"}', "network")).toBe(true);
    expect(namesId('{"k":"over/layer-x/hidden"}', "layer-x")).toBe(true);
    expect(namesId('{"k":"layer-x2"}', "layer-x")).toBe(false);
  });
});

describe("Purge takes them out in one undo step", () => {
  const all = (doc: PlotDocument) => purgeList(doc).flatMap((group) => group.items.map(({ kind, id }) => ({ kind, id })));

  it("takes every picked thing out, and Undo puts every one back", () => {
    const history = createHistory();
    const start = messy();
    history.reset(start);
    const picks = all(start);
    const done = applyWithHistory({ history, document: start, action: { type: "purgeUnused", items: picks }, label: "Purge unused" });
    expect(purgeList(done)).toEqual([]);
    expect(done.stencil.blocks.some((block) => block.name === "Pull box")).toBe(false);
    expect(done.stencil.categories.some((category) => category.name === "Pathway parts")).toBe(false);
    expect(done.typicals.some((item) => item.id === "c-spare")).toBe(false);
    expect(done.layers.some((layer) => layer.id === "layer-empty")).toBe(false);
    expect(done.layerSets ?? []).toEqual([]);
    expect(done.devices).toEqual(start.devices);
    expect(purgeWords(picks, start, done)).toBe("1 Block, 1 Category, 1 Typical, 1 Layer, 1 Layer set");
    const back = history.undo()!.document;
    expect(serializePlot(back)).toBe(serializePlot(start));
  });

  it("leaves what is not ticked, and a Category whose Block stays", () => {
    const start = messy();
    const picks = all(start).filter((pick) => pick.kind !== "blocks" && pick.kind !== "layers");
    const done = apply(start, { type: "purgeUnused", items: picks });
    expect(done.stencil.blocks.some((block) => block.name === "Pull box")).toBe(true);
    expect(done.stencil.categories.some((category) => category.name === "Pathway parts")).toBe(true);
    expect(done.layers.some((layer) => layer.id === "layer-empty")).toBe(true);
    expect(done.typicals.some((item) => item.id === "c-spare")).toBe(false);
  });

  it("refuses a pick that is in use, and changes nothing", () => {
    const start = messy();
    expect(() => apply(start, { type: "purgeUnused", items: [{ kind: "blocks", id: "block-c" }] })).toThrow(/in use or gone/);
    expect(() => apply(start, { type: "purgeUnused", items: [{ kind: "layers", id: LAYER_SHAPES }] })).toThrow(/in use or gone/);
  });

  it("saves and opens again with the things gone, and with them back after Undo", () => {
    const start = messy();
    const done = apply(start, { type: "purgeUnused", items: all(start) });
    const reopened = parsePlot(serializePlot(done));
    expect(purgeList(reopened)).toEqual([]);
    expect(reopened.stencil.blocks.length).toBe(done.stencil.blocks.length);
    expect(reopened.layers.map((layer) => layer.id)).toEqual(done.layers.map((layer) => layer.id));
    const again = parsePlot(serializePlot(start));
    expect(purgeList(again).map((group) => group.kind)).toEqual(["blocks", "categories", "typicals", "layers", "layerSets"]);
  });
});
