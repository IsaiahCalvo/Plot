import { describe, expect, it } from "vitest";
import { applyAction, createProject, viewportBoxInches, findSheet } from "../src/document/index.ts";

function withTwoCameras() {
  let document = applyAction({
    document: createProject({ name: "Move Site" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
  document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 6, yIn: 4 } });
  return document;
}

function spot(document: ReturnType<typeof withTwoCameras>, index: number) {
  const place = document.devices[index]!.placement;
  return place.kind === "placed" ? { x: place.xIn, y: place.yIn } : null;
}

describe("moving placed Devices by drag", () => {
  it("slides every named Device by the same offset and leaves the rest", () => {
    const document = withTwoCameras();
    const first = document.devices[0]!.id;
    const moved = applyAction({ document, action: { type: "moveDevices", sheetId: "B1", deviceIds: [first], dxIn: 1.5, dyIn: -1 } });
    expect(spot(moved, 0)).toEqual({ x: 5.5, y: 3 });
    expect(spot(moved, 1)).toEqual({ x: 6, y: 4 });
    expect(moved.devices[0]!.name).toBe(document.devices[0]!.name);
  });

  it("stops a Device on the Viewport edge instead of losing it off the frame", () => {
    const document = withTwoCameras();
    const ids = document.devices.map((device) => device.id);
    const moved = applyAction({ document, action: { type: "moveDevices", sheetId: "B1", deviceIds: ids, dxIn: -100, dyIn: 1000 } });
    const box = viewportBoxInches(findSheet(moved, "B1")!);
    expect(spot(moved, 0)).toEqual({ x: 0, y: box.h });
    expect(spot(moved, 1)).toEqual({ x: 0, y: box.h });
  });
});
