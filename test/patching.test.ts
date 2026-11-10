import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  buildPatchingScheduleOn,
  createProject,
  findSheet,
  ipDevicesOf,
  isPatchingSheet,
  openPlot,
  parsePatchingTsv,
  parsePatchingXlsx,
  patchingRowsOf,
  patchingSheetSizes,
  patchingXlsxPathFor,
  placedDevicesOnSheet,
  PatchingClashError,
  preparePlotForSave,
  savePlot,
  serializePatchingXlsx,
} from "../src/document/index.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { applyPatchingExcelOn } from "../src/document/patching.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-patching-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function withSheet(floor = 2) {
  return applyAction({
    document: noAutoSchedules(createProject({ name: "Adelphi Site" })),
    action: { type: "createSheet", section: "B", buildingFloor: floor },
  });
}

function drop(
  document: ReturnType<typeof createProject>,
  blockId: string,
  xIn = 4,
  yIn = 3,
  sheetId = "B1",
) {
  return applyAction({
    document,
    action: { type: "dropDevice", sheetId, blockId, xIn, yIn },
  });
}

function patchRow(tag: string, extra: Partial<{
  description: string;
  location: string;
  switch: string;
  switchPort: string;
  patchPanelPort: string;
  vlan: string;
  ip: string;
  subnetMask: string;
  gateway: string;
  mac: string;
}> = {}) {
  return {
    tag,
    description: extra.description ?? "",
    location: extra.location ?? "",
    switch: extra.switch ?? "",
    switchPort: extra.switchPort ?? "",
    patchPanelPort: extra.patchPanelPort ?? "",
    vlan: extra.vlan ?? "",
    ip: extra.ip ?? "",
    subnetMask: extra.subnetMask ?? "",
    gateway: extra.gateway ?? "",
    mac: extra.mac ?? "",
  };
}

describe("Patching Schedule membership", () => {
  it("shows cameras, ACP, and an Unplaced switch, and hides door, contact, motion, and push button", () => {
    let document = withSheet();
    document = drop(document, "block-c", 4, 3);
    document = drop(document, "block-acp", 6, 3);
    document = drop(document, "block-d", 8, 3);
    document = drop(document, "block-dc", 10, 3);
    document = drop(document, "block-md", 12, 3);
    document = drop(document, "block-pb", 14, 3);
    document = applyAction({
      document,
      action: { type: "createUnplacedDevice", blockId: "block-sw", buildingFloor: 2 },
    });

    document = applyAction({ document, action: { type: "openSchedule", kind: "patching" } });
    expect(document.scheduleView).toBe("patching");
    expect(patchingRowsOf(document).map((row) => row.tag)).toEqual(["ACP-2-01", "C-2-01", "SW-2-01"]);
    expect(patchingRowsOf(document).find((row) => row.tag === "SW-2-01")?.unplaced).toBe(true);
    expect(patchingRowsOf(document).some((row) => row.tag.startsWith("D-") || row.tag.startsWith("DC-") || row.tag.startsWith("MD-") || row.tag.startsWith("PB-"))).toBe(false);
    expect(ipDevicesOf(document)).toHaveLength(3);
    // Looking at the schedule never adds a Sheet; Put on Sheets does.
    expect(document.sections.flatMap((section) => section.sheets).some((sheet) => isPatchingSheet(sheet))).toBe(false);
    // (A short one rides G's Schedules Sheet, patching-ride.test.ts: this job gives it its own.)
    document = applyAction({ document, action: { type: "setScheduleAlone", kind: "patching", alone: true } });
    document = applyAction({ document, action: { type: "buildPatchingSchedule" } });
    expect(document.sections.find((section) => section.letter === "D")?.title).toBe("Schedules");
    expect(document.sections.find((section) => section.letter === "D")?.sheets.some((sheet) => isPatchingSheet(sheet))).toBe(true);
  });

  it("keeps Camera and Door Schedules honest: a door stays off Camera Schedule and off Patching", () => {
    let document = drop(withSheet(), "block-d");
    document = drop(document, "block-c", 6, 3);
    expect(patchingRowsOf(document).map((row) => row.tag)).toEqual(["C-2-01"]);
    document = applyAction({ document, action: { type: "openSchedule", kind: "camera" } });
    expect(document.devices.filter((device) => device.name.startsWith("D-"))).toHaveLength(1);
  });
});

describe("Patching columns and Excel", () => {
  it("writes the locked RCH slice and no forbidden columns", () => {
    let document = drop(withSheet(), "block-c");
    const camera = document.devices[0]!;
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: camera.id, field: "ip", value: "10.10.8.21" },
    });
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: camera.id, field: "gateway", value: "10.10.8.1" },
    });
    const tsv = parsePatchingTsv(
      [
        "Tag\tDescription\tLocation\tSwitch\tSwitch port\tPatch-panel port\tVLAN\tIP\tSubnet mask\tGateway\tMAC",
        "C-2-01\tLobby\tB1\tSW-2-01\t12\tA4\t40\t10.10.8.21\t255.255.255.0\t10.10.8.1\tAA:BB",
      ].join("\n"),
    );
    expect(tsv[0]).toMatchObject({
      tag: "C-2-01",
      description: "Lobby",
      switch: "SW-2-01",
      switchPort: "12",
      patchPanelPort: "A4",
      vlan: "40",
      ip: "10.10.8.21",
      subnetMask: "255.255.255.0",
      gateway: "10.10.8.1",
      mac: "AA:BB",
    });
    expect(() =>
      parsePatchingTsv("Tag\tPassword\nC-2-01\tsecret"),
    ).toThrow(/passwords, licenses, BACnet or servers/);
  });

  it("saves a patching workbook next to the .plt in a temp job folder", async () => {
    const folder = tempDir();
    let document = drop(withSheet(), "block-c", 5, 4);
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: document.devices[0]!.id, field: "vlan", value: "40" },
    });
    const filePath = savePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
    });
    const xlsxPath = patchingXlsxPathFor(filePath);
    expect(existsSync(xlsxPath)).toBe(true);
    const rows = await parsePatchingXlsx(readFileSync(xlsxPath));
    expect(rows[0]).toMatchObject({ tag: "C-2-01", location: "", vlan: "40" });
  });

  it("applies Excel by tag without moving a Device on the plan", () => {
    let document = drop(withSheet(), "block-c", 7, 5);
    const placed = document.devices[0];
    if (!placed || placed.placement.kind !== "placed") {
      throw new Error("Need a placed camera");
    }
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    const applied = applyAction({
      document,
      action: {
        type: "applyPatchingExcel",
        rows: [patchRow("C-2-01", { description: "Vestibule", location: "B9", ip: "10.1.1.8", gateway: "10.1.1.1" })],
      },
    });
    const device = applied.devices[0];
    expect(device?.description).toBe("Vestibule");
    expect(device?.patch.ip).toBe("10.1.1.8");
    expect(device?.patch.gateway).toBe("10.1.1.1");
    expect(device?.placement).toEqual(placed.placement);
    expect(placedDevicesOnSheet(applied.devices, "B1")).toHaveLength(1);
    expect(placedDevicesOnSheet(applied.devices, "B9")).toHaveLength(0);
  });

  it("leaves existing Devices alone when the workbook is short", () => {
    let document = drop(withSheet(), "block-c", 3, 3);
    document = drop(document, "block-acp", 6, 3);
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: document.devices[1]!.id, field: "ip", value: "10.0.0.2" },
    });
    const applied = applyAction({
      document,
      action: {
        type: "applyPatchingExcel",
        rows: [patchRow("C-2-01", { description: "Only this row" })],
      },
    });
    expect(applied.devices.map((device) => device.name)).toEqual(["C-2-01", "ACP-2-01"]);
    expect(applied.devices[0]?.description).toBe("Only this row");
    expect(applied.devices[1]?.patch.ip).toBe("10.0.0.2");
  });
});

describe("Patching Survey disagreement", () => {
  it("asks keep-mine or take-Excel when the same patch field changed on both sides", () => {
    let document = drop(withSheet(), "block-c");
    const id = document.devices[0]!.id;
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: id, field: "ip", value: "10.0.0.8" },
    });
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: id, field: "ip", value: "10.0.0.9" },
    });
    expect(() =>
      applyAction({
        document,
        action: { type: "applyPatchingExcel", rows: [patchRow("C-2-01", { ip: "10.0.0.10" })] },
      }),
    ).toThrow(PatchingClashError);

    const kept = applyAction({
      document,
      action: {
        type: "applyPatchingExcel",
        rows: [patchRow("C-2-01", { ip: "10.0.0.10" })],
        resolutions: [{ tag: "C-2-01", field: "ip", choice: "keep-mine" }],
      },
    });
    expect(kept.devices[0]?.patch.ip).toBe("10.0.0.9");

    const taken = applyAction({
      document,
      action: {
        type: "applyPatchingExcel",
        rows: [patchRow("C-2-01", { ip: "10.0.0.10" })],
        resolutions: [{ tag: "C-2-01", field: "ip", choice: "take-excel" }],
      },
    });
    expect(taken.devices[0]?.patch.ip).toBe("10.0.0.10");
  });

  it("does not refresh the Survey copy on save, so a later Excel edit still clashes", () => {
    let document = drop(withSheet(), "block-c");
    const id = document.devices[0]!.id;
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: id, field: "ip", value: "10.0.0.8" },
    });
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: id, field: "ip", value: "10.0.0.9" },
    });
    const copies = document.scheduleCopies.patching;
    expect(preparePlotForSave(document).scheduleCopies.patching).toEqual(copies);

    const folder = tempDir();
    const filePath = savePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
    });
    const opened = openPlot({ path: filePath });
    expect(opened.scheduleCopies.patching).toEqual(copies);
    expect(() =>
      applyAction({
        document: opened,
        action: { type: "applyPatchingExcel", rows: [patchRow("C-2-01", { ip: "10.0.0.10" })] },
      }),
    ).toThrow(PatchingClashError);
  });

  it("honors keep-mine even if a later save refreshed the copy baseline", () => {
    let document = drop(withSheet(), "block-c");
    const id = document.devices[0]!.id;
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: id, field: "ip", value: "10.0.0.8" },
    });
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: id, field: "ip", value: "10.0.0.9" },
    });
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    const kept = applyAction({
      document,
      action: {
        type: "applyPatchingExcel",
        rows: [patchRow("C-2-01", { ip: "10.0.0.10" })],
        resolutions: [{ tag: "C-2-01", field: "ip", choice: "keep-mine" }],
      },
    });
    expect(kept.devices[0]?.patch.ip).toBe("10.0.0.9");
  });
});

describe("Patching Sheets and leftover pages", () => {
  it("fills an Arch D sheet (27 lines) before it breaks and tightens a few leftovers", () => {
    expect(patchingSheetSizes(0)).toEqual([0]);
    expect(patchingSheetSizes(27)).toEqual([27]);
    expect(patchingSheetSizes(28)).toEqual([28]);
    expect(patchingSheetSizes(31)).toEqual([31]);
    expect(patchingSheetSizes(32)).toEqual([27, 5]);
    expect(patchingSheetSizes(54)).toEqual([27, 27]);
    expect(patchingSheetSizes(55)).toEqual([27, 28]);

    let document = withSheet();
    for (let i = 0; i < 22; i += 1) {
      document = drop(document, "block-c", 3 + (i % 8), 3 + Math.floor(i / 8));
    }
    document = applyAction({ document, action: { type: "buildPatchingSchedule" } });
    const sheets = document.sections.find((section) => section.letter === "D")?.sheets.filter(isPatchingSheet) ?? [];
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.kind).toBe("schedule");
    expect(sheets[0]?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
  });

  it("keeps title block, notes, shapes, and floor on a Patching Sheet after a field edit", () => {
    let document = drop(withSheet(), "block-c");
    document = applyAction({ document, action: { type: "buildPatchingSchedule" } });
    document = applyAction({
      document,
      action: { type: "editTitleBlockField", sheetId: "D1", edit: { field: "drawingTitle", value: "Job Patching" } },
    });
    document = applyAction({ document, action: { type: "addNotes", sheetId: "D1" } });
    document = applyAction({
      document,
      action: { type: "drawRectangle", sheetId: "D1", a: { xIn: 2, yIn: 2 }, b: { xIn: 4, yIn: 3 } },
    });
    document = applyAction({
      document,
      action: { type: "setSheetBuildingFloor", sheetId: "D1", buildingFloor: 3 },
    });
    const before = findSheet(document, "D1");
    document = applyAction({
      document,
      action: { type: "editPatchingField", deviceId: document.devices[0]!.id, field: "ip", value: "10.0.0.1" },
    });
    const after = findSheet(document, "D1");
    expect(after?.titleBlock.drawingTitle).toBe("Job Patching");
    expect(after?.notes).toEqual(before?.notes);
    expect(after?.shapes).toEqual(before?.shapes);
    expect(after?.buildingFloor).toBe(3);
  });

  it("does not treat an authored schedule Sheet as a Patching Sheet", () => {
    const document = withSheet();
    const plan = findSheet(document, "B1");
    if (!plan) {
      throw new Error("Need Sheet B1");
    }
    const authored = { ...plan, id: "D1", kind: "schedule" as const, name: "Door Schedule" };
    expect(isPatchingSheet(authored)).toBe(false);
    expect(isPatchingSheet({ ...authored, id: "PS1" })).toBe(true);

    const sections = document.sections.map((section) =>
      section.letter === "D" ? { ...section, sheets: [authored] } : section,
    );
    const next = buildPatchingScheduleOn({
      sections,
      devices: document.devices,
      stencil: document.stencil,
      projectName: document.project.name,
    });
    expect(next.find((section) => section.letter === "D")?.sheets.some((sheet) => sheet.id === "D1")).toBe(true);
    expect(next.find((section) => section.letter === "B")?.sheets).toEqual(document.sections.find((section) => section.letter === "B")?.sheets);
  });

  it("keeps Patching Sheets and Excel after save and open", async () => {
    const folder = tempDir();
    let document = drop(withSheet(), "block-acp");
    document = applyAction({
      document,
      action: { type: "createUnplacedDevice", blockId: "block-wap", buildingFloor: 2 },
    });
    document = applyAction({ document, action: { type: "openSchedule", kind: "patching" } });
    const filePath = savePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
    });
    const opened = openPlot({ path: filePath });
    expect(opened.scheduleView).toBe("patching");
    expect(patchingRowsOf(opened).map((row) => row.tag)).toEqual(["ACP-2-01", "WAP-2-01"]);
    expect(opened.devices.find((device) => device.name === "WAP-2-01")?.placement).toEqual({ kind: "unplaced" });
    expect((await parsePatchingXlsx(readFileSync(patchingXlsxPathFor(filePath)))).map((row) => row.tag)).toEqual([
      "ACP-2-01",
      "WAP-2-01",
    ]);
  });
});

describe("Patching edge cases", () => {
  it("shows an empty Patching Schedule for zero IP Devices and for a door-only Project", () => {
    const empty = applyAction({
      document: withSheet(),
      action: { type: "openSchedule", kind: "patching" },
    });
    expect(patchingRowsOf(empty)).toEqual([]);
    expect(empty.sections.find((section) => section.letter === "D")?.sheets.filter(isPatchingSheet) ?? []).toHaveLength(0);
    const built = applyAction({ document: empty, action: { type: "buildPatchingSchedule" } });
    expect(built.sections.find((section) => section.letter === "D")?.sheets.filter(isPatchingSheet)).toHaveLength(1);

    const doorsOnly = applyAction({
      document: drop(withSheet(), "block-d"),
      action: { type: "openSchedule", kind: "patching" },
    });
    expect(patchingRowsOf(doorsOnly)).toEqual([]);
  });

  it("applies what matches, adds a known prefix as Unplaced, and lists the rest (workflow audit 4)", () => {
    let document = drop(withSheet(), "block-c");
    document = drop(document, "block-d", 8, 3);
    document = applyAction({ document, action: { type: "exportSchedule", kind: "patching" } });
    const rows = [
      patchRow("C-2-01", { mac: "00:11:22:33:44:55", description: "Lobby", location: "Lobby 101" }),
      patchRow("SW-1-01", { description: "Core switch", ip: "10.0.0.2" }),
      patchRow("ZZ-1-01", { ip: "10.0.0.9" }),
      patchRow("D-2-01", { ip: "10.0.0.3" }),
      patchRow("C-2-01", { mac: "dup" }),
    ];
    const result = applyPatchingExcelOn({ document, rows });
    expect(result.report.updated).toEqual(["C-2-01"]);
    expect(result.report.added).toEqual([{ tag: "SW-1-01", block: "Switch" }]);
    expect(result.report.skipped.map((row) => [row.tag, row.reason])).toEqual([
      ["C-2-01", "duplicate"],
      ["ZZ-1-01", "unknown-block"],
      ["D-2-01", "wrong-kind"],
    ]);
    const applied = applyAction({ document, action: { type: "applyPatchingExcel", rows } });
    const camera = applied.devices.find((device) => device.name === "C-2-01")!;
    expect(camera.patch.mac).toBe("00:11:22:33:44:55");
    expect(camera.fields?.location).toBe("Lobby 101");
    const sw = applied.devices.find((device) => device.name === "SW-1-01")!;
    expect(sw.placement.kind).toBe("unplaced");
    expect(sw.patch.ip).toBe("10.0.0.2");
    expect(applied.devices.some((device) => device.name === "ZZ-1-01")).toBe(false);
    // The review step picks a Block for the row Plot could not place.
    const picked = applyAction({ document: applied, action: { type: "applyPatchingExcel", rows: [rows[2]!], blocks: { "ZZ-1-01": "block-wap" } } });
    expect(picked.devices.find((device) => device.name === "ZZ-1-01")?.blockId).toBe("block-wap");
    document = applyAction({ document, action: { type: "buildPatchingSchedule" } });
    expect(() =>
      applyAction({
        document,
        action: { type: "dropDevice", sheetId: "D1", blockId: "block-c", xIn: 4, yIn: 3 },
      }),
    ).toThrow(/D01 is not a floor plan/);
  });

  it("reads an empty worksheet as no rows", async () => {
    const bytes = writeXlsxSheet({
      sheetName: "Patching Schedule",
      rows: [["Tag", "Description", "Location", "Switch", "Switch port", "Patch-panel port", "VLAN", "IP", "Subnet mask", "Gateway", "MAC"]],
    });
    expect(await parsePatchingXlsx(bytes)).toEqual([]);
  });
});
