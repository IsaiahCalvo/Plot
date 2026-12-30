import { describe, expect, it } from "vitest";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { applyActionsInOneSync, applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { landed, walkOf } from "./walk-kit.ts";

const page = (document: PlotDocument) => allSheets(document).find((sheet) => drawingNumber(sheet.id) === "B01")!;
const line = { kind: "markup", id: "m1", shape: "line", pageId: "B01", points: [{ x: 0.3, y: 0.3 }, { x: 0.35, y: 0.4 }], color: "#ff0000" };
const from = (document: PlotDocument, annotations: unknown[], more: object = {}): FieldPackage => ({
  sourceApp: "survey", job: { suiteJobId: document.project.id }, items: [], annotations,
  pages: [{ pageId: "B01", widthPt: 1224, heightPt: 792, source: { app: "plot", nativeId: page(document).id } }], ...more,
}) as unknown as FieldPackage;
const kinds = (document: PlotDocument, pkg: FieldPackage) => fieldSuggestions(document, pkg).suggestions.map((one) => one.kind);
const take = (document: PlotDocument, pkg: FieldPackage): PlotDocument => parsePlot(serializePlot(applyActionsInOneSync(document, acceptActions(document, fieldSuggestions(document, pkg).suggestions))));

describe("a red line the designer took and then deleted (KAL-1055)", async () => {
  const start = (await landed(createProject({ name: "Red" }), await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }] }))).document;
  const taken = take(start, from(start, [line]));
  const deleted = parsePlot(serializePlot(applyAction({ document: taken, action: { type: "deleteShapes", sheetId: page(taken).id, shapeIds: [page(taken).shapes[0]!.id] } })));

  it("is not offered again when the field sends the same one", () => {
    expect(page(taken).shapes).toHaveLength(1);
    expect(kinds(deleted, from(deleted, [line]))).toEqual([]);
  });

  it("is offered when the field drew it anew since", () => {
    expect(kinds(deleted, from(deleted, [{ ...line, points: [{ x: 0.3, y: 0.3 }, { x: 0.5, y: 0.4 }] }]))).toEqual(["redline"]);
  });

  it("is offered when the field deleted it and put it back", () => {
    const gone = take(taken, from(taken, [], { inspectedMarkups: [{ pageId: "B01", id: "m1" }, { pageId: "B01", id: page(taken).shapes[0]!.id }] }));
    expect(page(gone).shapes).toHaveLength(0);
    expect(kinds(gone, from(gone, [line]))).toEqual(["redline"]);
  });

  it("is not offered when the field still has it as Plot sent it, with a box of its own size", () => {
    const resized = { ...line, points: [{ x: 0.3, y: 0.3 }, { x: 0.36, y: 0.42 }] };
    expect(kinds(deleted, from(deleted, [{ ...resized, untouched: true }]))).toEqual([]);
    // Survey's own id for a mark of the walk, and the walk's.
    expect(kinds(deleted, from(deleted, [{ ...resized, id: "s9", walkMarkId: "m1", untouched: true }]))).toEqual([]);
    expect(kinds(deleted, from(deleted, [{ ...resized, id: "s9", walkMarkId: "m1" }]))).toEqual(["redline"]);
    // One the designer never had here is still news.
    expect(kinds(deleted, from(deleted, [{ ...resized, id: "s9", walkMarkId: "m2", untouched: true }]))).toEqual(["redline"]);
  });
});
