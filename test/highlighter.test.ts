import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { HIGHLIGHTER_STROKE } from "../src/document/shapes.ts";
import { historyLabel } from "../src/document/history.ts";
import { renderDraftPdf } from "../src/document/print.ts";

/** The Highlighter (Okular, Xournal++ and PDF.js all have one): yellow ink multiplied over the plan, kept, undone and printed as one. */

const highlight: PlotAction = { type: "drawPen", sheetId: "B1", points: [{ xIn: 4, yIn: 6 }, { xIn: 8, yIn: 6.1 }, { xIn: 12, yIn: 6 }], stroke: HIGHLIGHTER_STROKE };

function withHighlight(): PlotDocument {
  return applyAction({ document: newProjectDocument({ name: "Maple" }), action: highlight });
}

describe("the Highlighter", () => {
  it("keeps its ink in the job, through a save and an open", () => {
    const doc = withHighlight();
    const shape = allSheets(doc).find((sheet) => sheet.id === "B1")!.shapes.at(-1)!;
    expect(shape.stroke).toMatchObject({ color: "#ffff00", weightIn: 20 / 72, opacity: 0.5, blend: "multiply" });
    const reopened = parsePlot(JSON.stringify(doc));
    expect(allSheets(reopened).find((sheet) => sheet.id === "B1")!.shapes.at(-1)!.stroke.blend).toBe("multiply");
  });

  it("is a Highlight in Undo, and a Pen stroke is still a Pen stroke", () => {
    expect(historyLabel(highlight)).toBe("Highlight");
    expect(historyLabel({ ...highlight, stroke: { color: "#d92d20" } } as PlotAction)).toBe("Draw Pen");
  });

  it("prints multiplied over the plan, see-through", async () => {
    const text = new TextDecoder("latin1").decode(await renderDraftPdf(withHighlight() as never, "B1"));
    expect(text).toMatch(/\/BM\s*\/Multiply/);
    expect(text).toMatch(/\/CA\s*0\.5/);
  }, 60_000);
});
