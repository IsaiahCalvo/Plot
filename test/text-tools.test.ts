import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { applyWithHistory, createHistory, historyLabel } from "../src/document/history.ts";
import { changeCase } from "../src/document/text-tools.ts";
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

