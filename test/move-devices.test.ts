import { describe, expect, it } from "vitest";
import { applyAction, createProject, findSheet } from "../src/document/index.ts";
import { boxInside, frameOf, placedDeviceBox, reachOf } from "../src/document/frame-hold.ts";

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

  it("carries the pick past the Viewport's own box (an endless canvas), keeping its spacing", () => {
    const document = withTwoCameras();
    const ids = document.devices.map((device) => device.id);
    const moved = applyAction({ document, action: { type: "moveDevices", sheetId: "B1", deviceIds: ids, dxIn: -10, dyIn: 60 } });
    expect(spot(moved, 0)).toEqual({ x: spot(document, 0)!.x - 10, y: spot(document, 0)!.y + 60 });
    const frame = frameOf(findSheet(moved, "B1")!);
    for (const device of moved.devices) expect(boxInside(placedDeviceBox(device)!, frame)).toBe(false);
    expect(spot(moved, 1)!.x - spot(moved, 0)!.x).toBeCloseTo(2);
  });

  it("stops a typed slip whole at the canvas's reach, far past the frame, instead of losing the pick", () => {
    const document = withTwoCameras();
    const ids = document.devices.map((device) => device.id);
    const moved = applyAction({ document, action: { type: "moveDevices", sheetId: "B1", deviceIds: ids, dxIn: -100, dyIn: 100000 } });
    const reach = reachOf(findSheet(moved, "B1")!);
    for (const device of moved.devices) expect(boxInside(placedDeviceBox(device)!, reach)).toBe(true);
    // Held as one: the two keep the 2 in between them.
    expect(spot(moved, 1)!.x - spot(moved, 0)!.x).toBeCloseTo(2);
    expect(spot(moved, 0)!.y).toBeCloseTo(spot(moved, 1)!.y);
  });
});
