// Layers piece 7: added (enlarged) views and the patching table on their own display-only Layers.
import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet, inspectIssuePdf, issuedSheets, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { isPatchingSheet } from "../src/document/patching.ts";
import { defaultLayers, isDisplayOnlyLayer, LAYER_SCHEDULE_TABLE, LAYER_VIEWS, layerHint } from "../src/document/layers.ts";
import { calloutsSvgHtml } from "../src/sheet/enlarged-plan-ui.ts";
import { makePng } from "./underlay-fixtures.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const K = 24 / 11;
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const hide = (doc: PlotDocument, sheetId: string, layerId: string) =>
  apply(doc, { type: "setSheetLayerHidden", sheetId, layerId, hidden: true } as Action);

/** A calibrated floor plan with two cameras, an enlarged view of the closet, and a patching schedule. */
function job(): PlotDocument {
  return apply(
    noAutoSchedules(createProject({ name: "Layers 7" })),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "calibrateDrawingScale", sheetId: S, a: { xIn: 1, yIn: 1 }, b: { xIn: 2, yIn: 1 }, length: "8'", apply: { kind: "thisPage" }, snapTo: K / 96 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 10, yIn: 5 },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 20, yIn: 15 },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "ep1", title: "IDF 2", crop: { xIn: 9, yIn: 4.25, widthIn: 2, heightIn: 1.5 } },
    { type: "enlargedPlan", sheetId: S, op: "callout", id: "ep1", callout: "box" } as Action,
    { type: "buildPatchingSchedule" },
  );
}
const pages = async (doc: PlotDocument) => inspectIssuePdf(await renderIssuePdf(doc, { kind: "all" })).text;

describe("the Enlarged views and Schedule table Layers", () => {
  it("are built in and display only", () => {
    const names = defaultLayers().map((l) => l.name);
    expect(names).toEqual(expect.arrayContaining(["Enlarged views", "Schedule table"]));
    expect(isDisplayOnlyLayer(LAYER_VIEWS)).toBe(true);
    expect(isDisplayOnlyLayer(LAYER_SCHEDULE_TABLE)).toBe(true);
  });

  it("prints no enlarged view once Enlarged views is hidden on the Sheet", async () => {
    const doc = job();
    expect((await pages(doc)).join("\n")).toContain("Enlarged Plan - IDF 2");
    expect((await pages(hide(doc, S, LAYER_VIEWS))).join("\n")).not.toContain("Enlarged Plan - IDF 2");
    // The view itself is kept: only its drawing went.
    expect(findSheet(hide(doc, S, LAYER_VIEWS), S)!.enlargedPlans).toHaveLength(1);
    // The desk leaves its callout off the main plan too.
    expect(calloutsSvgHtml(findSheet(doc, S)!, 96)).toContain("view-callouts");
    expect(calloutsSvgHtml(findSheet(hide(doc, S, LAYER_VIEWS), S)!, 96)).toBe("");
  });

  it("never prints a schedule page blank: its table prints with Schedule table hidden", async () => {
    const doc = job();
    const d1 = issuedSheets(doc).find((s) => isPatchingSheet(s))!;
    const on = await pages(doc);
    const tag = doc.devices[0]!.name;
    expect(on[on.length - 1]).toContain(tag);
    const off = await pages(hide(doc, d1.id, LAYER_SCHEDULE_TABLE));
    expect(off).toHaveLength(on.length);
    expect(off[off.length - 1]).toContain(tag);
  });

  it("says in its hint what it covers and how to leave a schedule page out", () => {
    const hint = layerHint(LAYER_SCHEDULE_TABLE)!;
    expect(hint).toContain("placed on a plan page");
    expect(hint).toContain("In the set");
    expect(layerHint(LAYER_VIEWS)).toBeNull();
  });
});
