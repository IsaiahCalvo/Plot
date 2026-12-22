import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createProject,
  devicesOnSchedule,
  openPlot,
  parseScheduleTsv,
  parseScheduleXlsx,
  placedDevicesOnSheet,
  ScheduleClashError,
  savePlot,
  scheduleRowsOf,
  serializeScheduleTsv,
  serializeScheduleXlsx,
  unplacedDevices,
} from "../src/document/index.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { applyScheduleExcelOn } from "../src/document/schedule.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-schedule-"));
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
    document: createProject({ name: "Adelphi Site" }),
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

function describeDevice(document: ReturnType<typeof createProject>, deviceId: string, value: string) {
  return applyAction({
    document,
    action: { type: "editScheduleField", deviceId, field: "description", value },
  });
}

describe("Camera and Door Schedules", () => {
  it("shows camera Devices on Camera Schedule and door Devices on Door Schedule, one row each", () => {
    let document = withSheet();
    document = drop(document, "block-c", 4, 3);
    document = drop(document, "block-d", 6, 3);
    document = drop(document, "block-cr", 8, 3);
    document = applyAction({
      document,
      action: { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 2 },
    });

    document = applyAction({ document, action: { type: "openSchedule", kind: "camera" } });
    expect(document.scheduleView).toBe("camera");
    expect(scheduleRowsOf(document, "camera").map((row) => row.tag)).toEqual(["C-2-01", "C-2-02"]);
    expect(scheduleRowsOf(document, "camera").every((row) => row.type === "C")).toBe(true);
    expect(devicesOnSchedule(document, "camera")).toHaveLength(2);

    document = applyAction({ document, action: { type: "openSchedule", kind: "door" } });
    expect(scheduleRowsOf(document, "door").map((row) => row.tag)).toEqual(["D-2-01", "CR-2-01"]);
    expect(scheduleRowsOf(document, "door").map((row) => row.type)).toEqual(["D", "CR"]);
    expect(scheduleRowsOf(document, "camera").some((row) => row.tag.startsWith("D-"))).toBe(false);
  });
});

describe("Excel both ways", () => {
  it("round-trips .xlsx and TSV by tag without moving a Device on the plan", async () => {
    const folder = tempDir();
    let document = drop(withSheet(), "block-c", 5, 4);
    const placed = document.devices[0];
    if (!placed || placed.placement.kind !== "placed") {
      throw new Error("Need a placed camera");
    }
    document = describeDevice(document, placed.id, "Lobby");
    document = applyAction({ document, action: { type: "exportSchedule", kind: "camera" } });

    const tsv = serializeScheduleTsv(document, "camera");
    const xlsx = serializeScheduleXlsx(document, "camera");
    writeFileSync(path.join(folder, "cameras.xlsx"), xlsx);
    expect(parseScheduleTsv(tsv)[0]).toMatchObject({
      tag: "C-2-01",
      type: "C",
      sheet: "B01",
      description: "Lobby",
    });
    expect((await parseScheduleXlsx(xlsx))[0]).toMatchObject({
      tag: "C-2-01",
      type: "C",
      sheet: "B01",
      description: "Lobby",
    });

    const edited = (await parseScheduleXlsx(xlsx)).map((row) =>
      row.tag === "C-2-01" ? { ...row, description: "Vestibule", sheet: "B9" } : row,
    );
    const applied = applyAction({
      document,
      action: { type: "applyScheduleExcel", kind: "camera", rows: edited },
    });
    const device = applied.devices[0];
    expect(device?.description).toBe("Vestibule");
    expect(device?.placement).toEqual(placed.placement);
    expect(placedDevicesOnSheet(applied.devices, "B1")).toHaveLength(1);
  });

  it("creates an Unplaced Device from a new Excel row and never places it", () => {
    let document = drop(withSheet(), "block-c");
    document = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [
          { tag: "C-2-01", type: "C", sheet: "B1", description: "" },
          { tag: "C-2-09", type: "C", sheet: "B4", description: "IDF" },
        ],
      },
    });
    const created = document.devices.find((device) => device.name === "C-2-09");
    expect(created?.placement).toEqual({ kind: "unplaced" });
    expect(created?.description).toBe("IDF");
    expect(unplacedDevices(document.devices).map((device) => device.name)).toEqual(["C-2-09"]);
    expect(placedDevicesOnSheet(document.devices, "B1")).toHaveLength(1);
    expect(placedDevicesOnSheet(document.devices, "B4")).toHaveLength(0);
  });

  it("leaves existing Plot Devices alone when the spreadsheet is short", () => {
    let document = drop(withSheet(), "block-c", 3, 3);
    document = drop(document, "block-c", 6, 3);
    const before = document.devices.map((device) => device.name);
    const applied = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [{ tag: "C-2-01", type: "C", sheet: "B1", description: "Only this row" }],
      },
    });
    expect(applied.devices.map((device) => device.name)).toEqual(before);
    expect(applied.devices[1]?.description).toBe("");
    expect(applied.devices[0]?.description).toBe("Only this row");
  });
});

describe("Survey disagreement rules", () => {
  it("asks keep-mine or take-Excel when the same field changed on both sides", () => {
    let document = drop(withSheet(), "block-c");
    const id = document.devices[0]!.id;
    document = describeDevice(document, id, "Lobby");
    document = applyAction({ document, action: { type: "exportSchedule", kind: "camera" } });
    document = describeDevice(document, id, "Plot lobby");
    expect(() =>
      applyAction({
        document,
        action: {
          type: "applyScheduleExcel",
          kind: "camera",
          rows: [{ tag: "C-2-01", type: "C", sheet: "B1", description: "Excel lobby" }],
        },
      }),
    ).toThrow(ScheduleClashError);

    const kept = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [{ tag: "C-2-01", type: "C", sheet: "B1", description: "Excel lobby" }],
        resolutions: [{ tag: "C-2-01", field: "description", choice: "keep-mine" }],
      },
    });
    expect(kept.devices[0]?.description).toBe("Plot lobby");

    const taken = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [{ tag: "C-2-01", type: "C", sheet: "B1", description: "Excel lobby" }],
        resolutions: [{ tag: "C-2-01", field: "description", choice: "take-excel" }],
      },
    });
    expect(taken.devices[0]?.description).toBe("Excel lobby");
  });

  it("takes the side that changed and merges different fields", () => {
    let document = drop(withSheet(), "block-c");
    const camera = document.devices[0]!;
    document = describeDevice(document, camera.id, "Lobby");
    document = applyAction({ document, action: { type: "exportSchedule", kind: "camera" } });

    const excelOnly = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [{ tag: "C-2-01", type: "C", sheet: "B1", description: "Excel lobby" }],
      },
    });
    expect(excelOnly.devices[0]?.description).toBe("Excel lobby");

    document = describeDevice(document, camera.id, "Plot lobby");
    const plotOnly = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [{ tag: "C-2-01", type: "C", sheet: "B1", description: "Lobby" }],
      },
    });
    expect(plotOnly.devices[0]?.description).toBe("Plot lobby");

    document = drop(withSheet(), "block-d");
    const door = document.devices[0]!;
    document = describeDevice(document, door.id, "Stair");
    document = applyAction({ document, action: { type: "exportSchedule", kind: "door" } });
    document = describeDevice(document, door.id, "Plot stair");
    const merged = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "door",
        rows: [{ tag: "D-2-01", type: "CR", sheet: "B1", description: "Stair" }],
      },
    });
    expect(merged.devices[0]?.description).toBe("Plot stair");
    expect(merged.devices[0]?.blockId).toBe("block-cr");
    expect(merged.devices[0]?.name).toBe("D-2-01");
    expect(merged.devices[0]?.placement.kind).toBe("placed");
  });
});

describe("save and edge cases", () => {
  it("keeps Schedules and Unplaced Devices after save and open in a temp job folder", () => {
    const folder = tempDir();
    let document = drop(withSheet(), "block-c", 8, 6);
    document = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [
          { tag: "C-2-01", type: "C", sheet: "B1", description: "Lobby" },
          { tag: "C-2-04", type: "C", sheet: "", description: "Unplaced from Excel" },
        ],
      },
    });
    document = applyAction({ document, action: { type: "openSchedule", kind: "camera" } });
    const filePath = savePlot({
      document,
      path: path.join(folder, "Adelphi Site.plt"),
    });
    const opened = openPlot({ path: filePath });
    expect(opened.scheduleView).toBe("camera");
    expect(opened.devices.map((device) => device.name)).toEqual(["C-2-01", "C-2-04"]);
    expect(opened.devices[0]?.description).toBe("Lobby");
    expect(opened.devices[1]?.placement).toEqual({ kind: "unplaced" });
    expect(scheduleRowsOf(opened, "camera")).toHaveLength(2);
  });

  it("keeps the first of two rows with one tag and lists a door row on the Camera Schedule, applying the rest", () => {
    let document = drop(withSheet(), "block-c");
    document = drop(document, "block-d", 8, 3);
    expect(parseScheduleTsv("")).toEqual([]);
    expect(() => parseScheduleTsv("Name\tNote\nC-2-01\tHi")).toThrow(/Tag or Block Name column/);
    const rows = [
      { tag: "C-2-01", type: "C", sheet: "B1", description: "First", model: "P3265-LVE", mountHeight: "10'-0\"" },
      { tag: "C-2-01", type: "C", sheet: "B1", description: "dup" },
      { tag: "D-2-01", type: "D", sheet: "B1", description: "Door" },
      { tag: "C-2-09", type: "Nope", sheet: "", description: "" },
    ];
    const result = applyScheduleExcelOn({ document, kind: "camera", rows });
    expect(result.report.skipped.map((row) => [row.tag, row.reason])).toEqual([
      ["C-2-01", "duplicate"],
      ["D-2-01", "wrong-kind"],
      ["C-2-09", "unknown-block"],
    ]);
    const applied = applyAction({ document, action: { type: "applyScheduleExcel", kind: "camera", rows } });
    const camera = applied.devices.find((device) => device.name === "C-2-01")!;
    expect(camera.description).toBe("First");
    expect(camera.fields).toEqual({ model: "P3265-LVE", mountHeight: "10'-0\"" });
    expect(applied.devices.find((device) => device.name === "D-2-01")?.description).toBe("");
  });

  it("round-trips the Camera and Door columns Isaiah's Excel keeps (workflow audit 13)", async () => {
    let document = drop(withSheet(), "block-c");
    const id = document.devices[0]!.id;
    document = applyAction({ document, action: { type: "editScheduleField", deviceId: id, field: "location", value: "Lobby 101" } });
    document = applyAction({ document, action: { type: "editScheduleField", deviceId: id, field: "model", value: "M3086" } });
    const rows = await parseScheduleXlsx(serializeScheduleXlsx(document, "camera"));
    expect(rows[0]).toMatchObject({ tag: "C-2-01", location: "Lobby 101", model: "M3086", mountHeight: "" });
    // A door's own Lock Model has its column (Haledon, hub job 98 gap 2).
    expect(serializeScheduleTsv(document, "door").split("\n")[0]).toBe("Tag\tType\tPage\tDoor\tHardware\tPanel\tLock Model\tLocation\tDescription\tCable length\tPathway");
  });

  it("creates an Unplaced Device from an unknown camera tag and ignores blank cells on Type", () => {
    let document = drop(withSheet(), "block-c");
    document = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [
          { tag: "C-2-01", type: "", sheet: "B1", description: "Still a camera" },
          { tag: "C-9-01", type: "", sheet: "", description: "" },
        ],
      },
    });
    expect(document.devices[0]?.blockId).toBe("block-c");
    expect(document.devices[0]?.description).toBe("Still a camera");
    expect(document.devices[1]?.name).toBe("C-9-01");
    expect(document.devices[1]?.placement).toEqual({ kind: "unplaced" });
    expect(document.devices[1]?.buildingFloor).toBe(9);
  });

  it("does not treat an Excel Sheet column as a move", () => {
    let document = drop(withSheet(), "block-c", 7, 5);
    const before = document.devices[0]?.placement;
    document = applyAction({
      document,
      action: {
        type: "applyScheduleExcel",
        kind: "camera",
        rows: [{ tag: "C-2-01", type: "C", sheet: "Z99", description: "" }],
      },
    });
    expect(document.devices[0]?.placement).toEqual(before);
  });

  it("reads an empty worksheet as no rows", async () => {
    const bytes = writeXlsxSheet({ sheetName: "Camera Schedule", rows: [["Tag", "Type", "Sheet", "Description"]] });
    expect(await parseScheduleXlsx(bytes)).toEqual([]);
  });
});
