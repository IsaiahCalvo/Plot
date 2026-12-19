import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, viewportBoxInches, type Sheet } from "../src/document/sheet.ts";
import { findBox, type HandLayout } from "../src/document/hand-gear.ts";
import { movedLayout } from "../src/document/hand-gear-actions.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { findBox as findGear, offsetActions } from "../src/document/wall-fields/gear-actions.ts";
import { renderDetailSheetSvg } from "../src/sheet/detail-sheet-view.ts";

/** Wall layouts moved the way Visio moves shapes (interaction-rules.md §4; scripts/visio-*-walk.mjs walk them in a browser). */

const run = (document: PlotDocument, ...actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const hand = (doc: PlotDocument): Sheet & { handLayout: HandLayout } => allSheets(doc).find((s) => s.handLayout)! as Sheet & { handLayout: HandLayout };

function wall(): { doc: PlotDocument; id: string } {
  let doc = run(createProject({ name: "T" }), { type: "addHandLayout", section: "G", kind: "wall" });
  const id = hand(doc).id;
  doc = run(
    doc,
    { type: "addHandBox", sheetId: id, part: { id: "RACK12" }, xIn: 4, yIn: 20 },
    { type: "addHandBox", sheetId: id, part: { id: "UPS" }, xIn: 0, yIn: 0, rack: "RACK-1", u: 1 },
    { type: "addHandBox", sheetId: id, part: { id: "AC42" }, xIn: 30, yIn: 20 },
  );
  return { doc, id };
}

describe("Hand wall layouts: the live drag and the step agree", () => {
  it("draws the box where the drop leaves it", () => {
    const { doc, id } = wall();
    const sheet = hand(doc);
    const box = findBox(sheet.handLayout, "ACP-1")!;
    const live = movedLayout(sheet.handLayout, viewportBoxInches(sheet), box, 41.3, 27.1).layout;
    const dropped = hand(run(doc, { type: "moveHandBox", sheetId: id, box: box.id, xIn: 41.3, yIn: 27.1 })).handLayout;
    expect(live).toEqual(dropped);
    expect(findBox(dropped, "ACP-1")).toMatchObject({ xIn: 42, yIn: 28 });
  });

  it("keeps the same layout when the box stays put", () => {
    const { doc } = wall();
    const sheet = hand(doc);
    const box = findBox(sheet.handLayout, "ACP-1")!;
    expect(movedLayout(sheet.handLayout, viewportBoxInches(sheet), box, 30.4, 19.6).layout).toBe(sheet.handLayout);
  });

  it("nudges finer than the grid on sixteenths with a step, never under 1/16 in", () => {
    const { doc, id } = wall();
    const fine = hand(run(doc, { type: "moveHandBox", sheetId: id, box: "ACP-1", xIn: 30.3, yIn: 20, step: 0.125 })).handLayout;
    expect(findBox(fine, "ACP-1")).toMatchObject({ xIn: 30.25, yIn: 20 });
    const tiny = hand(run(doc, { type: "moveHandBox", sheetId: id, box: "ACP-1", xIn: 30.01, yIn: 20, step: 0.001 })).handLayout;
    expect(findBox(tiny, "ACP-1")).toMatchObject({ xIn: 30, yIn: 20 });
    const grid = hand(run(doc, { type: "moveHandBox", sheetId: id, box: "ACP-1", xIn: 30.3, yIn: 20 })).handLayout;
    expect(findBox(grid, "ACP-1")).toMatchObject({ xIn: 30, yIn: 20 });
  });

  it("carries a rack's gear with it", () => {
    const { doc, id } = wall();
    const moved = hand(run(doc, { type: "moveHandBox", sheetId: id, box: "RACK-1", xIn: 10, yIn: 20 })).handLayout;
    expect(findBox(moved, "UPS-1")?.rack?.box).toBe(findBox(moved, "RACK-1")?.id);
  });
});

describe("Wall layouts Plot draws: boxes on the plywood drag, rack gear does not", () => {
  const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const g2 = allSheets(school).find((s) => s.id === "G2")!;
  const svg = renderDetailSheetSvg({ document: school, sheet: g2 });

  it("marks only the plywood boxes as movable", () => {
    expect(svg).toMatch(/data-wall-box="closet-mdf\/acp:LPS-1-01"[^>]*data-wall-move/);
    expect(svg).not.toMatch(/data-wall-box="closet-mdf\/pp1"[^>]*data-wall-move/);
  });

  it("refuses a move for rack gear in words, and saves one for a wall box", () => {
    const mdf = wallFieldPlan(school).gear.find((one) => one.closet.key === "closet-mdf")!;
    expect(() => offsetActions(mdf, findGear(mdf, "pp1"), { dxIn: 2, dyIn: 0 })).toThrow(/rack unit/);
    expect(offsetActions(mdf, findGear(mdf, "acp:LPS-1-01"), { dxIn: 4, dyIn: -2 })).toHaveLength(1);
  });
});
