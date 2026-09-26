import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createProject,
  encodeUnderlayBytes,
  findBlock,
  isIpBlock,
  openPlot,
  planLabelOf,
  placedDevicesOnSheet,
  savePlot,
  unplacedDevices,
  UNSCALED_DROP_IN,
} from "../src/document/index.ts";
import { makePng } from "./underlay-fixtures.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-device-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function projectOnFloor(floor: number) {
  return applyAction({
    document: createProject({ name: "Adelphi Site" }),
    action: { type: "createSheet", section: "B", buildingFloor: floor },
  });
}

function drop(document: ReturnType<typeof createProject>, blockId: string, xIn = 4, yIn = 3) {
  return applyAction({
    document,
    action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn },
  });
}

function blockId(document: ReturnType<typeof createProject>, name: string): string {
  const block = document.stencil.blocks.find((item) => item.name === name);
  if (!block) {
    throw new Error(`Missing Block ${name}`);
  }
  return block.id;
}

describe("default Stencil", () => {
  it("ships C, CR, D, DC, MD, PB, ACP, IC, Switch, and WAP", () => {
    const created = createProject({ name: "Woodland Library" });
    expect(created.stencil.blocks.map((block) => block.name)).toEqual([
      "C",
      "CR",
      "D",
      "DC",
      "MD",
      "PB",
      "ACP",
      "IC",
      "Switch",
      "WAP",
      "Chair",
      "Table",
      "Sofa",
    ]);
  });

  it("marks cameras, intercoms, switches, WAPs, and ACP as IP Categories", () => {
    const created = createProject({ name: "Galaxy" });
    const ip = created.stencil.categories.filter((category) => category.ip).map((category) => category.name);
    const dry = created.stencil.categories.filter((category) => !category.ip).map((category) => category.name);
    expect(ip).toEqual(["Cameras", "ACP", "Intercoms", "Switches", "WAPs"]);
    expect(dry).toEqual(["Doors", "Motions", "Buttons", "Furniture"]);
    for (const name of ["C", "IC", "Switch", "WAP", "ACP"]) {
      expect(isIpBlock(created.stencil, findBlock(created.stencil, blockId(created, name))!)).toBe(true);
    }
    for (const name of ["D", "DC", "MD", "PB", "CR"]) {
      expect(isIpBlock(created.stencil, findBlock(created.stencil, blockId(created, name))!)).toBe(false);
    }
  });

  it("keeps D, DC, and CR in Doors as separate Series", () => {
    const created = createProject({ name: "Rock Center" });
    const doors = created.stencil.categories.find((category) => category.name === "Doors");
    const d = findBlock(created.stencil, blockId(created, "D"));
    const dc = findBlock(created.stencil, blockId(created, "DC"));
    const cr = findBlock(created.stencil, blockId(created, "CR"));
    expect(doors?.seriesIds).toEqual(["series-d", "series-dc", "series-cr"]);
    expect(d?.categoryId).toBe("doors");
    expect(dc?.categoryId).toBe("doors");
    expect(cr?.categoryId).toBe("doors");
    expect(new Set([d?.seriesId, dc?.seriesId, cr?.seriesId]).size).toBe(3);
  });
});

describe("drop Device", () => {
  it("tags a camera on floor 2 as C-2-01 and labels only that name", () => {
    const dropped = drop(projectOnFloor(2), "block-c");
    const device = dropped.devices[0];
    expect(device?.name).toBe("C-2-01");
    expect(planLabelOf(device!)).toBe("C-2-01");
    expect(device?.placement).toMatchObject({ kind: "placed", sheetId: "B1", xIn: 4, yIn: 3 });
    expect(device?.cable).toBeNull();
    expect(device?.typical).toBeNull();
  });

  it("sequences a second camera as C-2-02", () => {
    const first = drop(projectOnFloor(2), "block-c", 4, 3);
    const second = drop(first, "block-c", 6, 3);
    expect(second.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-02"]);
  });

  it("numbers floor 1 and floor 2 cameras on their own floors", () => {
    let document = applyAction({
      document: createProject({ name: "Two Floors" }),
      action: { type: "createSheet", section: "B", buildingFloor: 1 },
    });
    document = applyAction({
      document,
      action: { type: "createSheet", section: "B", buildingFloor: 2 },
    });
    document = applyAction({
      document,
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 },
    });
    document = applyAction({
      document,
      action: { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 3, yIn: 3 },
    });
    expect(document.devices.map((device) => device.name)).toEqual(["C-1-01", "C-2-01"]);
  });

  it("lets D, DC, and CR keep their own Series on the same floor", () => {
    let document = projectOnFloor(2);
    document = drop(document, "block-d", 2, 2);
    document = drop(document, "block-dc", 3, 2);
    document = drop(document, "block-cr", 4, 2);
    expect(document.devices.map((device) => device.name)).toEqual(["D-2-01", "DC-2-01", "CR-2-01"]);
  });

  it("lets many Blocks share one Series", () => {
    const created = createProject({ name: "Shared Series" });
    let document = applyAction({
      document: {
        ...created,
        stencil: {
          ...created.stencil,
          blocks: created.stencil.blocks.map((block) =>
            block.id === "block-dc" ? { ...block, seriesId: "series-d" } : block,
          ),
        },
      },
      action: { type: "createSheet", section: "B", buildingFloor: 1 },
    });
    document = drop(document, "block-d", 2, 2);
    document = drop(document, "block-dc", 3, 2);
    expect(document.devices.map((device) => device.name)).toEqual(["D-1-01", "D-1-02"]);
  });

  it("rejects a drop off the Viewport", () => {
    const document = projectOnFloor(1);
    expect(() =>
      applyAction({
        document,
        action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: -1, yIn: 2 },
      }),
    ).toThrow(/Viewport/);
    expect(() =>
      applyAction({
        document,
        action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 40, yIn: 2 },
      }),
    ).toThrow(/Viewport/);
  });

  it("uses Block default times Drawing Scale on the first drop", () => {
    let document = projectOnFloor(1);
    document = applyAction({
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
    document = applyAction({
      document,
      action: {
        type: "calibrateDrawingScale",
        sheetId: "B1",
        a: { xIn: 1, yIn: 1 },
        b: { xIn: 2, yIn: 1 },
        length: "1'",
        apply: { kind: "thisPage" },
      },
    });
    const scaled = drop(document, "block-c", 5, 4);
    const placed = scaled.devices[0]?.placement;
    expect(placed?.kind).toBe("placed");
    if (placed?.kind === "placed") {
      expect(placed.widthIn).toBeCloseTo(1, 5);
      expect(placed.heightIn).toBeCloseTo(1, 5);
      expect(placed.widthIn).not.toBe(UNSCALED_DROP_IN);
    }
  });
});

describe("Unplaced Device", () => {
  it("creates a switch with no Viewport location", () => {
    const document = applyAction({
      document: createProject({ name: "IDF Closet" }),
      action: { type: "createUnplacedDevice", blockId: "block-sw", buildingFloor: 1 },
    });
    expect(document.devices).toHaveLength(1);
    expect(document.devices[0]?.name).toBe("SW-1-01");
    expect(document.devices[0]?.placement).toEqual({ kind: "unplaced" });
    expect(unplacedDevices(document.devices)).toHaveLength(1);
    expect(placedDevicesOnSheet(document.devices, "B1")).toHaveLength(0);
  });
});

describe("delete Device", () => {
  it("asks through the action: resequence or leave a gap, and remembers the choice", () => {
    let document = projectOnFloor(2);
    document = drop(document, "block-c", 2, 2);
    document = drop(document, "block-c", 3, 2);
    document = drop(document, "block-c", 4, 2);
    const middle = document.devices[1];
    if (!middle) {
      throw new Error("Need three cameras");
    }

    const gapped = applyAction({
      document,
      action: { type: "deleteDevice", deviceId: middle.id, mode: "gap" },
    });
    expect(gapped.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-03"]);
    expect(gapped.deviceDeleteMode).toBe("gap");

    const afterGap = drop(gapped, "block-c", 5, 2);
    expect(afterGap.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-03", "C-2-04"]);

    const remembered = applyAction({
      document: afterGap,
      action: { type: "deleteDevice", deviceId: afterGap.devices[1]!.id },
    });
    expect(remembered.deviceDeleteMode).toBe("gap");
    expect(remembered.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-04"]);

    const resequenced = applyAction({
      document,
      action: { type: "deleteDevice", deviceId: middle.id, mode: "resequence" },
    });
    expect(resequenced.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-02"]);
    expect(resequenced.deviceDeleteMode).toBe("resequence");
    expect(resequenced.devices[1]?.sequence).toBe(2);
  });

  it("deletes the last Device without inventing a tag", () => {
    let document = drop(projectOnFloor(1), "block-c");
    document = applyAction({
      document,
      action: { type: "deleteDevice", deviceId: document.devices[0]!.id, mode: "resequence" },
    });
    expect(document.devices).toEqual([]);
  });
});

describe("save and open Devices", () => {
  it("keeps the Device and tag after save and open", () => {
    const folder = tempDir();
    let document = drop(projectOnFloor(2), "block-c", 8, 6);
    document = applyAction({
      document,
      action: { type: "createUnplacedDevice", blockId: "block-wap", buildingFloor: 2 },
    });
    const filePath = savePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
    });
    const opened = openPlot({ path: filePath });
    expect(opened.devices.map((device) => device.name)).toEqual(["C-2-01", "WAP-2-01"]);
    expect(opened.devices[0]?.placement).toMatchObject({ kind: "placed", sheetId: "B1", xIn: 8, yIn: 6 });
    expect(opened.devices[1]?.placement).toEqual({ kind: "unplaced" });
    expect(opened.devices[0]?.cable).toBeNull();
    expect(opened.devices[0]?.typical).toBeNull();
    expect(opened.sections[1]?.sheets[0]?.buildingFloor).toBe(2);
  });
});
