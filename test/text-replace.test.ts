import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory, historyLabel, nameTheStep } from "../src/document/history.ts";
import { findSheet } from "../src/document/sheet.ts";
import { LAYER_SHAPES } from "../src/document/layers.ts";
import { swapText } from "../src/document/text-replace-match.ts";
import { findReplaceHits, replaceTextOn } from "../src/document/text-replace.ts";

const at = (xIn: number, yIn: number) => ({ xIn, yIn });

function run(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((current, action) => applyAction({ document: current, action }), document);
}

/** Two plan Pages: a Text box, a Callout, a Dimension with words and a Keynote on B1, a Text box on B2, and a Device. */
function job(): PlotDocument {
  let doc = run(createProject({ name: "Replace" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = run(
    doc,
    { type: "drawText", sheetId: "B1", origin: at(2, 2), widthIn: 2, text: "Run CAT6 to IDF" },
    { type: "drawCallout", sheetId: "B1", tip: at(1, 1), origin: at(4, 4), widthIn: 2, text: "(2) CAT6 drops, cat6 jacks" },
    { type: "drawDimension", sheetId: "B1", id: "d1", a: at(2, 6), b: at(6, 6), angleRad: null, offsetIn: -0.5 },
    { type: "setDimensionStyle", sheetId: "B1", shapeIds: ["d1"], style: { words: "<> CAT6 TRAY" } },
    { type: "addNoteItem", sheetId: "B1", text: "Pull CAT6 per {sheet:riser}" },
    { type: "drawText", sheetId: "B2", origin: at(2, 2), widthIn: 2, text: "CAT6A only here" },
    { type: "dropDevice", sheetId: "B1", blockId: doc.stencil.blocks[0]!.id, xIn: 5, yIn: 5 },
  );
  const device = doc.devices[0]!;
  return run(doc, { type: "editScheduleField", deviceId: device.id, field: "description", value: "Camera on CAT6" }, { type: "editScheduleField", deviceId: device.id, field: "location", value: "CAT6 closet" });
}

const shapeText = (doc: PlotDocument, sheetId: string, kind: string): string[] =>
  findSheet(doc, sheetId)!.shapes.flatMap((s) => (s.geom.kind === kind && "text" in s.geom ? [s.geom.text] : []));
const dimWords = (doc: PlotDocument): string | undefined => {
  const geom = findSheet(doc, "B1")!.shapes.find((s) => s.id === "d1")!.geom;
  return geom.kind === "dimension" ? geom.words : undefined;
};
const keynotes = (doc: PlotDocument): string[] => findSheet(doc, "B1")!.notes!.notes.map((n) => n.text).filter((t) => t.startsWith("Pull"));

describe("swapText", () => {
  it("matches any case unless Match case is on", () => {
    expect(swapText("CAT6 and cat6", "cat6", "X")).toEqual({ text: "X and X", count: 2 });
    expect(swapText("CAT6 and cat6", "cat6", "X", { matchCase: true })).toEqual({ text: "CAT6 and X", count: 1 });
  });

  it("matches only whole words with Whole word on", () => {
    expect(swapText("TYP. TYPICAL TYP", "TYP", "T", { wholeWord: true })).toEqual({ text: "T. TYPICAL T", count: 2 });
    expect(swapText("CAT6A CAT6", "CAT6", "C", { wholeWord: true }).text).toBe("CAT6A C");
  });

  it("puts the new words in as typed, and finds nothing for an empty find", () => {
    expect(swapText("a b", "b", "$&$1").text).toBe("a $&$1");
    expect(swapText("a.b", ".", "-").text).toBe("a-b");
    expect(swapText("abc", "", "x")).toEqual({ text: "abc", count: 0 });
  });

  it("leaves a guarded span alone", () => {
    expect(swapText("See {sheet:riser} riser", "riser", "R", {}, /\{sheet:[^}]+\}/g).text).toBe("See {sheet:riser} R");
  });
});

describe("findReplaceHits", () => {
  it("lists hits across two Pages, in every kind of text, never a Tag", () => {
    const doc = job();
    const hits = findReplaceHits(doc, { find: "CAT6", with: "CAT 6A" });
    expect(hits.map((h) => `${h.sheetId}:${h.in}:${h.label}`)).toEqual([
      "B1:text:Text box", "B1:callout:Callout", "B1:dimension:Dimension", "B1:keynote:Keynote 4", "B2:text:Text box",
      `B1:device:${doc.devices[0]!.name} Description`, `B1:device:${doc.devices[0]!.name} Location`,
    ]);
    expect(hits.find((h) => h.in === "callout")).toMatchObject({ before: "(2) CAT6 drops, cat6 jacks", after: "(2) CAT 6A drops, CAT 6A jacks", count: 2 });
    expect(hits.find((h) => h.in === "keynote")!.after).toBe("Pull CAT 6A per {sheet:riser}");
    expect(findReplaceHits(doc, { find: doc.devices[0]!.name, with: "X" })).toEqual([]);
  });

  it("honours Match case and Whole word", () => {
    const doc = job();
    expect(findReplaceHits(doc, { find: "cat6", with: "x", matchCase: true }).map((h) => h.in)).toEqual(["callout"]);
    const whole = findReplaceHits(doc, { find: "CAT6", with: "x", wholeWord: true });
    expect(whole.some((h) => h.sheetId === "B2")).toBe(false);
    expect(findReplaceHits(doc, { find: "", with: "x" })).toEqual([]);
  });

  it("marks a hit on a locked Layer and leaves it alone", () => {
    const doc = run(job(), { type: "setSheetLayerLocked", sheetId: "B2", layerId: LAYER_SHAPES, locked: true });
    const locked = findReplaceHits(doc, { find: "CAT6", with: "x" }).filter((h) => h.locked);
    expect(locked.map((h) => h.sheetId)).toEqual(["B2"]);
    const after = run(doc, { type: "replaceText", find: "CAT6", with: "x" });
    expect(shapeText(after, "B2", "text")).toEqual(["CAT6A only here"]);
  });
});

describe("the replaceText action", () => {
  it("replaces every hit in one step, Dimension words and the Callout included", () => {
    const doc = job();
    const after = run(doc, { type: "replaceText", find: "CAT6", with: "CAT 6A", wholeWord: true });
    expect(shapeText(after, "B1", "text")).toEqual(["Run CAT 6A to IDF"]);
    expect(shapeText(after, "B1", "callout")).toEqual(["(2) CAT 6A drops, CAT 6A jacks"]);
    expect(dimWords(after)).toBe("<> CAT 6A TRAY");
    expect(keynotes(after)).toEqual(["Pull CAT 6A per {sheet:riser}"]);
    expect(shapeText(after, "B2", "text")).toEqual(["CAT6A only here"]);
    expect(after.devices[0]!.description).toBe("Camera on CAT 6A");
    expect(after.devices[0]!.fields?.location).toBe("CAT 6A closet");
    expect(after.devices[0]!.name).toBe(doc.devices[0]!.name);
  });

  it("replaces only the hits named by id", () => {
    const doc = job();
    const hits = findReplaceHits(doc, { find: "CAT6", with: "X" });
    const pick = hits.filter((h) => h.in === "callout" || h.sheetId === "B2").map((h) => h.id);
    const after = run(doc, { type: "replaceText", find: "CAT6", with: "X", hitIds: pick });
    expect(shapeText(after, "B1", "callout")).toEqual(["(2) X drops, X jacks"]);
    expect(shapeText(after, "B2", "text")).toEqual(["XA only here"]);
    expect(shapeText(after, "B1", "text")).toEqual(["Run CAT6 to IDF"]);
    expect(after.devices[0]!.description).toBe("Camera on CAT6");
  });

  it("does nothing for an empty find or no hits", () => {
    const doc = job();
    expect(run(doc, { type: "replaceText", find: "", with: "x" })).toBe(doc);
    expect(run(doc, { type: "replaceText", find: "nowhere", with: "x" })).toBe(doc);
  });

  it("takes words out with empty new words, deletes an emptied Text box, and a Dimension shows its length again", () => {
    let doc = run(job(), { type: "drawText", sheetId: "B2", origin: at(6, 6), widthIn: 1, text: "TBD" });
    doc = run(doc, { type: "setDimensionStyle", sheetId: "B1", shapeIds: ["d1"], style: { words: "TBD" } });
    const hits = findReplaceHits(doc, { find: "TBD", with: "" });
    expect(hits.find((h) => h.sheetId === "B2")).toMatchObject({ empties: true, after: "" });
    const after = run(doc, { type: "replaceText", find: "TBD", with: "" });
    expect(shapeText(after, "B2", "text")).toEqual(["CAT6A only here"]);
    expect(dimWords(after)).toBeUndefined();
    const cut = run(job(), { type: "replaceText", find: " CAT6", with: "" });
    expect(shapeText(cut, "B1", "text")).toEqual(["Run to IDF"]);
  });

  it("is one undo step named for what it did, and undo puts every text back", () => {
    const doc = job();
    const action: PlotAction = { type: "replaceText", find: "CAT6", with: "CAT 6A" };
    const after = applyAction({ document: doc, action });
    expect(nameTheStep(historyLabel(action)!, action, doc, after)).toBe("Replace 'CAT6' with 'CAT 6A' (8)");
    const history = createHistory();
    history.reset(doc);
    applyWithHistory({ history, document: doc, action, label: "Replace 'CAT6' with 'CAT 6A' (8)" });
    expect(history.undoLabel()).toBe("Replace 'CAT6' with 'CAT 6A' (8)");
    const back = history.undo()!.document;
    expect(shapeText(back, "B1", "text")).toEqual(["Run CAT6 to IDF"]);
    expect(shapeText(back, "B1", "callout")).toEqual(["(2) CAT6 drops, cat6 jacks"]);
    expect(dimWords(back)).toBe("<> CAT6 TRAY");
    expect(keynotes(back)).toEqual(["Pull CAT6 per {sheet:riser}"]);
    expect(shapeText(back, "B2", "text")).toEqual(["CAT6A only here"]);
    expect(back.devices[0]!.description).toBe("Camera on CAT6");
  });

  it("keeps the change through a save and reopen", () => {
    const after = run(job(), { type: "replaceText", find: "CAT6", with: "CAT 6A", wholeWord: true });
    const reopened = parsePlot(serializePlot(after));
    expect(shapeText(reopened, "B1", "callout")).toEqual(["(2) CAT 6A drops, CAT 6A jacks"]);
    expect(shapeText(reopened, "B1", "text")).toEqual(["Run CAT 6A to IDF"]);
    expect(dimWords(reopened)).toBe("<> CAT 6A TRAY");
    expect(reopened.devices[0]!.fields?.location).toBe("CAT 6A closet");
  });

  it("works out the hits afresh, so a stale id changes nothing", () => {
    const doc = job();
    const result = replaceTextOn(doc, { find: "CAT6", with: "X" }, ["shape:B9:nothing"]);
    expect(result.done).toEqual([]);
    expect(result.sections).toBe(doc.sections);
  });
});
