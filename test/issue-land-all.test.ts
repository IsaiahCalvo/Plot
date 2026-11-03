import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

/** First-use walk (2026-11-03): "Not landed" in the Issue box carries the Closets pane's Land all. */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn, yIn: 5 }) as PlotAction;

describe("the Issue box's link problems", () => {
  it("offers Land all for a closet with cables waiting, and none once they land", () => {
    const doc = act(newProjectDocument({ name: "Riverside" }), drop(3), drop(4), { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "120" } } as PlotAction);
    const prompt = printPromptFrom(doc);
    const html = renderPrintDialogHtml(prompt);
    expect(html).toContain("Not landed");
    expect(html).toMatch(/data-print-land-all="[^"]+">[^]*?Land 2 cables on a new <span class="lk-nowrap">SW-MDF/);
    expect(html).not.toContain("data-link-land-all");
    const landed = act(doc, prompt.landAll![0]!.action as PlotAction);
    expect(renderPrintDialogHtml(printPromptFrom(landed))).not.toContain("data-print-land-all");
  });
});
