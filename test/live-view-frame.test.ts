import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { isLayerHidden } from "../src/document/layers.ts";
import { liveLayersOf, setLiveViewport } from "../src/sheet/live-viewport.ts";
import { makePng } from "./underlay-fixtures.ts";

vi.mock("../src/sheet/pdfjs.ts", () => ({ pdfjs: {} }));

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

/**
 * Each view's still picture is a paint slot of its own. In the page's frame, an edit to a Device
 * that an added view shows changed the frame, so the whole desk was built and bound again after
 * every such edit, in the main view too: 92 ms against 53 ms on a job of 143 Devices, and every
 * node of the desk new (2026-11-10).
 */
describe("the views' still pictures", () => {
  const paint = async (doc: PlotDocument, liveId: string | null) => {
    const { renderEnlargedPlansHtml } = await import("../src/sheet/enlarged-plan-ui.ts");
    const { splitSlots } = await import("../src/shell/paint-slots.ts");
    const sheet = findSheet(doc, S)!;
    return splitSlots(renderEnlargedPlansHtml({ host: doc, sheet, pxPerIn: 96, liveId, planHtml: `<svg data-n="${doc.devices.length}"></svg>`, viewDevicesHtml: () => `<i>${JSON.stringify(doc.devices.map((d) => d.placement))}</i>` }));
  };

  it("change with a moved Device and leave the page's frame as it was", async () => {
    const before = job();
    const after = apply(before, { type: "moveDevices", sheetId: S, deviceIds: [before.devices[0]!.id], dxIn: 0.25, dyIn: 0 });
    for (const liveId of [null, "v2"]) {
      const was = await paint(before, liveId);
      const now = await paint(after, liveId);
      expect(now.skeleton).toBe(was.skeleton);
      const changed = [...now.slots].filter(([name, html]) => was.slots.get(name) !== html).map(([name]) => name);
      expect(changed).toEqual(liveId ? ["view-still-main"] : ["view-still-devices-0"]);
    }
  });

  it("are named by the view's place in the list, so a second view has its own", async () => {
    const two = apply(job(), { type: "enlargedPlan", sheetId: S, op: "add", id: "v3", title: "IDF", crop: { xIn: 9, yIn: 4, widthIn: 3, heightIn: 2 } });
    expect([...(await paint(two, null)).slots.keys()]).toEqual(["view-still-0", "view-still-devices-0", "view-still-1", "view-still-devices-1"]);
    expect([...(await paint(two, "v2")).slots.keys()]).toEqual(["view-still-main", "view-still-1", "view-still-devices-1"]);
  });
});

/** KAL-972: a heavy plan takes a second or more to draw, and a view he had just panned stood blank for it. */
describe("a view while its new picture draws", () => {
  it("lays its last picture where that part of the plan sits now", async () => {
    const { standInBox } = await import("../src/sheet/enlarged-plan-paint.ts");
    const { sheetViewports, viewportCrop } = await import("../src/document/viewports.ts");
    const vp = sheetViewports(findSheet(job(), S)!)[1]!;
    const crop = viewportCrop(vp);
    const px = vp.k * 96;
    const same = standInBox(crop, vp);
    expect(same.left).toBeCloseTo(0, 6);
    expect(same.width).toBeCloseTo(crop.widthIn * px, 6);
    // Panned half an inch of plan to the right since: the old picture sits that far to the left.
    const moved = standInBox({ ...crop, xIn: crop.xIn - 0.5 }, vp);
    expect(moved.left).toBeCloseTo(-0.5 * px, 6);
    expect(moved.width).toBeCloseTo(same.width, 6);
  });

  it("its card is chrome on the paper: dark in dark mode, its outline pick named Shape", async () => {
    const { viewportCardHtml } = await import("../src/sheet/viewport-card.ts");
    const { sheetViewports } = await import("../src/document/viewports.ts");
    const doc = job();
    const sheet = findSheet(doc, S)!;
    const card = viewportCardHtml({ layers: doc.layers, devices: doc.devices }, sheet, sheetViewports(sheet)[1]!);
    expect(card).toMatch(/^<div class="enlarged-plan-card theme-chrome/);
    expect(card).toContain("<label>Shape<select data-view-shape");
  });
});
