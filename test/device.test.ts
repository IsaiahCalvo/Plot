import { DEFAULT_SYMBOL_SIZE_IN, MIN_TAG_PT } from "../src/document/device.ts";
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
  parsePlot,
  serializePlot,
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
  it("ships C, CR, D, DC, MD, PB, ACP, IC, Switch, WAP, furniture, the paging SPK, AMP and PA, and LENS", () => {
    const created = createProject({ name: "Woodland Library" });
    expect(created.stencil.blocks.map((block) => block.name)).toEqual([
      // EDC mostly installs Verkada: its cameras lead (first-use ruling 2026-10-03).
      ...["CD43", "CD53", "CD63", "CD43-E", "CD52-E", "CD53-E", "CD63-E", "CM42", "CM41-E", "CB53-E", "CB52-E", "CB62-E", "CB62-TE", "CB63-E", "CH52-E", "CH53-E", "CH63-E", "CY53-E", "CY63-E", "CP63-E", "CP52-E", "CF83-E", "CR63-E"].map((model) => `Verkada ${model}`),
      // The i-PRO camera line (ClickUp rebuilds, 2026-11-03).
      ...["WV-S22500-F3L", "WV-S22500-V3L", "WV-S25500-V3LN", "WV-S35402-F2L", "WV-S4556L", "WV-S15500-V3LN", "WV-S4176A", "WV-S8543", "WV-S8544L", "WV-S4576L", "WV-U31401-F2L", "WV-U2540LA", "WV-U85402-V2L", "WV-U65301-Z1", "WV-S1536LA", "WV-U22750-F3L", "WV-S66700-Z3", "WV-X15302-Z1L", "WV-S2236LA", "WV-S2536LNA", "WV-S4556LA", "WV-X66700-Z3S", "WV-S4576LA", "WV-S32402-F2L"].map((model) => `i-PRO ${model}`),
      // Hanwha cameras (jobs 79, 80).
      ...["XND-C6083RV", "QNV-C8011R", "QNV-C9011R", "QNV-6082R1", "QNV-C8083R", "QNF-C9010", "PNM-7000VD"].map((model) => `Hanwha ${model}`),
      // The generic fisheye and bullet (job 165 gap 2).
      "Fisheye camera",
      "Bullet camera",
      "C",
      // An existing camera put in by others (job 151 gap 3).
      "Existing camera (by others)",
      "CR",
      // The wireless lock gateway (jobs 79, 80).
      "GW",
      "D",
      "DC",
      "MD",
      "PB",
      "ACP",
      "IC",
      "Switch",
      "WAP",
      "Data outlet",
      "Chair",
      "Table",
      "Sofa",
      "SPK",
      "HRN",
      "IPS",
      "AMP",
      "PA",
      // The paging desk mic Block (Bogen NQ-ZPMS-G2, blind test set 10 job 03; KAL-612 fix 164); owner OK 2026-12-02.
      "PH",
      "LENS IP",
      "LENS-2",
      "LENS-3",
      "WR",
      "WHN",
      "SPC",
      "ANT",
      "EXP",
      "LDB",
      "LDS",
      "ST-E",
      "ST-I",
      "BB (2 Buttons)",
      "BB (4 Buttons)",
      "RSS",
      "ATS",
      "CW",
      "CWG",
      "CWD",
      "DW",
      "CL",
      "CP",
      "CPD",
      "MC",
      "RPT",
      "CB",
      // The Verkada intrusion alarm (Davion, 2026-11-02).
      "BP",
      "BE",
      "KP",
      "MS",
      "SS",
      "DPC",
      "WH",
      "DB",
      "WDS",
      // Desk and viewing stations (Davion gap 7).
      "DS",
      "VS",
      // The solar power and LTE unit on a camera pole (Camden gap 1).
      "SOL",
      // A point-to-point radio pair (Perth Amboy Marina, hub job 79).
      "PTP",
      // A Verkada SV25 vape and air quality sensor (hub job 76).
      "SV",
    ]);
  });

  it("marks cameras, intercoms, switches, WAPs, and ACP as IP Categories", () => {
    const created = createProject({ name: "Galaxy" });
    const ip = created.stencil.categories.filter((category) => category.ip).map((category) => category.name);
    const dry = created.stencil.categories.filter((category) => !category.ip).map((category) => category.name);
    expect(ip).toEqual(["Cameras", "ACP", "Intercoms", "Switches", "WAPs", "LENS IP", "Clocks IP", "Intrusion IP", "Viewing stations", "Solar power", "Point-to-point radios", "Sensors"]);
    expect(dry).toEqual(["Doors", "Motions", "Buttons", "Data outlets", "Furniture", "Paging", "LENS", "Clocks", "Intrusion", "Desk stations"]);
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
    expect(doors?.seriesIds).toEqual(["series-d", "series-dc", "series-cr", "series-gw"]);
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

  it("takes a drop past the Viewport's own box (an endless canvas), and refuses only a typed slip far off it", () => {
    const document = projectOnFloor(1);
    for (const xIn of [-1, 40]) {
      const dropped = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn, yIn: 2 } });
      expect(dropped.devices.at(-1)!.placement).toMatchObject({ kind: "placed", xIn, yIn: 2 });
    }
    expect(() => applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 999, yIn: 2 } })).toThrow(/Viewport/);
    expect(() => applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 2, yIn: -600 } })).toThrow(/Viewport/);
  });

  it("keeps a symbol one paper size whatever the Drawing Scale", () => {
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
      // A symbol is annotation: the same size on paper whatever the Drawing Scale.
      expect(placed.widthIn).toBeCloseTo(DEFAULT_SYMBOL_SIZE_IN, 9);
      expect(placed.heightIn).toBeCloseTo(DEFAULT_SYMBOL_SIZE_IN, 9);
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

describe("Annotative symbols (critique 3, findings 1 and 2)", () => {
  const twoSheets = () => {
    let document = createProject({ name: "Scales" });
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
    return document;
  };
  const sizeOf = (document: ReturnType<typeof createProject>, index: number) =>
    document.devices[index]!.placement as { widthIn: number; heightIn: number };

  it("drops the same paper size on every Sheet and follows the Project size", () => {
    let document = twoSheets();
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B2", blockId: "block-c", xIn: 4, yIn: 4 } });
    expect(sizeOf(document, 0).widthIn).toBe(sizeOf(document, 1).widthIn);
    document = applyAction({ document, action: { type: "setSymbolStyle", symbolSizeIn: 0.375 } });
    expect(sizeOf(document, 0).widthIn).toBeCloseTo(0.375, 9);
    expect(sizeOf(document, 1).heightIn).toBeCloseTo(0.375, 9);
  });

  it("keeps a hand-sized Device through a Project size change until he gives it back", () => {
    let document = twoSheets();
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
    const id = document.devices[0]!.id;
    document = applyAction({ document, action: { type: "resizeDevice", deviceId: id, widthIn: 0.6, heightIn: 0.6 } });
    document = applyAction({ document, action: { type: "setSymbolStyle", symbolSizeIn: 0.3 } });
    expect(sizeOf(document, 0).widthIn).toBeCloseTo(0.6, 9);
    const reopened = parsePlot(serializePlot(document));
    expect(sizeOf(reopened, 0).widthIn).toBeCloseTo(0.6, 9);
    document = applyAction({ document, action: { type: "useProjectSymbolSize", deviceIds: [id] } });
    expect(sizeOf(document, 0).widthIn).toBeCloseTo(0.3, 9);
  });

  it("a corner drag that holds the far corner moves the center with the size, in one action", () => {
    let document = twoSheets();
    document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
    const id = document.devices[0]!.id;
    document = applyAction({ document, action: { type: "resizeDevice", deviceId: id, widthIn: 0.6, heightIn: 0.6, xIn: 4.1, yIn: 4.2 } });
    const placed = document.devices[0]!.placement as { xIn: number; yIn: number; widthIn: number };
    expect(placed.xIn).toBeCloseTo(4.1, 9);
    expect(placed.yIn).toBeCloseTo(4.2, 9);
    expect(placed.widthIn).toBeCloseTo(0.6, 9);
  });

  it("refuses a tag under 4.5 pt on 11x17, and a PLT from before takes the floor", () => {
    const document = twoSheets();
    expect(() => applyAction({ document, action: { type: "setSymbolStyle", tagSizePt: 6 } })).toThrow(/4\.5 pt on 11x17/);
    const dropped = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 4, yIn: 4 } });
    const legacy = JSON.parse(serializePlot(dropped));
    delete legacy.symbolSizeIn;
    delete legacy.tagSizePt;
    legacy.devices[0].placement.widthIn = 0.11;
    legacy.devices[0].placement.heightIn = 0.11;
    const reopened = parsePlot(JSON.stringify(legacy));
    expect(sizeOf(reopened, 0).widthIn).toBeCloseTo(DEFAULT_SYMBOL_SIZE_IN, 9);
    expect(reopened.tagSizePt).toBe(MIN_TAG_PT);
    // A job saved at the old 9 pt opens at the floor too.
    legacy.tagSizePt = 9;
    expect(parsePlot(JSON.stringify(legacy)).tagSizePt).toBe(MIN_TAG_PT);
  });
});
