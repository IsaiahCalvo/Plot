import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { shapeHitsPoint, textCorners, type TextGeom } from "../src/document/shapes.ts";
import { renderIssuePdf, type PrintDocument } from "../src/document/print.ts";

// Hub, 2026-11-10, retyping the room names three scans lost: a set Text colour printed navy, a box drawn at a
// size could not be made bold, and no Text could turn (Avon's names lean 5 degrees; some run up the Sheet).
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const b1 = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.id === "B1")!;
const texts = (doc: PlotDocument) => b1(doc).shapes.filter((shape) => shape.geom.kind === "text");
const geomOf = (doc: PlotDocument, at = 0) => texts(doc)[at]!.geom as TextGeom;
const draw = (more: object): PlotAction => ({ type: "drawText", sheetId: "B1", origin: { xIn: 4, yIn: 3 }, text: "ROOM 104", sizePt: 8, ...more }) as PlotAction;
const look = (doc: PlotDocument, what: object): PlotAction => ({ type: "setTextLook", sheetId: "B1", shapeIds: [texts(doc)[0]!.id], look: what }) as PlotAction;
const pdfText = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("a Text box's colour, weight and turn", () => {
  it("prints the words in the colour set on the box", async () => {
    const doc = act(newProjectDocument({ name: "Names" }), draw({ stroke: { color: "#c0392b" } }));
    const at = allSheets(doc).filter((sheet) => sheet.inSet !== false).findIndex((sheet) => sheet.id === "B1") + 1;
    const pdf = pdfText(await renderIssuePdf(doc as unknown as PrintDocument, { kind: "range", from: at, to: at }));
    // 0xc0/255, 0x39/255, 0x2b/255
    expect(pdf).toMatch(/0\.75\d* 0\.22\d* 0\.16\d* rg[^]*ROOM 104/);
  });

  it("sets the weight outright, both ways", () => {
    let doc = act(newProjectDocument({ name: "Names" }), draw({}));
    expect(geomOf(doc).weight).toBe("regular");
    doc = act(doc, look(doc, { weight: "bold" }));
    expect(geomOf(doc).weight).toBeUndefined();
    doc = act(doc, look(doc, { weight: "regular" }));
    expect(geomOf(doc).weight).toBe("regular");
    expect(geomOf(act(newProjectDocument({ name: "Names" }), draw({ look: { weight: "bold" } }))).weight).toBeUndefined();
  });

  it("turns one line about its first letter, keeps it through a save, and picks it by its turned box", () => {
    let doc = act(newProjectDocument({ name: "Names" }), draw({ stroke: { color: "#000000" } }));
    doc = act(doc, look(doc, { rotDeg: 270 }));
    const geom = geomOf(doc);
    expect(geom.face).toBe("regular");
    expect(geom.rotDeg).toBe(-90);
    expect(geom.background).toBe("none");
    expect(texts(doc)[0]!.stroke.color).toBe("#000000");
    expect(geomOf(parsePlot(serializePlot(doc))).rotDeg).toBe(-90);
    // The same turn sent again (Enter, then the field's own change) is no second step.
    expect(act(doc, look(doc, { rotDeg: 270 }))).toBe(doc);
    const corners = textCorners(geom);
    const middle = { xIn: corners.reduce((sum, p) => sum + p.xIn, 0) / 4, yIn: corners.reduce((sum, p) => sum + p.yIn, 0) / 4 };
    expect(shapeHitsPoint(texts(doc)[0]!, middle, 0.02)).toBe(true);
    // Where the level box's far end was is no longer the words.
    expect(shapeHitsPoint(texts(doc)[0]!, { xIn: geom.origin.xIn + geom.widthIn - 0.05, yIn: geom.origin.yIn + geom.heightIn / 2 }, 0.02)).toBe(false);
    // Level again, bold, in the page's Calibri.
    doc = act(doc, look(doc, { rotDeg: 0, weight: "bold", family: "calibri" }));
    expect(geomOf(doc).rotDeg).toBeUndefined();
    expect(geomOf(doc).face).toBe("bold");
    expect(geomOf(doc).family).toBe("calibri");
  });

  it("leaves a box of several lines level, and says why", () => {
    const doc = act(newProjectDocument({ name: "Names" }), draw({ text: "ROOM\n104" }));
    expect(() => act(doc, look(doc, { rotDeg: 15 }))).toThrow(/One line of Text/);
  });

  it("deletes Shapes by id", () => {
    let doc = act(newProjectDocument({ name: "Names" }), draw({}), draw({ origin: { xIn: 6, yIn: 3 }, text: "HALL" }));
    doc = act(doc, { type: "deleteShapes", sheetId: "B1", shapeIds: [texts(doc)[0]!.id] } as PlotAction);
    expect(texts(doc).map((shape) => (shape.geom as TextGeom).text)).toEqual(["HALL"]);
    expect(() => act(doc, { type: "deleteShapes", sheetId: "B1", shapeIds: ["nope"] } as PlotAction)).toThrow(/not on this Sheet/);
  });
});
