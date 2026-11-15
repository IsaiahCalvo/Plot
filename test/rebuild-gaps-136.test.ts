import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { homeRunsOf } from "../src/document/wall-fields/closets.ts";

/** ClickUp rebuild job 136 (Berje Carteret: Verkada AC12s at their doors). */

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

describe("rebuild gaps 136", () => {
  it("gap 4: an AC12 placed at its door takes its own CAT6 home with no --cable", () => {
    let doc = newProjectDocument({ name: "Berje" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-acp", xIn: 6, yIn: 6 } as PlotAction);
    const panel = doc.devices[0]!;
    doc = act(doc, { type: "editScheduleField", deviceId: panel.id, field: "model", value: "AC12" } as PlotAction);
    doc = act(doc, { type: "editScheduleField", deviceId: panel.id, field: "location", value: "Break door" } as PlotAction);
    expect(homeRunsOf(doc as never, doc.devices[0]!)).toEqual([{ code: "A1", count: 1 }]);
  });
});
