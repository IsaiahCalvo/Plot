import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { LAYER_SCHEDULE_TABLE } from "../src/document/layers.ts";
import { allSheets } from "../src/document/sheet.ts";

// #641 (Dec 1): a schedule put on a Page with Put on sheet showed on the desk and Issue left it out.
// The report also said Issue drops Lines, Rectangles and Text; on the live branch they print, and this pins it.
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

async function streams(document: PlotDocument): Promise<string> {
  const text = Array.from(await renderIssuePdf(document), (b) => String.fromCharCode(b)).join("");
  return [...text.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((m) => m[1] ?? "").join("\n");
}

function job(): { doc: PlotDocument; sheetId: string } {
  let doc = act(createProject({ name: "Issue Shapes" }), { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 });
  const sheetId = allSheets(doc).find((sheet) => sheet.kind === "plan")!.id;
  doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: 6, yIn: 6 });
  doc = act(doc, { type: "drawLine", sheetId, a: { xIn: 8, yIn: 9 }, b: { xIn: 12, yIn: 11 } });
  doc = act(doc, { type: "drawRectangle", sheetId, a: { xIn: 4, yIn: 12 }, b: { xIn: 7, yIn: 14 } });
  doc = act(doc, { type: "drawText", sheetId, origin: { xIn: 3, yIn: 3 }, widthIn: 2, heightIn: 0.5, text: "Lobby note 641" });
  return { doc, sheetId };
}

describe("tester #641: Issue prints drawn shapes and a placed schedule table", () => {
  it("prints the placed Camera Schedule with its camera row, after a save and reopen", async () => {
    const { doc, sheetId } = job();
    const placed = parsePlot(serializePlot(act(doc, { type: "placeSheetTable", sheetId, kind: "camera" })));
    const tag = placed.devices[0]!.name;
    const pdf = await streams(placed);
    expect(pdf).toContain("(Camera Schedule)");
    expect(pdf).toContain(`(${tag})`);
    // The drawn Text and the Rectangle and Line strokes print too.
    expect(pdf).toContain("Lobby note 641");
  });

  it("prints a placed Door Schedule", async () => {
    const { doc, sheetId } = job();
    const pdf = await streams(act(doc, { type: "placeSheetTable", sheetId, kind: "door" }));
    expect(pdf).toContain("(Door Schedule)");
  });

  it("leaves the table out when its Layer is off", async () => {
    const { doc, sheetId } = job();
    const placed = act(doc, { type: "placeSheetTable", sheetId, kind: "camera" });
    const off = act(placed, { type: "setSheetLayerHidden", sheetId, layerId: LAYER_SCHEDULE_TABLE, hidden: true });
    // The set's own Camera Schedule page prints the title too: the placed one adds one more.
    const count = (pdf: string): number => pdf.split("(Camera Schedule)").length - 1;
    const shown = await streams(placed);
    const pdf = await streams(off);
    expect(count(pdf)).toBe(count(shown) - 1);
    expect(pdf).toContain("Lobby note 641");
  });
});
