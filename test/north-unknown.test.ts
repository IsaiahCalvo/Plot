import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { northDegOf } from "../src/document/plan-furniture.ts";

/**
 * Manchester Phase 3 gap 12 and the Rahway sets (hub, look pass 21): the sources give no north, so a true set
 * failed its plans check for an arrow nobody could draw. `sheet north --unknown` says so.
 */
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

describe("north not known", () => {
  const start = () => act(newProjectDocument({ name: "North" }), { type: "createSheet", section: "B" });
  const plan = (doc: ReturnType<typeof start>) => doc.sections.find((s) => s.letter === "B")!.sheets[0]!;

  it("turns the arrow off, is kept in the file, and ends when an angle is typed or the arrow is shown", () => {
    let doc = start();
    const id = plan(doc).id;
    doc = act(doc, { type: "setNorthArrow", sheetId: id, unknown: true });
    expect(plan(doc).north).toEqual({ deg: 0, hidden: true, unknown: true });
    expect(northDegOf(plan(doc))).toBeNull();
    expect(plan(parsePlot(serializePlot(doc))).north).toEqual({ deg: 0, hidden: true, unknown: true });
    // Moving the corner keeps the state.
    expect(plan(act(doc, { type: "setNorthArrow", sheetId: id, corner: "lower-left" })).north).toMatchObject({ unknown: true, corner: "lower-left" });
    expect(plan(act(doc, { type: "setNorthArrow", sheetId: id, deg: 30 })).north).toEqual({ deg: 30 });
    expect(plan(act(doc, { type: "setNorthArrow", sheetId: id, hidden: false })).north).toBeUndefined();
  });
});
