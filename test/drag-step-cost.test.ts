import { describe, expect, it } from "vitest";
import { applyAction, applyActionHoldingPages, createProject, previewAction, settleDragPages, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { shapeBox } from "../src/document/shapes.ts";

/**
 * A drag writes a step on every frame. Moving or resizing a drawing-only Shape
 * must not lay out the pages Plot draws again: with 46 Devices that was 40 ms a
 * frame, a drag at 15 to 25 frames a second (drag audit, 2026-11-09).
 */
function job(): { document: PlotDocument; rect: string; wall: string } {
  let document = applyAction({ document: createProject({ name: "Cost" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  for (const [x, y] of [[6, 9], [8, 11], [12, 9]] as const) document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: x, yIn: y } });
  document = applyAction({ document, action: { type: "drawRectangle", sheetId: "B1", a: { xIn: 4, yIn: 3 }, b: { xIn: 9, yIn: 6 } } });
  document = applyAction({ document, action: { type: "drawWall", sheetId: "B1", a: { xIn: 2, yIn: 14 }, b: { xIn: 10, yIn: 14 } } });
  const shapes = allSheets(document).find((sheet) => sheet.id === "B1")!.shapes;
  return { document, rect: shapes.find((shape) => shape.geom.kind === "rectangle")!.id, wall: shapes.find((shape) => shape.geom.kind === "wall")!.id };
}

describe("a frame of a Shape drag", () => {
  it("leaves every other Sheet as the very same object when a rectangle moves", () => {
    const { document, rect } = job();
    const after = applyAction({ document, action: { type: "moveShapes", sheetId: "B1", shapeIds: [rect], dxIn: 0.5, dyIn: 0.25 } });
    const was = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
    const now = allSheets(after);
    expect(now.map((sheet) => sheet.id)).toEqual([...was.keys()]);
    for (const sheet of now) {
      if (sheet.id === "B1") expect(sheet).not.toBe(was.get("B1"));
      else expect(sheet).toBe(was.get(sheet.id));
    }
    const moved = now.find((sheet) => sheet.id === "B1")!.shapes.find((shape) => shape.id === rect)!;
    const from = allSheets(document).find((sheet) => sheet.id === "B1")!.shapes.find((shape) => shape.id === rect)!;
    expect(shapeBox(moved).xIn - shapeBox(from).xIn).toBeCloseTo(0.5, 6);
  });

  it("leaves every other Sheet the same when a rectangle is resized", () => {
    const { document, rect } = job();
    const after = applyAction({ document, action: { type: "resizeShape", sheetId: "B1", shapeId: rect, box: { xIn: 4, yIn: 3, widthIn: 6, heightIn: 4 } } });
    const was = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
    for (const sheet of allSheets(after)) if (sheet.id !== "B1") expect(sheet).toBe(was.get(sheet.id));
  });

  it("still gives the same job as a full rework after a Wall moves", () => {
    const { document, wall } = job();
    const after = applyAction({ document, action: { type: "moveShapes", sheetId: "B1", shapeIds: [wall], dxIn: 1, dyIn: 0 } });
    // A step that touches nothing drawing-only works every page out; the job must already be settled.
    const again = applyAction({ document: after, action: { type: "moveShapes", sheetId: "B1", shapeIds: [wall], dxIn: 0, dyIn: 0 } });
    expect(allSheets(again).map((sheet) => sheet.id)).toEqual(allSheets(after).map((sheet) => sheet.id));
  });
});

describe("a frame of a Device corner drag or camera turn", () => {
  it("paints from the edit alone, and the release's step lands on the same Device", () => {
    const { document } = job();
    const device = document.devices[0]!;
    const action = { type: "resizeDevice" as const, deviceId: device.id, widthIn: 0.6, heightIn: 0.6 };
    const frame = previewAction({ document, action });
    const step = applyAction({ document, action });
    // No page Plot draws is worked out for a frame: every Sheet but the plan is the very same object.
    const was = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
    for (const sheet of allSheets(frame)) if (sheet.id !== "B1") expect(sheet).toBe(was.get(sheet.id));
    const of = (from: PlotDocument) => from.devices.find((item) => item.id === device.id);
    expect(of(frame)).toEqual(of(step));
    expect(of(frame)!.placement).toMatchObject({ widthIn: 0.6, heightIn: 0.6 });
  });
});

describe("frames of a drag that hold the pages Plot draws", () => {
  it("settle on release to the very document that working every page out on each frame gives", () => {
    let { document, wall } = job();
    document = applyAction({ document, action: { type: "drawText", sheetId: "B1", origin: { xIn: 12, yIn: 3 }, widthIn: 3, heightIn: 1, text: "IDF 1" } });
    const text = allSheets(document).find((sheet) => sheet.id === "B1")!.shapes.find((shape) => shape.geom.kind === "text")!.id;
    const frames = [
      { type: "moveShapes" as const, sheetId: "B1", shapeIds: [wall], dxIn: 0.5, dyIn: 0.25 },
      { type: "moveShapes" as const, sheetId: "B1", shapeIds: [wall], dxIn: 0.5, dyIn: -1 },
      { type: "moveShapes" as const, sheetId: "B1", shapeIds: [text], dxIn: -2, dyIn: 4 },
      { type: "moveDevices" as const, sheetId: "B1", deviceIds: [document.devices[0]!.id], dxIn: 1, dyIn: 1 },
    ];
    const now = new Date("2026-11-09T12:00:00Z");
    let full = document;
    let held = document;
    for (const action of frames) {
      full = applyAction({ document: full, action, now });
      held = applyActionHoldingPages({ document: held, action, now });
    }
    // The held frames left every page Plot draws as the very same object.
    const was = new Map(allSheets(document).map((sheet) => [sheet.id, sheet]));
    for (const sheet of allSheets(held)) if (sheet.generated) expect(sheet).toBe(was.get(sheet.id));
    expect(settleDragPages(held)).toEqual(full);
  });
});
