import { describe, expect, it } from "vitest";
import { planFurniture } from "../src/document/plan-furniture.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { viewportBoxInches } from "../src/document/sheet.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { act } from "./wall-fields-job.ts";

// Davion B01 (look pass 11): camera C-1-30's cone crossed the north arrow and the bar scale, and no command moved them.
describe("a plan Sheet's north arrow, key plan and bar scale moved out of the lower right corner", () => {
  const plans = () => act(newProjectDocument({ name: "Corner" }), { type: "createSheet", section: "B" });
  const first = (doc: ReturnType<typeof plans>) => doc.sections.find((s) => s.letter === "B")!.sheets[0]!;
  const boxOf = (doc: ReturnType<typeof plans>) => planFurniture(doc, first(doc))!.column.box;

  it("stands in the lower right until a corner is set, then meets that corner's edges", () => {
    let doc = plans();
    const view = viewportBoxInches(first(doc));
    const home = boxOf(doc);
    expect(home.x + home.w).toBeGreaterThan(view.w - 0.6);
    expect(home.y + home.h).toBeGreaterThan(view.h - 0.6);
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, corner: "upper-left" });
    const moved = boxOf(doc);
    expect(moved.x).toBeCloseTo(0.3, 2);
    expect(moved.y).toBeCloseTo(0.3, 2);
    expect(moved.w).toBeCloseTo(home.w, 2);
    // The key plan's view of the floor moves with its frame, so the desk and the PDF paint the plan under it there.
    const key = planFurniture(doc, first(doc))!.keyView;
    if (key) expect(key.vp.frame.xIn - view.x).toBeLessThan(view.w / 2);
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, corner: "lower-left" });
    expect(boxOf(doc).x).toBeCloseTo(0.3, 2);
    expect(boxOf(doc).y).toBeCloseTo(home.y, 2);
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, corner: "lower-right" });
    expect(first(doc).north).toBeUndefined();
    expect(boxOf(doc)).toEqual(home);
  });

  it("shifts on from its corner by inches, stops at the edge, and saves with the job", () => {
    let doc = plans();
    const home = boxOf(doc);
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, shift: { xIn: -4, yIn: -1 } });
    expect(boxOf(doc).x).toBeCloseTo(home.x - 4, 2);
    expect(boxOf(doc).y).toBeCloseTo(home.y - 1, 2);
    // The turn is kept, and the shift is kept through a save.
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, deg: 30 });
    expect(first(doc).north).toEqual({ deg: 30, shift: { xIn: -4, yIn: -1 } });
    const again = parsePlot(serializePlot(doc));
    expect(again.sections.find((s) => s.letter === "B")!.sheets[0]!.north).toEqual({ deg: 30, shift: { xIn: -4, yIn: -1 } });
    // Too far: it stops at the edges of the drawing area.
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, deg: 0, shift: { xIn: -99, yIn: 99 } });
    expect(boxOf(doc).x).toBeCloseTo(0.3, 2);
    expect(boxOf(doc).y).toBeCloseTo(home.y, 2);
    // A new corner starts from that corner; 0,0 clears a shift.
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, corner: "upper-right" });
    expect(first(doc).north).toEqual({ deg: 0, corner: "upper-right" });
    doc = act(doc, { type: "setNorthArrow", sheetId: first(doc).id, corner: "lower-right", shift: { xIn: 0, yIn: 0 } });
    expect(first(doc).north).toBeUndefined();
  });
});
