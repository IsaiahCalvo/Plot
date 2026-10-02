import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { withClosets } from "./riser-helpers.ts";

/** Bughunt 2 (docs/ui/build-v4/BUGHUNT-2.md): one test per fix. */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

/** MDF on floor 1 with the LENS IP head end; IDF 2 with its own strobes. */
function lensSchool(floor1Strobes: number, floor2Strobes: number): PlotDocument {
  let doc = newProjectDocument({ name: "LENS School" });
  doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 2 });
  doc = withClosets(doc, [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf2", name: "IDF 2", floor: 2 }]);
  const plan = (f: number) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan" && s.buildingFloor === f)!.id;
  const [b1, b2] = [plan(1), plan(2)];
  const drop = (sheetId: string, blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn, yIn }));
  drop(b1, "block-lens-ip", 9, 9);
  for (let n = 0; n < floor1Strobes; n += 1) drop(b1, "block-st-e", 2 + n * 0.5, 5);
  for (let n = 0; n < floor2Strobes; n += 1) drop(b2, "block-st-i", 2 + n * 0.5, 5);
  return doc;
}

describe("wall layout Incoming Cables and the LENS cabinet", () => {
  it("counts every strobe run at the LENS cabinet's closet and none at the IDF it passes", () => {
    const runs = Object.fromEntries(wallFieldPlan(lensSchool(3, 2)).gear.map((g) => [g.closet.name, g.runs.filter((r) => /^S/.test(r.code)).map((r) => `(${r.count}) ${r.code}`)]));
    expect(runs).toEqual({ MDF: ["(5) S1"], "IDF 2": [] });
  });
});
