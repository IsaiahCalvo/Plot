import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, type PlotDocument } from "../src/document/index.ts";
import { allSheets } from "../src/document/sheet.ts";
import { makePng } from "./underlay-fixtures.ts";

/**
 * A picture plan swapped for a sharper or cleaner copy of the same view kept nothing: sheet plan --file
 * re-fitted it and dropped the Drawing Scale, so St Leos, Hazlet and Manchester Phase 3 swapped the bytes
 * in the .plt by hand (Manchester 34). swapUnderlayPicture keeps the spot, size, crop, scale and look.
 */

const png = (width: number, height: number) => encodeUnderlayBytes(makePng({ width, height, r: 20, g: 20, b: 20 }));
const plan = (document: PlotDocument) => allSheets(document).find((sheet) => sheet.id === "B1")!.viewport.underlay!;

function placed(): PlotDocument {
  let document = applyAction({ document: createProject({ name: "Swap Test" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "placeUnderlay", sheetId: "B1", fileName: "old.png", mimeType: "image/png", bytesBase64: png(400, 300), sourceWidth: 400, sourceHeight: 300 } });
  document = applyAction({ document, action: { type: "setUnderlayClip", sheetId: "B1", clip: { x0: 40, y0: 30, x1: 360, y1: 270 } } });
  document = applyAction({ document, action: { type: "setUnderlayDisplay", sheetId: "B1", display: { tone: "color" } } });
  return document;
}

describe("swap a plan's picture", () => {
  it("keeps the plan's spot, size, scale and look, and carries the crop into the new pixels", () => {
    const before = placed();
    const was = plan(before);
    const after = applyAction({ document: before, action: { type: "swapUnderlayPicture", sheetId: "B1", fileName: "sharp.png", mimeType: "image/png", bytesBase64: png(1200, 900), sourceWidth: 1200, sourceHeight: 900 } });
    const now = plan(after);
    expect(now.source).toMatchObject({ fileName: "sharp.png", width: 1200, height: 900 });
    expect(now.placement).toEqual(was.placement);
    expect(now.pageScales).toEqual(was.pageScales);
    expect(now.display).toEqual(was.display);
    expect(now.clip).toEqual({ x0: 120, y0: 90, x1: 1080, y1: 810 });
    expect(after.devices).toEqual(before.devices);
  });

  it("refuses a picture of another shape, and a Sheet with no picture plan", () => {
    const document = placed();
    expect(() => applyAction({ document, action: { type: "swapUnderlayPicture", sheetId: "B1", fileName: "wide.png", mimeType: "image/png", bytesBase64: png(800, 300), sourceWidth: 800, sourceHeight: 300 } })).toThrow(/shape/);
    const bare = applyAction({ document: createProject({ name: "Bare" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    expect(() => applyAction({ document: bare, action: { type: "swapUnderlayPicture", sheetId: "B1", fileName: "a.png", mimeType: "image/png", bytesBase64: png(40, 30), sourceWidth: 40, sourceHeight: 30 } })).toThrow(/picture plan/);
  });
});
