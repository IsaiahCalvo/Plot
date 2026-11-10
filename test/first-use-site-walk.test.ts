import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderSelectionSectionHtml } from "../src/shell/selection-panel.ts";
import { drawingList } from "../src/document/front-data.ts";
import { drawingListItems } from "../src/document/front-layout-list.ts";

/** First-time user's path on the built test site, in its frame (2026-11-10). */

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

describe("a closet's tag, once set down on the plan", () => {
  it("is named a Closet tag in the panel, and the Next card stays over it", () => {
    let doc = act(
      newProjectDocument({ name: "Maple" }),
      { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 3, yIn: 5 } as PlotAction,
      { type: "addCloset", closet: { buildingFloor: 1, name: "MDF", room: "" } } as PlotAction,
    );
    const closet = doc.closets!.find((item) => item.name === "MDF")!;
    doc = act(doc, { type: "placeClosetSpot", closetId: closet.id, sheetId: "B1", at: { xIn: 4, yIn: 6 } } as PlotAction);
    expect(doc.selection.kind).toBe("pick");
    const sheet = allSheets(doc).find((item) => item.id === "B1")!;
    const html = renderSelectionSectionHtml({ document: doc, sheet, tool: "select" });
    expect(html).toContain(">Closet tag<");
    expect(html).toContain('class="pp-next"');
  });

  it("the Next card stays over a picked Device while the job is being set up", () => {
    let doc = act(newProjectDocument({ name: "Maple" }), { type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn: 3, yIn: 5 } as PlotAction);
    doc = act(doc, { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: doc.devices[0]!.id }] } as PlotAction);
    const sheet = allSheets(doc).find((item) => item.id === "B1")!;
    const html = renderSelectionSectionHtml({ document: doc, sheet, tool: "select" });
    expect(html).toContain('class="pp-next"');
    expect(html.indexOf('class="pp-next"')).toBeLessThan(html.indexOf(">Device<"));
  });
});

describe("a new job's Drawing List, before the first issue", () => {
  it("prints its Revision Log with a blank row and its Pending RFI Log, so the page keeps one form", () => {
    const items = drawingListItems(drawingList(newProjectDocument({ name: "Maple" })), 0, 30, 22);
    const words = items.flatMap((item) => (item.kind === "text" || item.kind === "hint" ? [item.text] : []));
    expect(words).toContain("Revision Log");
    expect(words).toContain("Pending RFI Log");
    expect(words.filter((word) => word.startsWith("No issue yet"))).toHaveLength(1);
  });
});
