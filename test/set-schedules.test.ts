import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { ipDevicesOf } from "../src/document/patching.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { SET_SCHEDULE_KINDS, cableRunsOf, cableTag, rowCount, setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { serializeSetSchedulesBook } from "../src/document/set-schedules/excel.ts";
import { layoutSchedule, wrapCell } from "../src/document/set-schedules/layout.ts";
import { setScheduleKindOfSheet } from "../src/document/set-schedules/sheets.ts";
import { syncIssues, syncLine } from "../src/document/set-schedules/sync.ts";
import { bubbleCableText } from "../src/document/set-schedules/table.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
/** A short schedule of another Section rides Section G's Sheet by default (guest-schedules.test.ts): this one keeps its own. */
const ownSheet = (document: PlotDocument, kind: string): PlotDocument => applyAction({ document, action: { type: "setScheduleAlone", kind, alone: true } });
const device = (document: PlotDocument, name: string) => document.devices.find((item) => item.name === name)!;
const cells = (document: PlotDocument, kind: (typeof SET_SCHEDULE_KINDS)[number]) => tableRows(setScheduleOf(document, kind));

describe("cable tags from a Typical's label rule", () => {
  it("puts the floor in the first placeholder and the Device number in the last", () => {
    expect(cableTag("CR-D-xx-yy", { buildingFloor: 2, sequence: 7 })).toBe("CR-D-02-07");
    expect(cableTag("C-yy-zz", { buildingFloor: 1, sequence: 106 })).toBe("C-01-106");
    expect(cableTag("310-Fyy-Czz", { buildingFloor: 12, sequence: 3 })).toBe("310-F12-C03");
    expect(cableTag("W-yy", { buildingFloor: 4, sequence: 9 })).toBe("W-09");
    expect(cableTag("SPARE", { buildingFloor: 4, sequence: 9 })).toBe("SPARE");
  });
});

describe("the set's schedules, read off the demo job", () => {
  it("lists every camera in SE-011's column order, with its lens and reach", () => {
    const rows = cells(demo(), "camera");
    expect(rows[0]!.slice(0, 4)).toEqual(["Block Name", "Floor", "Location", "Camera Type"]);
    expect(rows).toHaveLength(12);
    const first = rows[1]!;
    const at = (header: string) => first[rows[0]!.indexOf(header)];
    expect(at("Block Name")).toBe("C-1-01");
    expect(at("Manufacturer")).toBe("Axis");
    expect(at("Camera Part Number")).toBe("P3265-LV");
    expect(at("Lens (H)")).toBe("36° to 100°");
    expect(at("Reach")).toMatch(/^\d+ ft$/);
    // EDC never assigns camera IPs, so the printed schedule has no IP column.
    expect(rows[0]).not.toContain("IP Address");
  });

  it("prints the Model he typed as the camera's part number (control sweep 2)", () => {
    let document = demo();
    document = applyAction({ document, action: { type: "editScheduleField", deviceId: device(document, "C-1-01").id, field: "model", value: "M3215-LVE" } });
    const rows = cells(document, "camera");
    const row = rows.find((cells) => cells[0] === "C-1-01")!;
    expect(row[rows[0]!.indexOf("Camera Part Number")]).toBe("M3215-LVE");
  });

  it("follows the camera's view: a new heading and purpose show in its row", () => {
    let document = demo();
    document = applyAction({ document, action: { type: "setDeviceView", deviceId: device(document, "C-1-01").id, view: { headingDeg: 135, purpose: "identify" } } });
    const rows = cells(document, "camera");
    const row = rows.find((cells) => cells[0] === "C-1-01")!;
    expect(row[rows[0]!.indexOf("Heading")]).toBe("135°");
    expect(row[rows[0]!.indexOf("Purpose")]).toBe("Identify");
  });

  it("opens the door's composite L into L1 to L4, each with its tag and the panel it ends in", () => {
    const runs = cableRunsOf(demo()).filter((run) => run.device === "CR-1-01");
    expect(runs.map((run) => run.code).sort()).toEqual(["L1", "L2", "L3", "L4"]);
    expect(runs.find((run) => run.code === "L1")).toMatchObject({ tag: "CR-D-01-01", composite: "L" });
    expect(runs.find((run) => run.code === "L1")?.to).toMatch(/^ACP-1-01, board [A-Z]$/);
    expect(runs.find((run) => run.code === "L4")?.to).toBe("LPS1-1-01");
  });

  it("keeps one tag for a second run of one cable, with the count on the bubble", () => {
    const document = demo();
    const runs = cableRunsOf(document).filter((run) => run.device === "C-1-02");
    // No "-2": EDC and Schneider show two of one code as "(2)A1" on the Device's tag.
    expect(runs.map((run) => run.tag)).toEqual(["C-01-02", "C-01-02"]);
    expect(bubbleCableText(document, document.devices.find((device) => device.name === "C-1-02")!)).toMatch(/^\(2\)/);
  });

  it("groups the access points by the panel they land in, Schneider's way", () => {
    const table = setScheduleOf(demo(), "access");
    expect(table.mergedColumns).toBe(2);
    const rows = tableRows(table);
    expect(rows[0]!.slice(0, 3)).toEqual(["Termination Location", "Termination Enclosure", "Point Name"]);
    const door = rows.find((row) => row.includes("D-1-01"))!;
    // SE-011's hardware codes, in its order.
    expect(door[rows[0]!.indexOf("Block List")]).toBe("CR(T1),DC(T1),REX(T1),LU(T1)");
    expect(door[1]).toBe("ACP-1-01");
    // The port and inputs Section H lands the door on.
    expect(door[rows[0]!.indexOf("Access Control Board Terminations")]).toBe("CR(L1)-Reader 1 / DC(L3)-Reader 1 IN1 / REX(L2)-Reader 1 IN2");
    expect(door[rows[0]!.indexOf("Access Control Board")]).toMatch(/^A \(/);
    expect(door[rows[0]!.indexOf("Point Name")]).toBe("D-1-01");
    expect(door[rows[0]!.indexOf("Unlock on FA")]).toBe("Yes");
  });

  it("counts Devices, the parts their Typicals call for, and cable runs", () => {
    const table = setScheduleOf(demo(), "bom");
    expect(table.groups.map((group) => group.heading)).toEqual(["Blocks", "Parts", "Head End", "Cables"]);
    // A camera is bought once, on its Devices row: Parts lists only what its Typical adds (Greenwich PD gap 2).
    const camera = table.groups[0]!.rows.find((row) => row.cells[4] === "P3265-LV")!;
    expect(camera.cells[5]).toBe("11");
    expect(table.groups[1]!.rows.some((row) => row.cells[4] === "P3265-LV")).toBe(false);
    // The two contacts on doors whose Typical lists a contact count once, as parts.
    expect(table.total?.[5]).toBe(String(demo().devices.filter((item) => item.blockId !== "block-chair").length - 2));
  });

  it("writes every schedule to one workbook, a tab each", async () => {
    const bytes = serializeSetSchedulesBook(demo());
    const sheetjs = await import("xlsx");
    const book = sheetjs.read(bytes, { type: "array" });
    expect(book.SheetNames).toEqual(["Access Control Point Schedule", "Camera Schedule", "Storage and Bandwidth", "Cable Schedule", "AV and Paging Schedule", "Block Count and BOM", "LENS Block Schedule", "Paging Zone Schedule", "Amplifier Schedule", "Station Schedule", "Clock Schedule", "Intrusion Zone Schedule", "Wi-Fi Schedule", "RF DAS"]);
    const camera = sheetjs.utils.sheet_to_json<string[]>(book.Sheets["Camera Schedule"]!, { header: 1 });
    expect(camera[1]?.[0]).toBe("C-1-01");
  });
});

describe("the sync check", () => {
  it("names a bubble that disagrees with its Typical's wiring", () => {
    const issues = syncIssues(demo(), "cable");
    expect(issues.map((issue) => issue.text)).toContain("C-1-02's bubble says (2)A1, but its Typical N1 runs A1.");
    expect(syncLine(issues)).toMatch(/^Out of step/);
  });

  it("says when a Device is on the schedule but not on any plan", () => {
    let document = demo();
    document = applyAction({ document, action: { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 1 } });
    const added = document.devices[document.devices.length - 1]!;
    const texts = syncIssues(document, "camera").map((issue) => issue.text);
    expect(texts).toContain(`${added.name} is on the schedule but not on any plan.`);
  });

  it("says when Excel still lists a Device the plan no longer has", () => {
    let document = demo();
    document = applyAction({ document, action: { type: "exportSchedule", kind: "camera", rooms: {} } });
    document = applyAction({ document, action: { type: "deleteDevice", deviceId: device(document, "C-1-11").id, mode: "gap" } });
    const texts = syncIssues(document, "camera").map((issue) => issue.text);
    expect(texts).toContain("Your last Excel export still lists C-1-11, which is gone from the plan.");
  });

  it("finds two Devices on one IP", () => {
    let document = demo();
    for (const name of ["C-1-03", "C-1-04"]) {
      document = applyAction({ document, action: { type: "editPatchingField", deviceId: device(document, name).id, field: "ip", value: "10.0.0.5" } });
    }
    const texts = syncIssues(document, "patching", ipDevicesOf(document)).map((issue) => issue.text);
    expect(texts).toContain("C-1-03 and C-1-04 both use IP 10.0.0.5.");
  });

  it("reads Matches the plan when nothing disagrees", () => {
    expect(syncLine(syncIssues(demo(), "av"))).toBe("Matches the plan.");
  });
});

describe("schedule Sheets", () => {
  it("puts a schedule on its own Sheets, and they survive a save", () => {
    let document = ownSheet(demo(), "camera");
    document = applyAction({ document, action: { type: "putScheduleOnSheets", kind: "camera" } });
    const sheets = allSheets(document).filter((sheet) => setScheduleKindOfSheet(sheet) === "camera");
    expect(sheets.map((sheet) => drawingNumber(sheet.id))).toEqual(["N01"]);
    expect(document.sections.find((section) => section.letter === "N")?.title).toBe("Camera Schedules");
    const again = parsePlot(serializePlot(document));
    expect(allSheets(again).filter((sheet) => setScheduleKindOfSheet(sheet) === "camera")).toHaveLength(1);
  });

  it("adds a Sheet when the rows run over, and takes it away when they shrink", () => {
    // Only the Camera Schedule in the set, so the 180 steps lay out that schedule alone (slice 12).
    let document = ownSheet(noAutoSchedules(demo()), "camera");
    document = applyAction({ document, action: { type: "putScheduleOnSheets", kind: "camera" } });
    for (let n = 0; n < 90; n += 1) document = applyAction({ document, action: { type: "createUnplacedDevice", blockId: "block-c", buildingFloor: 2 } });
    const grown = allSheets(document).filter((sheet) => setScheduleKindOfSheet(sheet) === "camera");
    expect(grown.length).toBeGreaterThan(1);
    expect(grown[1]!.titleBlock.drawingTitle).toBe(`Camera Schedule 2 of ${grown.length}`);
    for (const extra of document.devices.filter((item) => item.buildingFloor === 2)) {
      document = applyAction({ document, action: { type: "deleteDevice", deviceId: extra.id, mode: "gap" } });
    }
    expect(allSheets(document).filter((sheet) => setScheduleKindOfSheet(sheet) === "camera")).toHaveLength(1);
  }, 20000);

  it("never splits a row, and repeats nothing a page cannot hold", () => {
    const layout = layoutSchedule(setScheduleOf(demo(), "access"), { w: 32.6, h: 23.44 });
    expect(layout.pages).toHaveLength(1);
    expect(rowCount(setScheduleOf(demo(), "access"))).toBe(layout.pages[0]!.lines.length);
    expect(wrapCell("CR(L1) / DC(L3) / REX(L2)", 0.6, 10).length).toBeGreaterThan(1);
  });

  it("keeps a title he typed, refuses a duplicate, and drops the whole schedule on delete", () => {
    let document = ownSheet(demo(), "access");
    document = applyAction({ document, action: { type: "putScheduleOnSheets", kind: "access" } });
    document = applyAction({ document, action: { type: "editTitleBlockField", sheetId: "I1", edit: { field: "drawingTitle", value: "Points, Level 1" } } });
    document = applyAction({ document, action: { type: "renameProject", name: "Renamed" } });
    expect(allSheets(document).find((sheet) => sheet.id === "I1")?.titleBlock.drawingTitle).toBe("Points, Level 1");
    expect(() => applyAction({ document, action: { type: "duplicateSheet", sheetId: "I1", buildingFloor: 1, bringDevices: false } })).toThrow(/not a schedule or detail Page/);
    document = applyAction({ document, action: { type: "deleteSheet", sheetId: "I1", devices: "unplace" } });
    expect(allSheets(document).some((sheet) => setScheduleKindOfSheet(sheet) === "access")).toBe(false);
  });
});
