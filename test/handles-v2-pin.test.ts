import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { nearestStop, shapeStops } from "../src/document/pin-snap.ts";
import { defaultStroke, type Shape } from "../src/document/shapes.ts";
import { deviceStops, devicePinInfo, figureStops, paperToPin, pinToPaper } from "../src/sheet/device-pin.ts";
import { pinTargetFor, snapPinTo, devicePinAt } from "../src/sheet/pin-drag.ts";
import { deviceBox } from "../src/document/shapes.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const act = (document: PlotDocument, action: Action) => applyAction({ document, action });

/** A Sheet with one camera (Block C: a lens circle and its view cone) at 4, 4. */
function cameraJob() {
  const doc = act(act(act(createProject({ name: "Pins" }), { type: "setSymbolStyle", lineSymbols: false }), { type: "createSheet", section: "B" }), { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 });
  return { doc, id: doc.devices.at(-1)!.id };
}

const device = (doc: PlotDocument, id: string) => doc.devices.find((d) => d.id === id)!;

describe("the camera's symbol offers each shape's own points (Visio, Inkscape)", () => {
  it("finds the lens circle's center and the cone's three corners", () => {
    const { doc, id } = cameraJob();
    const info = devicePinInfo(doc, device(doc, id))!;
    const labels = figureStops(info.body).map((stop) => stop.label);
    expect(labels).toContain("Center of circle");
    expect(labels.filter((label) => label === "Corner of triangle")).toHaveLength(3);
    expect(labels).toContain("Center of triangle");
  });

  it("starts a camera's pin on its lens, not the middle of the symbol", () => {
    const { doc, id } = cameraJob();
    const info = devicePinInfo(doc, device(doc, id))!;
    expect(info.pin.fx).toBeCloseTo(0.5, 6);
    expect(info.pin.fy).toBeCloseTo(17.5 / 24, 6);
    const placed = device(doc, id).placement as { xIn: number; yIn: number; widthIn: number };
    expect(info.point.yIn).toBeGreaterThan(placed.yIn);
  });

  it("snaps a pin dragged near the lens to Center of circle, and says so", () => {
    const { doc, id } = cameraJob();
    const d = device(doc, id);
    const box = deviceBox(d.placement as { xIn: number; yIn: number; widthIn: number; heightIn: number });
    const target = pinTargetFor({ items: [{ kind: "device", id }], sheet: findSheet(doc, "B1")!, document: doc, box });
    const lens = target.stops.find((stop) => stop.label === "Center of circle")!;
    const near = { xIn: lens.point.xIn + 0.01, yIn: lens.point.yIn - 0.01 };
    const snap = snapPinTo(target, near, 4, false);
    expect(snap.hit?.label).toBe("Center of circle");
    expect(snap.point).toEqual(lens.point);
    expect(snapPinTo(target, near, 4, true).hit).toBeNull();
    // Back on the Block's own pin, nothing is saved on the Device.
    expect(devicePinAt(target, lens.point)).toBeNull();
    const group = target.stops.find((stop) => stop.label === "Center of group")!;
    expect(devicePinAt(target, group.point)).toEqual({ fx: 0.5, fy: 0.5 });
  });

  it("turns the lens point with the symbol", () => {
    const { doc, id } = cameraJob();
    const turned = act(doc, { type: "setDeviceRotation", deviceIds: [id], rotationDeg: 90 });
    const info = devicePinInfo(turned, device(turned, id))!;
    const placed = device(turned, id).placement as { xIn: number; yIn: number };
    // Turned a quarter clockwise, the lens below the middle swings to the left of it.
    expect(info.point.xIn).toBeLessThan(placed.xIn);
    expect(info.point.yIn).toBeCloseTo(placed.yIn, 6);
    const back = paperToPin(info.frame, pinToPaper(info.frame, { fx: 0.2, fy: 0.9 }));
    expect(back.fx).toBeCloseTo(0.2, 5);
    expect(back.fy).toBeCloseTo(0.9, 5);
    expect(deviceStops(info).length).toBeGreaterThan(9);
  });
});

describe("the pin is saved on the Device, as Visio keeps PinX and PinY", () => {
  it("keeps the pin through save and reopen, undo and redo, copy and paste", () => {
    const { doc, id } = cameraJob();
    const history = createHistory();
    history.reset(doc);
    const moved = applyWithHistory({ history, document: doc, action: { type: "setDevicePin", deviceIds: [id], pin: { fx: 0.5, fy: 0.5 } }, label: "Move pin" });
    expect(device(moved, id).pin).toEqual({ fx: 0.5, fy: 0.5 });
    expect(device(parsePlot(serializePlot(moved)), id).pin).toEqual({ fx: 0.5, fy: 0.5 });
    expect(device(history.undo()!.document, id).pin).toBeUndefined();
    expect(device(history.redo()!.document, id).pin).toEqual({ fx: 0.5, fy: 0.5 });
    const copied = act(moved, { type: "editVerb", sheetId: "B1", edit: { verb: "copy", items: [{ kind: "device", id }], dxIn: 1, dyIn: 0 } } as Action);
    const copy = copied.devices.find((d) => d.id !== id)!;
    expect(copy.pin).toEqual({ fx: 0.5, fy: 0.5 });
    const reset = act(moved, { type: "setDevicePin", deviceIds: [id], pin: null });
    expect(device(reset, id).pin).toBeUndefined();
    expect(() => act(doc, { type: "setDevicePin", deviceIds: [id], pin: { fx: Number.NaN, fy: 0 } })).toThrow(/two numbers/);
  });

  it("lets a Block carry the pin a new Device starts with", () => {
    const { doc, id } = cameraJob();
    const blocked = act(doc, { type: "setBlockPin", blockId: "block-c", pin: { fx: 0.5, fy: 0.25 } });
    expect(blocked.stencil.blocks.find((b) => b.id === "block-c")!.pin).toEqual({ fx: 0.5, fy: 0.25 });
    expect(devicePinInfo(blocked, device(blocked, id))!.pin).toEqual({ fx: 0.5, fy: 0.25 });
    const reopened = parsePlot(serializePlot(blocked));
    expect(reopened.stencil.blocks.find((b) => b.id === "block-c")!.pin).toEqual({ fx: 0.5, fy: 0.25 });
    expect(() => act(doc, { type: "setBlockPin", blockId: "nope", pin: null })).toThrow(/find that Block/);
  });

  it("swings the camera round its lens: the lens stays put as it turns", () => {
    const { doc, id } = cameraJob();
    const before = devicePinInfo(doc, device(doc, id))!.point;
    const turned = act(doc, { type: "editVerb", sheetId: "B1", edit: { verb: "rotate", items: [{ kind: "device", id }], deg: 45, center: before, turnDevices: true } } as Action);
    const after = devicePinInfo(turned, device(turned, id))!.point;
    expect(after.xIn).toBeCloseTo(before.xIn, 6);
    expect(after.yIn).toBeCloseTo(before.yIn, 6);
    expect(device(turned, id).rotationDeg).toBe(45);
  });
});

describe("Shapes offer their own points too", () => {
  it("gives a circle its center first, and a pick's box its nine points", () => {
    const circle: Shape = { id: "c1", layerId: "shapes", geom: { kind: "circle", cx: 2, cy: 2, r: 1 }, stroke: defaultStroke() } as Shape;
    const stops = shapeStops(circle);
    expect(stops[0]!.label).toBe("Center of circle");
    const hit = nearestStop([{ point: { xIn: 2, yIn: 2 }, kind: "center", label: "Center of group", rank: 2 }, ...stops], { xIn: 2.01, yIn: 2 }, 0.1);
    expect(hit?.label).toBe("Center of circle");
  });
});
