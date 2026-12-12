import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, findSheet } from "../src/document/index.ts";
import { orderByPosition, renumberDevicesOn, renumberPlan } from "../src/document/renumber.ts";
import { makePng } from "./underlay-fixtures.ts";

function cameras(spots: readonly [number, number][]) {
  let document = applyAction({
    document: createProject({ name: "Renumber Site" }),
    action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
  });
  for (const [xIn, yIn] of spots) {
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn, yIn } });
  }
  return document;
}

describe("Renumber (audit 7, Visio's Number Shapes)", () => {
  it("orders by rows (left to right, then down) and by columns", () => {
    const spots = [
      { id: "a", xIn: 9, yIn: 2 },
      { id: "b", xIn: 1, yIn: 2.1 },
      { id: "c", xIn: 5, yIn: 6 },
      { id: "d", xIn: 1, yIn: 6.2 },
    ];
    expect(orderByPosition(spots, "rows", 0.5)).toEqual(["b", "a", "d", "c"]);
    expect(orderByPosition(spots, "columns", 0.5)).toEqual(["b", "d", "c", "a"]);
  });

  it("renames a whole Series in walking order and closes its gaps", () => {
    let document = cameras([[8, 2], [2, 2], [5, 2]]);
    const [c1, c2, c3] = document.devices;
    document = applyAction({ document, action: { type: "deleteDevice", deviceId: c1!.id, mode: "gap" } });
    expect(document.devices.map((device) => device.name)).toEqual(["C-1-02", "C-1-03"]);
    document = applyAction({ document, action: { type: "renumberDevices", deviceIds: [c2!.id, c3!.id] } });
    expect(document.devices.map((device) => device.name)).toEqual(["C-1-01", "C-1-02"]);
    const flipped = applyAction({ document, action: { type: "renumberDevices", deviceIds: [c3!.id, c2!.id] } });
    expect(flipped.devices.find((device) => device.id === c3!.id)!.name).toBe("C-1-01");
    expect(flipped.devices.find((device) => device.id === c2!.id)!.sequence).toBe(2);
  });

  it("gives movers fresh across-job numbers after the existing run", () => {
    let document = cameras([[1, 1], [2, 1], [3, 1]]);
    const [mover, stay, unpicked] = document.devices;
    document = applyAction({ document, action: { type: "renumberDevices", across: "job", deviceIds: [mover!.id, stay!.id, unpicked!.id] } });
    const devices = renumberDevicesOn({
      stencil: document.stencil, devices: document.devices,
      deviceIds: [mover!.id, stay!.id], moved: new Set([mover!.id]),
    });
    expect(devices.find((one) => one.id === mover!.id)?.sequence).toBe(4);
    expect(devices.find((one) => one.id === stay!.id)?.sequence).toBe(2);
  });

  it("hands a part of a Series back its own numbers, so the rest keep theirs", () => {
    const document = cameras([[1, 1], [2, 1], [3, 1], [4, 1]]);
    const [, b, c, d] = document.devices;
    const plan = renumberPlan({ stencil: document.stencil, devices: document.devices, deviceIds: [d!.id, b!.id] });
    expect(plan.get(d!.id)!.name).toBe("C-1-02");
    expect(plan.get(b!.id)!.name).toBe("C-1-04");
    const next = applyAction({ document, action: { type: "renumberDevices", deviceIds: [d!.id, b!.id] } });
    expect(next.devices.find((device) => device.id === c!.id)!.name).toBe("C-1-03");
    expect(new Set(next.devices.map((device) => device.name)).size).toBe(4);
  });
});

describe("Replacing an Underlay keeps the Drawing Scale (audit 6)", () => {
  const png = (width: number, height: number) => encodeUnderlayBytes(makePng({ width, height, r: 20, g: 90, b: 180 }));
  function scaled() {
    let document = applyAction({ document: createProject({ name: "Scale Site" }), action: { type: "createSheet", section: "B" } });
    document = applyAction({ document, action: { type: "placeUnderlay", sheetId: "B1", fileName: "one.png", mimeType: "image/png", bytesBase64: png(48, 32), sourceWidth: 48, sourceHeight: 32 } });
    return applyAction({ document, action: { type: "calibrateDrawingScale", sheetId: "B1", a: { xIn: 2, yIn: 2 }, b: { xIn: 3, yIn: 2 }, length: "8'", apply: { kind: "thisPage" } } });
  }

  it("keeps place, size and scale for a page of the same size", () => {
    const before = findSheet(scaled(), "B1")!;
    const after = findSheet(applyAction({ document: scaled(), action: { type: "placeUnderlay", sheetId: "B1", fileName: "two.png", mimeType: "image/png", bytesBase64: png(48, 32), sourceWidth: 48, sourceHeight: 32 } }), "B1")!;
    expect(after.viewport.underlay!.source.fileName).toBe("two.png");
    expect(after.viewport.drawingScale).toBe(before.viewport.drawingScale);
    expect(after.viewport.drawingScale).not.toBeNull();
    expect(after.viewport.underlay!.placement).toEqual(before.viewport.underlay!.placement);
  });

  it("asks for another size: fits fresh unless told to keep, then keeps inches per unit", () => {
    const other = { type: "placeUnderlay" as const, sheetId: "B1", fileName: "big.png", mimeType: "image/png", bytesBase64: png(96, 40), sourceWidth: 96, sourceHeight: 40 };
    const fresh = findSheet(applyAction({ document: scaled(), action: other }), "B1")!;
    expect(fresh.viewport.drawingScale).toBeNull();
    const before = findSheet(scaled(), "B1")!.viewport.underlay!;
    const kept = findSheet(applyAction({ document: scaled(), action: { ...other, keepScale: true } }), "B1")!;
    expect(kept.viewport.drawingScale).toBe(findSheet(scaled(), "B1")!.viewport.drawingScale);
    expect(kept.viewport.underlay!.placement.widthIn).toBeCloseTo((before.placement.widthIn / 48) * 96, 6);
  });
});
