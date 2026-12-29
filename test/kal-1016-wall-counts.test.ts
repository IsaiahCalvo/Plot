import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { landAllPlans } from "../src/document/land-all.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { terminationRows } from "../src/document/wall-fields/draw-tables.ts";
import { withClosets } from "./riser-helpers.ts";

// KAL-1016: a whole job from an empty file (a library, two floors). The Patching Schedule landed the paging head end on
// SW-MDF port 7 and the network diagram said 11 ports, while the wall page counted 10 cables on the switch and drew
// the head end's own patch cable among the cables coming in.

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function job(cameras: number): PlotDocument {
  let doc = withClosets(newProjectDocument({ name: "Maple Street Library" }), [{ id: "mdf", name: "MDF", floor: 1 }]);
  const plan = doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.kind === "plan")!.id;
  const drop = (blockId: string, xIn: number, yIn: number) => (doc = act(doc, { type: "dropDevice", sheetId: plan, blockId, xIn, yIn }));
  drop("block-pa", 20, 2);
  for (let n = 0; n < cameras; n += 1) drop("block-wap", 2 + n, 8);
  return act(doc, landAllPlans(doc)[0]!.action as PlotAction);
}

describe("the paging head end on the closet's own switch", () => {
  it("takes a port there, as the Patching Schedule says, and is no cable coming in", () => {
    const doc = job(3);
    expect(doc.devices.find((d) => d.name === "PA-1-01")!.patch.switch).toBe("SW-MDF");
    const gear = wallFieldPlan(doc).gear[0]!;
    expect(gear.runs.find((run) => run.code === "A1")?.count).toBe(3);
    const rows = terminationRows(gear.rack!.items).filter(([name]) => /^(PP-1|SW-MDF)/.test(name));
    expect(rows).toHaveLength(2);
    for (const [name, count] of rows) {
      expect(name).toContain("PA-1-01");
      expect(count).toBe("4");
    }
  });

  it("still buys no rack or switch for a closet with only the head end's uplink", () => {
    expect(wallFieldPlan(job(0)).gear[0]!.rack ?? null).toBeNull();
  });
});
