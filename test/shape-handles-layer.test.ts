import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { renderShapeHandlesHtml, renderShapeLayerHtml } from "../src/sheet/draw-ui.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/**
 * A picked Shape's handles are a layer of their own, after the Device layer in the page. Inside
 * the Shape layer they sat under the Devices: a tag bubble over a side handle took the press and
 * the tag moved, not the handle (2026-11-10). Visio and AutoCAD draw the pick's grips last.
 */
const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
const sheetId = "B1";
const drawn = applyAction({ document: school, action: { type: "drawRectangle", sheetId, a: { xIn: 4, yIn: 19 }, b: { xIn: 7, yIn: 21 } } });
const sheetOf = (document: typeof drawn) => allSheets(document).find((sheet) => sheet.id === sheetId)!;
const id = (sheetOf(drawn) as unknown as { shapes: { id: string }[] }).shapes.at(-1)!.id;
const picked = applyAction({ document: drawn, action: { type: "selectItems", sheetId, items: [{ kind: "shape", id }] } });

describe("the picked Shape's handles", () => {
  it("are drawn in their own layer, not in the Shape layer under the Devices", () => {
    const layer = renderShapeLayerHtml({ sheet: sheetOf(picked), selection: picked.selection, devices: picked.devices, pxPerIn: 96 });
    const handles = renderShapeHandlesHtml({ sheet: sheetOf(picked), selection: picked.selection, pxPerIn: 96 });
    expect(layer).not.toContain("handle-layer");
    expect(handles).toContain("data-shape-handles");
    expect(handles).toContain(`class="handle-layer" data-shape-id="${id}"`);
    expect(handles).toContain('data-handle="br"');
  });

  it("show for one picked Shape only", () => {
    const none = renderShapeHandlesHtml({ sheet: sheetOf(drawn), selection: drawn.selection, pxPerIn: 96 });
    expect(none).not.toContain("handle-layer");
    const device = picked.devices.find((item) => item.placement.kind === "placed" && item.placement.sheetId === sheetId)!;
    const two = applyAction({ document: drawn, action: { type: "selectItems", sheetId, items: [{ kind: "shape", id }, { kind: "device", id: device.id }] } });
    expect(renderShapeHandlesHtml({ sheet: sheetOf(two), selection: two.selection, pxPerIn: 96 })).not.toContain("handle-layer");
  });

  it("go when the Shape's Layer is locked: they took no press (KAL-972)", () => {
    const layerId = (sheetOf(picked) as unknown as { shapes: { id: string; layerId: string }[] }).shapes.at(-1)!.layerId;
    const locked = applyAction({ document: picked, action: { type: "setSheetLayerLocked", sheetId, layerId, locked: true } });
    const html = renderShapeHandlesHtml({ sheet: sheetOf(locked), selection: locked.selection, pxPerIn: 96 });
    // Survey's locked frame: dashed, with nothing on it to press.
    expect(html).toContain('class="handle-layer is-locked"');
    expect(html).not.toContain("data-handle=");
  });

  it("sit after the Device layer in the desk, so they paint over tags", () => {
    const desk = readFileSync("src/sheet/desk.ts", "utf8");
    const devices = desk.indexOf('slot("devices"');
    const shapeHandles = desk.indexOf('slot("shape-handles"');
    expect(devices).toBeGreaterThan(0);
    expect(shapeHandles).toBeGreaterThan(devices);
    expect(desk.indexOf('slot("resize"')).toBeGreaterThan(shapeHandles);
  });
});
