import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createProject,
  encodeUnderlayBytes,
  findSheet,
  LAYER_CAMERAS,
  LAYER_NOTES,
  LAYER_UNDERLAY,
  openPlot,
  placedDevicesOnSheet,
  planLabelOf,
  savePlot,
  TEST_SHAPE_IN,
} from "../src/document/index.ts";
import { marqueeMode } from "../src/document/drawing-geometry.ts";
import {
  pickByMarquee,
  clickWithKeys,
  togglePick,
  type MarqueeModifiers,
  type PickItem,
} from "../src/document/select.ts";
import { makePng } from "./underlay-fixtures.ts";
import { withoutDefaultNotes } from "./bare-sheet.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-select-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withSheet() {
  // These tests read snap and pick geometry off a 1.1 in symbol.
  return applyAction({
    document: applyAction({ document: createProject({ name: "Adelphi Site" }), action: { type: "setSymbolStyle", symbolSizeIn: 1.1 } }),
    action: { type: "createSheet", section: "B", buildingFloor: 2 },
  });
}

function drop(document: ReturnType<typeof createProject>, blockId: string, xIn: number, yIn: number) {
  return applyAction({
    document,
    action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn },
  });
}

function placeUnderlay(document: ReturnType<typeof createProject>) {
  return applyAction({
    document,
    action: {
      type: "placeUnderlay",
      sheetId: "B1",
      fileName: "earth.png",
      mimeType: "image/png",
      bytesBase64: encodeUnderlayBytes(makePng({ width: 48, height: 32, r: 20, g: 90, b: 180 })),
      sourceWidth: 48,
      sourceHeight: 32,
    },
  });
}

describe("Window, Crossing, and Lasso", () => {
  it("picks only Devices fully inside a left-to-right Window", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    document = applyAction({
      document,
      action: { type: "selectWindow", sheetId: "B1", x0: 3.2, y0: 3.2, x1: 4.8, y1: 4.8 },
    });
    expect(document.selection).toMatchObject({
      kind: "pick",
      sheetId: "B1",
      items: [{ kind: "device", id: document.devices[0]?.id }],
    });
  });

  it("picks a Device that only touches a right-to-left Crossing", () => {
    let document = drop(withSheet(), "block-c", 6, 4);
    const device = document.devices[0];
    expect(device?.placement).toMatchObject({ widthIn: expect.any(Number) });
    document = applyAction({
      document,
      action: { type: "selectCrossing", sheetId: "B1", x0: 6.4, y0: 3.2, x1: 5.6, y1: 4.8 },
    });
    expect(document.selection).toMatchObject({
      kind: "pick",
      items: [{ kind: "device", id: device?.id }],
    });
    document = applyAction({
      document,
      action: { type: "selectWindow", sheetId: "B1", x0: 5.6, y0: 3.2, x1: 6.4, y1: 4.8 },
    });
    expect(document.selection.kind).toBe("none");
  });

  it("picks with a Lasso that wraps a Device", () => {
    let document = drop(withSheet(), "block-c", 5, 5);
    document = applyAction({
      document,
      action: {
        type: "selectLasso",
        sheetId: "B1",
        points: [
          { xIn: 3, yIn: 3 },
          { xIn: 8, yIn: 3 },
          { xIn: 8, yIn: 8 },
          { xIn: 3, yIn: 8 },
        ],
      },
    });
    expect(document.selection).toMatchObject({
      kind: "pick",
      items: [{ kind: "device", id: document.devices[0]?.id }],
    });
  });

  it("leaves an empty pick empty", () => {
    const document = applyAction({
      document: drop(withSheet(), "block-c", 10, 10),
      action: { type: "selectWindow", sheetId: "B1", x0: 1, y0: 1, x1: 2, y1: 2 },
    });
    expect(document.selection.kind).toBe("none");
    expect(() => applyAction({ document, action: { type: "groupSelection" } })).toThrow(/Pick something/);
  });
});

describe("Group", () => {
  it("Ctrl+G saves a bundle without renaming Devices", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    const names = document.devices.map((device) => device.name);
    document = applyAction({
      document,
      action: {
        type: "selectItems",
        sheetId: "B1",
        items: document.devices.map((device) => ({ kind: "device" as const, id: device.id })),
      },
    });
    document = applyAction({ document, action: { type: "groupSelection" } });
    expect(document.groups).toHaveLength(1);
    expect(document.groups[0]?.members).toHaveLength(2);
    expect(document.devices.map((device) => device.name)).toEqual(names);
    expect(document.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-02"]);
  });

  it("allows a Group of one and refuses nesting by moving members into the new Group", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    document = drop(document, "block-c", 12, 4);
    const [first, second, third] = document.devices;
    document = applyAction({
      document,
      action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: first!.id }] },
    });
    document = applyAction({ document, action: { type: "groupSelection" } });
    expect(document.groups[0]?.members).toHaveLength(1);
    document = applyAction({
      document,
      action: {
        type: "selectItems",
        sheetId: "B1",
        items: [
          { kind: "device", id: first!.id },
          { kind: "device", id: second!.id },
        ],
      },
    });
    document = applyAction({ document, action: { type: "groupSelection" } });
    expect(document.groups).toHaveLength(1);
    expect(document.groups[0]?.members.map((member) => member.id).sort()).toEqual([first!.id, second!.id].sort());
    document = applyAction({
      document,
      action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: third!.id }] },
    });
    expect(() => applyAction({ document, action: { type: "ungroupSelection" } })).toThrow(/not a Group/);
    document = applyAction({
      document,
      action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: first!.id }] },
    });
    document = applyAction({ document, action: { type: "ungroupSelection" } });
    expect(document.groups).toHaveLength(0);
  });
});

describe("Erase and Delete", () => {
  it("E-click removes a test Shape or a Device", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = applyAction({
      document,
      action: { type: "dropTestShape", sheetId: "B1", xIn: 10, yIn: 10 },
    });
    const sheet = findSheet(document, "B1");
    expect(sheet?.shapes).toHaveLength(1);
    expect(sheet?.shapes[0]?.geom.kind).toBe("rectangle");
    if (sheet?.shapes[0]?.geom.kind === "rectangle") {
      expect(Math.abs(sheet.shapes[0].geom.b.xIn - sheet.shapes[0].geom.a.xIn)).toBeCloseTo(TEST_SHAPE_IN, 8);
    }
    document = applyAction({
      document,
      action: { type: "eraseAt", sheetId: "B1", xIn: 10, yIn: 10 - TEST_SHAPE_IN / 2 },
    });
    expect(findSheet(document, "B1")?.shapes).toHaveLength(0);
    document = applyAction({
      document,
      action: { type: "eraseAt", sheetId: "B1", xIn: 4, yIn: 4 },
    });
    expect(document.devices).toHaveLength(0);
  });

  it("Delete removes the selection and still offers resequence or a gap", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    document = drop(document, "block-c", 12, 4);
    const first = document.devices[0]!;
    document = applyAction({
      document,
      action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: first.id }] },
    });
    const gapped = applyAction({
      document,
      action: { type: "deleteSelection", mode: "gap" },
    });
    expect(gapped.devices.map((device) => device.name)).toEqual(["C-2-02", "C-2-03"]);
    expect(gapped.deviceDeleteMode).toBe("gap");
    const resequenced = applyAction({
      document,
      action: { type: "deleteSelection", mode: "resequence" },
    });
    expect(resequenced.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-02"]);
    expect(resequenced.deviceDeleteMode).toBe("resequence");
  });
});

describe("Resize", () => {
  it("drag-resizes this Device only and leaves new drops on the Block default", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    const first = document.devices[0]!;
    const second = document.devices[1]!;
    expect(first.placement.kind === "placed" && first.placement.widthIn).toBeTruthy();
    const defaultWidth = first.placement.kind === "placed" ? first.placement.widthIn : 0;
    document = applyAction({
      document,
      action: { type: "resizeDevice", deviceId: first.id, widthIn: 2.2, heightIn: 1.6 },
    });
    const resized = document.devices[0]!;
    const other = document.devices[1]!;
    expect(resized.placement).toMatchObject({ kind: "placed", widthIn: 2.2, heightIn: 1.6 });
    expect(other.placement).toMatchObject({ kind: "placed", widthIn: defaultWidth });
    document = drop(document, "block-c", 12, 4);
    const created = document.devices[2]!;
    expect(created.placement).toMatchObject({ kind: "placed", widthIn: defaultWidth });
    expect(document.stencil.blocks.find((block) => block.id === "block-c")?.defaultWidthIn).toBe(12);
    expect(second.id).toBe(other.id);
  });

  it("right-click resizes that Block on this Sheet without moving title block, Notes, or Underlay", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    document = drop(document, "block-d", 12, 4);
    document = placeUnderlay(document);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    const before = findSheet(document, "B1")!;
    const underlay = before.viewport.underlay?.placement;
    document = applyAction({
      document,
      action: { type: "resizeBlockOnSheet", sheetId: "B1", blockId: "block-c", widthIn: 2, heightIn: 2 },
    });
    const after = findSheet(document, "B1")!;
    expect(after.titleBlock).toEqual(before.titleBlock);
    expect(after.notes).toEqual(before.notes);
    expect(after.viewport.underlay?.placement).toEqual(underlay);
    const cameras = placedDevicesOnSheet(document.devices, "B1").filter((device) => device.blockId === "block-c");
    const door = document.devices.find((device) => device.blockId === "block-d");
    expect(cameras.every((device) => device.placement.kind === "placed" && device.placement.widthIn === 2)).toBe(true);
    expect(door?.placement).toMatchObject({ kind: "placed", widthIn: expect.any(Number) });
    expect(door?.placement.kind === "placed" && door.placement.widthIn).not.toBe(2);
  });

  it("resizes everything on this Sheet by ratio without moving chrome", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-d", 8, 4);
    document = placeUnderlay(document);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    const before = findSheet(document, "B1")!;
    const first = document.devices[0]!;
    const width = first.placement.kind === "placed" ? first.placement.widthIn : 0;
    document = applyAction({
      document,
      action: { type: "resizeSheetByRatio", sheetId: "B1", ratio: 2 },
    });
    const after = findSheet(document, "B1")!;
    expect(after.titleBlock).toEqual(before.titleBlock);
    expect(after.notes).toEqual(before.notes);
    expect(after.viewport.underlay?.placement).toEqual(before.viewport.underlay?.placement);
    expect(document.devices[0]?.placement).toMatchObject({ kind: "placed", widthIn: width * 2 });
    expect(() =>
      applyAction({ document, action: { type: "resizeSheetByRatio", sheetId: "B1", ratio: 0 } }),
    ).toThrow(/above 0/);
    expect(() =>
      applyAction({ document, action: { type: "resizeSheetByRatio", sheetId: "B1", ratio: 80 } }),
    ).toThrow(/too large/);
  });
});

describe("Layers", () => {
  it("hides Cameras without renaming C-2-01", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    const device = document.devices[0]!;
    expect(device.name).toBe("C-2-01");
    expect(device.layerId).toBe(LAYER_CAMERAS);
    expect(planLabelOf(device)).toBe("C-2-01");
    document = applyAction({
      document,
      action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_CAMERAS, hidden: true },
    });
    expect(document.devices[0]?.name).toBe("C-2-01");
    // The first camera turned View cones on (Noor-Ul-Iman 7).
    expect(findSheet(document, "B1")?.layerStates).toEqual([
      { layerId: "layer-view-cones", hidden: false, locked: false },
      { layerId: LAYER_CAMERAS, hidden: true, locked: false },
    ]);
    document = applyAction({
      document,
      action: { type: "selectWindow", sheetId: "B1", x0: 0, y0: 0, x1: 20, y1: 20 },
    });
    expect(document.selection.kind).toBe("none");
    document = drop(document, "block-c", 6, 6);
    expect(document.devices[1]?.name).toBe("C-2-02");
    expect(document.devices[1]?.layerId).toBe(LAYER_CAMERAS);
  });

  it("locks a Layer so those items cannot move or resize", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = applyAction({ document: withoutDefaultNotes(document), action: { type: "addNotes", sheetId: "B1" } });
    document = placeUnderlay(document);
    document = applyAction({
      document,
      action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_CAMERAS, locked: true },
    });
    expect(() =>
      applyAction({
        document,
        action: { type: "resizeDevice", deviceId: document.devices[0]!.id, widthIn: 2, heightIn: 2 },
      }),
    ).toThrow(/locked/);
    document = applyAction({
      document,
      action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_NOTES, locked: true },
    });
    expect(() =>
      applyAction({ document, action: { type: "moveNotes", sheetId: "B1", xIn: 10, yIn: 10 } }),
    ).toThrow(/locked/);
    document = applyAction({
      document,
      action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_UNDERLAY, locked: true },
    });
    expect(() =>
      applyAction({ document, action: { type: "nudgeUnderlay", sheetId: "B1", xIn: 1, yIn: 1 } }),
    ).toThrow(/locked/);
  });
});

describe("save and open", () => {
  it("keeps Groups, sizes, and Layer hide/lock in a temp PLT", () => {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    document = applyAction({
      document,
      action: {
        type: "selectItems",
        sheetId: "B1",
        items: document.devices.map((device) => ({ kind: "device" as const, id: device.id })),
      },
    });
    document = applyAction({ document, action: { type: "groupSelection" } });
    document = applyAction({
      document,
      action: { type: "resizeDevice", deviceId: document.devices[0]!.id, widthIn: 2.4, heightIn: 1.8 },
    });
    document = applyAction({
      document,
      action: { type: "setSheetLayerHidden", sheetId: "B1", layerId: LAYER_CAMERAS, hidden: true },
    });
    document = applyAction({
      document,
      action: { type: "setSheetLayerLocked", sheetId: "B1", layerId: LAYER_CAMERAS, locked: true },
    });
    const filePath = savePlot({
      document,
      path: path.join(tempDir(), "Adelphi Select.plt"),
    });
    const opened = openPlot({ path: filePath });
    expect(opened.groups).toHaveLength(1);
    expect(opened.devices[0]?.placement).toMatchObject({ kind: "placed", widthIn: 2.4, heightIn: 1.8 });
    expect(opened.devices[0]?.name).toBe("C-2-01");
    expect(findSheet(opened, "B1")?.layerStates).toEqual([
      { layerId: "layer-view-cones", hidden: false, locked: false },
      { layerId: LAYER_CAMERAS, hidden: true, locked: true },
    ]);
  });
});

describe("the marquee, with modifiers", () => {
  function sheetWithThree() {
    let document = drop(withSheet(), "block-c", 4, 4);
    document = drop(document, "block-c", 8, 4);
    document = drop(document, "block-c", 12, 4);
    const sheet = findSheet(document, "B1")!;
    return { document, sheet, ids: document.devices.map((device) => device.id) };
  }

  function band(input: { x0: number; x1: number }) {
    const { document, sheet, ids } = sheetWithThree();
    return {
      ids,
      run: (extra: { existing?: readonly PickItem[]; modifiers?: MarqueeModifiers; flip?: boolean } = {}) =>
        pickByMarquee({
          sheet,
          devices: document.devices,
          groups: document.groups,
          x0: input.x0,
          y0: 3.2,
          x1: input.x1,
          y1: 4.8,
          ...extra,
        }),
    };
  }

  it("reads a left-to-right drag as a Window and a right-to-left one as a Crossing", () => {
    expect(marqueeMode(2, 9)).toBe("window");
    expect(marqueeMode(9, 2)).toBe("crossing");
    expect(band({ x0: 3.2, x1: 8.8 }).run().mode).toBe("window");
    expect(band({ x0: 8.8, x1: 3.2 }).run().mode).toBe("crossing");
  });

  it("takes only what is wholly inside a Window", () => {
    const window = band({ x0: 3.2, x1: 6 }).run();
    expect(window.items).toHaveLength(1);
  });

  it("takes anything a Crossing touches, even a corner", () => {
    const crossing = band({ x0: 6, x1: 3.2 }).run();
    expect(crossing.items.length).toBeGreaterThanOrEqual(1);
  });

  // Survey's keys, the same in every app (KAL-989): a drag starts a new pick, Shift adds, Alt takes away.
  it("starts a new selection with a plain drag", () => {
    const { ids, run } = band({ x0: 3.2, x1: 4.8 });
    const result = run({ existing: [{ kind: "device", id: ids[2]! }] });
    expect(result.items).toEqual([{ kind: "device", id: ids[0]! }]);
  });

  it("clears the selection with a plain drag that takes nothing", () => {
    const { ids, run } = band({ x0: 5.6, x1: 6.2 });
    expect(run({ existing: [{ kind: "device", id: ids[2]! }] }).items).toEqual([]);
  });

  it("swaps Window and Crossing when Space flips the box", () => {
    const { run } = band({ x0: 3.2, x1: 8 });
    expect(run().items).toHaveLength(1);
    const flipped = run({ flip: true });
    expect(flipped.mode).toBe("crossing");
    expect(flipped.items).toHaveLength(2);
  });

  it("takes away from the selection when he holds Alt", () => {
    const { ids, run } = band({ x0: 3.2, x1: 4.8 });
    const existing: PickItem[] = [
      { kind: "device", id: ids[0]! },
      { kind: "device", id: ids[2]! },
    ];
    const result = run({ existing, modifiers: { altKey: true } });
    expect(result.items).toEqual([{ kind: "device", id: ids[2]! }]);
  });

  it("adds to the selection when he holds Shift", () => {
    const { ids, run } = band({ x0: 3.2, x1: 4.8 });
    const result = run({ existing: [{ kind: "device", id: ids[2]! }], modifiers: { shiftKey: true } });
    expect(result.items).toHaveLength(2);
  });

  it("never lists the same thing twice after a drag", () => {
    const { ids, run } = band({ x0: 3.2, x1: 4.8 });
    const result = run({ existing: [{ kind: "device", id: ids[0]! }], modifiers: { shiftKey: true } });
    expect(result.items).toEqual([{ kind: "device", id: ids[0]! }]);
  });

  it("adds one thing with a Shift-click and takes it away with an Alt-click", () => {
    const a: PickItem = { kind: "shape", id: "a" };
    const b: PickItem = { kind: "shape", id: "b" };
    const click = (existing: PickItem[], item: PickItem, keys: MarqueeModifiers) => clickWithKeys({ existing, item, groups: [], keys });
    expect(click([a], b, { shiftKey: true })).toEqual([a, b]);
    expect(click([a, b], b, { shiftKey: true })).toEqual([a, b]);
    expect(click([a, b], b, { altKey: true })).toEqual([a]);
    expect(click([a], b, {})).toBeNull();
  });

  it("toggles one thing in and back out on a Shift-click", () => {
    const item: PickItem = { kind: "shape", id: "s1" };
    expect(togglePick([], item)).toEqual([item]);
    expect(togglePick([item], item)).toEqual([]);
  });
});

