import { readFileSync } from "node:fs";
import { forgetDeskViews, viewLockedOn } from "../src/sheet/desk.ts";
import { calibrate, startCalibrate } from "../src/sheet/calibrate-ui.ts";
import { setLiveViewport } from "../src/sheet/live-viewport.ts";
import { describe, expect, it, vi } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { pageScaleOf } from "../src/document/scale.ts";
import { makePng } from "./underlay-fixtures.ts";
import { viewportWorldToLocal, clampViewportZoom, setViewportZoomBase } from "../src/sheet/viewport-camera.ts";

vi.mock("../src/sheet/pdfjs.ts", () => ({ pdfjs: {} }));

// Isaiah, 2026-11-13: zoom and pan inside a Viewport should stay when he leaves it, "just like it
// does in AutoCAD". Leaving an unlocked floor plan Viewport makes the view he left what prints.
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

function placed(): PlotDocument {
  let doc = act(createProject({ name: "Keep view" }), { type: "createSheet", section: "B" });
  doc = act(doc, { type: "placeUnderlay", sheetId: "B1", fileName: "plan.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })), sourceWidth: 48, sourceHeight: 32 });
  const p = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.viewport.underlay!.placement;
  return act(doc, { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: p.xIn, yIn: p.yIn }, b: { xIn: p.xIn + p.widthIn, yIn: p.yIn }, length: "200'", apply: { kind: "thisPage" } });
}
const sheetOf = (doc: PlotDocument) => doc.sections.find((s) => s.letter === "B")!.sheets.find((s) => s.id === "B1")!;

describe("leaving a floor plan's Viewport keeps the view as what prints", () => {
  it("puts every Device and the plan where the Viewport camera showed them", () => {
    let doc = placed();
    const blockId = doc.stencil.blocks[0]!.id;
    const plan = sheetOf(doc).viewport.underlay!.placement;
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId, xIn: plan.xIn + 2, yIn: plan.yIn + 1.5 });
    const was = doc.devices[0]!.placement;
    if (was.kind !== "placed") throw new Error("not placed");
    const cam = { zoom: 2.75, xIn: -9.5, yIn: -4.25 };
    const shown = viewportWorldToLocal(cam, was);
    const shownPlan = viewportWorldToLocal(cam, plan);
    const scaleWas = pageScaleOf(sheetOf(doc).viewport.underlay!)!.paperInPerWorldIn;
    doc = act(doc, { type: "setPlanView", sheetId: "B1", ...cam });
    const now = doc.devices[0]!.placement;
    if (now.kind !== "placed") throw new Error("not placed");
    expect(now.xIn).toBeCloseTo(shown.xIn, 9);
    expect(now.yIn).toBeCloseTo(shown.yIn, 9);
    // Symbols keep their paper size, as they print in every view.
    expect(now.widthIn).toBe(was.widthIn);
    const after = sheetOf(doc).viewport.underlay!;
    expect(after.placement.xIn).toBeCloseTo(shownPlan.xIn, 9);
    expect(after.placement.widthIn).toBeCloseTo(plan.widthIn * cam.zoom, 9);
    // The printed scale follows the zoom; the real lengths do not change.
    const scale = pageScaleOf(after)!;
    expect(scale.paperInPerWorldIn).toBeCloseTo(scaleWas * cam.zoom, 9);
    expect(sheetOf(doc).viewport.drawingScale).toBe(scale.label);
    expect(after.placement.widthIn / scale.paperInPerWorldIn / 12).toBeCloseTo(200, 4);
  });

  it("is one undo step and changes nothing at the view it opened at", () => {
    const doc = placed();
    expect(act(doc, { type: "setPlanView", sheetId: "B1", zoom: 1, xIn: 0, yIn: 0 })).toBe(doc);
    expect(() => act(doc, { type: "setPlanView", sheetId: "B1", zoom: 0, xIn: 0, yIn: 0 })).toThrow(/over 0/);
  });

  it("locks and unlocks the view, kept in the job", () => {
    let doc = act(placed(), { type: "setViewLocked", sheetId: "B1", on: true });
    expect(sheetOf(doc).viewLocked).toBe(true);
    expect(act(doc, { type: "setViewLocked", sheetId: "B1", on: true })).toBe(doc);
    doc = act(doc, { type: "setViewLocked", sheetId: "B1", on: false });
    expect(sheetOf(doc).viewLocked).toBeUndefined();
  });
});

describe("the Viewport zoom has no working limit", () => {
  it("goes far past the old 3.2x and 0.35x stops", () => {
    setViewportZoomBase(1);
    expect(clampViewportZoom(40)).toBe(40);
    expect(clampViewportZoom(0.05)).toBe(0.05);
  });
});

describe("an added view on a Page whose main view is locked", () => {
  it("still zooms its own plan, and its strip offers no lock for what prints (KAL-972)", () => {
    const sheet = sheetOf(act(placed(), { type: "setViewLocked", sheetId: "B1", on: true }));
    expect(viewLockedOn(sheet)).toBe(true);
    setLiveViewport("v2");
    try {
      expect(viewLockedOn(sheet)).toBe(false);
    } finally {
      setLiveViewport(null);
    }
    expect(readFileSync("src/main.ts", "utf8")).toContain("!viewCommits(sheet) || liveExtraViewport(sheet)) return null;");
  });
});

/** KAL-972: Escape left "Click the second point" up, Done did too, and the card then stood on the next job's Page. */
describe("a half-done Calibrate Drawing Scale", () => {
  it("goes when another job opens, whose Pages have the same ids", () => {
    startCalibrate("B1");
    forgetDeskViews();
    expect(calibrate.session).toBeNull();
  });

  it("ends on Escape, from the desk or its Length field, before the Viewport is left", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toMatch(/event\.key === "Escape" && event\.code !== LEAVE_MODE_CODE && calibrate\.session\) \{\s*event\.preventDefault\(\);\s*clearCalibrate\(\);/);
    expect(main).toMatch(/function forgetJobViews\(\): void \{\s*keepOpenView\(\);\s*forgetDeskViews\(\);\s*resetDrawSession\(\);\s*state\.tool = "select";/);
    // One session, the shared one: the desk used to ask a copy that nothing ever set.
    expect(readFileSync("src/sheet/desk.ts", "utf8")).not.toMatch(/\bcalibrateSession\b/);
  });
});
