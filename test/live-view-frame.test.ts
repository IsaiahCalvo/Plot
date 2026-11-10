import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { isLayerHidden } from "../src/document/layers.ts";
import { liveLayersOf, setLiveViewport } from "../src/sheet/live-viewport.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * A frame of a scale, turn or nudge inside an added view paints the plan's own layers in place,
 * as it does in the main view. It used to fall back to a whole paint there: the whole paint built
 * the handle again, so a pick box's scale stopped after one frame, and each nudge took 109 to
 * 144 ms on a job of 143 Devices (2026-11-10).
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const apply = (document: PlotDocument, ...actions: Action[]): PlotDocument =>
  actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

function job(): PlotDocument {
  return apply(
    createProject({ name: "Views" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    {
      type: "placeUnderlay", sheetId: S, fileName: "plan.png", mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32,
    },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 10, yIn: 5 },
    { type: "enlargedPlan", sheetId: S, op: "add", id: "v2", title: "MDF", crop: { xIn: 8, yIn: 4, widthIn: 4, heightIn: 2 } },
  );
}

afterEach(() => setLiveViewport(null));

describe("the layers a frame paints in place", () => {
  it("are the Sheet and job as they are in the main view", () => {
    const doc = job();
    const sheet = findSheet(doc, S)!;
    const live = liveLayersOf(sheet, doc);
    expect(live.sheet).toBe(sheet);
    expect(live.document).toBe(doc);
  });

  it("are the Sheet as the added view sees it while he works in that view", () => {
    const layerId = job().devices[0]!.layerId;
    const doc = apply(job(), { type: "enlargedPlan", sheetId: S, op: "layers", id: "v2", hiddenLayerIds: [layerId] });
    const sheet = findSheet(doc, S)!;
    expect(isLayerHidden(sheet.layerStates, layerId)).toBe(false);
    setLiveViewport("v2");
    const live = liveLayersOf(sheet, doc);
    expect(isLayerHidden(live.sheet.layerStates, layerId)).toBe(true);
    expect(findSheet(live.document, S)).toBe(live.sheet);
    expect(live.document.devices).toBe(doc.devices);
  });

  it("the frame's paint no longer turns an added view away", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const body = main.slice(main.indexOf("function paintFrameInPlace("), main.indexOf("function transformPick("));
    expect(body).not.toContain("liveExtraViewport");
    expect(body).toContain("liveLayersOf(sheet, doc)");
  });
});
