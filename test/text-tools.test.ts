import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory, historyLabel } from "../src/document/history.ts";
import { changeCase, countLabel, countedText, orderWordShapes, requireCountOptions, type TextCountOptions } from "../src/document/text-tools.ts";
import type { Shape } from "../src/document/shapes.ts";

const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function blank(): PlotDocument {
  return applyAction({ document: createProject({ name: "Text Tools School" }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
}
function run(document: PlotDocument, ...actions: PlotAction[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}
const text = (x: number, y: number, words: string): PlotAction => ({ type: "drawText", sheetId: S, origin: P(x, y), text: words });
const shapes = (doc: PlotDocument): Shape[] => [...findSheet(doc, S)!.shapes];
const words = (shape: Shape): string => (shape.geom.kind === "text" || shape.geom.kind === "callout" ? shape.geom.text : "");
const items = (doc: PlotDocument) => shapes(doc).map((shape) => ({ kind: "shape" as const, id: shape.id }));

describe("Change case (TCASE)", () => {
  const note = 'WAP AT 10\'-0" AFF';
  it("upper and lower change every letter", () => {
    expect(changeCase("wap at 10'-0\" aff", "upper")).toBe(note);
    expect(changeCase(note, "lower")).toBe('wap at 10\'-0" aff');
  });

  it("Title keeps codes and heights, and leaves small words small", () => {
    expect(changeCase(note, "title")).toBe('WAP at 10\'-0" AFF');
    expect(changeCase("MOUNT CAMERA ON THE WALL OF ROOM 104", "title")).toBe("Mount Camera on the Wall of Room 104");
    expect(changeCase("AT THE IDF", "title")).toBe("At the IDF");
    expect(changeCase("PUSH-BUTTON / REX", "title")).toBe("Push-Button / REX");
  });

  it("Sentence capitals start each sentence and each line", () => {
    expect(changeCase(note, "sentence")).toBe('WAP at 10\'-0" AFF');
    expect(changeCase("PROVIDE CAT6 TO C-1-01. COORDINATE WITH GC.\nSEE 2ND FLOOR", "sentence")).toBe("Provide CAT6 to C-1-01. Coordinate with GC.\nSee 2nd floor");
    expect(changeCase("i think it works", "sentence")).toBe("I think it works");
  });

  it("changes every picked Text box and Callout in one undo step", () => {
    let doc = run(blank(), text(1, 1, "mount at 8' aff"), { type: "drawCallout", sheetId: S, tip: P(3, 3), origin: P(4, 2), text: "typ. of 3" }, { type: "drawLine", sheetId: S, a: P(0, 5), b: P(4, 5) });
    const history = createHistory();
    history.reset(doc);
    const action: PlotAction = { type: "editVerb", sheetId: S, edit: { verb: "textCase", items: items(doc), to: "upper" } };
    expect(historyLabel(action)).toBe("Change case");
    doc = applyWithHistory({ history, document: doc, action, label: "Change case" });
    expect(shapes(doc).map(words)).toEqual(["MOUNT AT 8' AFF", "TYP. OF 3", ""]);
    const back = history.undo();
    expect(back && shapes(back.document).map(words)).toEqual(["mount at 8' aff", "typ. of 3", ""]);
    expect(history.undo()).toBeNull();
  });

  it("says so when nothing has words or nothing would change", () => {
    const doc = run(blank(), { type: "drawLine", sheetId: S, a: P(0, 5), b: P(4, 5) });
    expect(() => run(doc, { type: "editVerb", sheetId: S, edit: { verb: "textCase", items: items(doc), to: "upper" } })).toThrow("Pick a Text box or a Callout");
    const caps = run(blank(), text(1, 1, "ROOM"));
    expect(() => run(caps, { type: "editVerb", sheetId: S, edit: { verb: "textCase", items: items(caps), to: "upper" } })).toThrow("in that case already");
  });
});

describe("Number Text boxes (TCOUNT)", () => {
  const base: TextCountOptions = { start: 1, step: 1, place: "replace" };
  it("formats the number with start, step, padding, prefix and suffix", () => {
    expect([0, 1, 2].map((i) => countLabel(i, base))).toEqual(["1", "2", "3"]);
    expect([0, 1, 2].map((i) => countLabel(i, { ...base, start: 101, step: 2, prefix: "RM ", suffix: "A" }))).toEqual(["RM 101A", "RM 103A", "RM 105A"]);
    expect(countLabel(0, { ...base, digits: 2 })).toBe("01");
    expect(countLabel(3, { ...base, start: 2, step: -1 })).toBe("-1");
  });

  it("puts the number in place of, in front of, or behind the words", () => {
    expect(countedText("CLASSROOM", 0, base)).toBe("1");
    expect(countedText("CLASSROOM", 1, { ...base, place: "front" })).toBe("2 CLASSROOM");
    expect(countedText("CLASSROOM ", 2, { ...base, place: "behind" })).toBe("CLASSROOM 3");
  });

  it("refuses a step of 0 and parts of numbers", () => {
    expect(() => requireCountOptions({ ...base, step: 0 })).toThrow("Step can't be 0");
    expect(() => requireCountOptions({ ...base, start: 1.5 })).toThrow("whole numbers");
  });

  it("orders boxes across then down, down then across, or as picked", () => {
    // A row of two at the top (the right one sits a hair lower), then one below on the left.
    const doc = run(blank(), text(5, 1.02, "B"), text(1, 1, "A"), text(1, 3, "C"));
    const [b, a, c] = shapes(doc).map((s) => s.id);
    expect(orderWordShapes(shapes(doc), "rows")).toEqual([a, b, c]);
    expect(orderWordShapes(shapes(doc), "columns")).toEqual([a, c, b]);
    expect(orderWordShapes(shapes(doc), "pick")).toEqual([b, a, c]);
  });

  it("numbers the boxes in the order given, as one undo step", () => {
    let doc = run(blank(), text(5, 1, "OFFICE"), text(1, 1, "OFFICE"), text(1, 3, "OFFICE"));
    const order = orderWordShapes(shapes(doc), "rows");
    const history = createHistory();
    history.reset(doc);
    const action: PlotAction = { type: "editVerb", sheetId: S, edit: { verb: "textCount", items: order.map((id) => ({ kind: "shape", id })), options: { ...base, start: 101, place: "behind" } } };
    expect(historyLabel(action)).toBe("Number text");
    doc = applyWithHistory({ history, document: doc, action, label: "Number text" });
    expect(shapes(doc).map(words)).toEqual(["OFFICE 102", "OFFICE 101", "OFFICE 103"]);
    const back = history.undo();
    expect(back && shapes(back.document).map(words)).toEqual(["OFFICE", "OFFICE", "OFFICE"]);
  });

  it("will not number a box on a locked Layer", () => {
    let doc = run(blank(), text(1, 1, "A"));
    const layerId = shapes(doc)[0]!.layerId;
    doc = run(doc, { type: "setSheetLayerLocked", sheetId: S, layerId, locked: true });
    expect(() => run(doc, { type: "editVerb", sheetId: S, edit: { verb: "textCount", items: items(doc), options: base } })).toThrow(/locked/);
  });
});
