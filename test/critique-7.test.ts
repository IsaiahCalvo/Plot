import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { pdfEscape } from "../src/document/pdf-write.ts";
import { matchTagCase } from "../src/document/excel-import.ts";
import { caseTwinOf, writePlot } from "../src/document/plot-store.ts";
import { invalidCells, networkCellProblem } from "../src/sheet/schedule-link.ts";
import { inkCrossings, inkMaskOf, roomInSight } from "../src/sheet/room-sight.ts";
import { withRoomsFilled } from "../src/sheet/derived-rooms.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";
import { formatSpan } from "../src/sheet/wall-units.ts";
import { orderedRows } from "../src/sheet/schedule-link.ts";
import { deviceField } from "../src/document/device.ts";

/**
 * The seventh review's fixes that need no browser. The browser half is in
 * `test/critique-7-walk.test.ts`.
 */

function doc(name = "Maple Street School"): PlotDocument {
  const base = applyAction({ document: createProject({ name }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({ document: base, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 } });
}

describe("the issued PDF's text (P1: a line break printed as ?)", () => {
  it("prints a Description's line break as a space, never ?", () => {
    expect(pdfEscape("north wall\nMount at 10' AFF")).toBe("north wall Mount at 10' AFF");
    expect(pdfEscape("a\r\n\tb")).toBe("a b");
    expect(pdfEscape("a b")).toBe("a b");
  });

  it("prints curly quotes as typed, in the page font's own code for them", () => {
    expect(pdfEscape("“fisheye”")).toBe("\\223fisheye\\224");
  });
});

describe("the printed Location is the room the Schedule shows (P1)", () => {
  it("fills only blank Locations, on a copy", () => {
    const job = doc();
    const id = job.devices[0]!.id;
    const printed = withRoomsFilled(job, [{ deviceId: id, room: "Library 103" }]);
    expect(deviceField(printed.devices[0]!, "location")).toBe("Library 103");
    expect(deviceField(job.devices[0]!, "location")).toBe("");
    const typed = applyAction({ document: job, action: { type: "editScheduleField", deviceId: id, field: "location", value: "Gym" } });
    expect(deviceField(withRoomsFilled(typed, [{ deviceId: id, room: "Library 103" }]).devices[0]!, "location")).toBe("Gym");
    expect(withRoomsFilled(job, [])).toBe(job);
  });
});

describe("network cells that cannot be right are marked", () => {
  it("names an octet over 255, a bad mask and a bad MAC", () => {
    expect(networkCellProblem("ip", "10.20.1.300")).toMatch(/IP address/);
    expect(networkCellProblem("ip", "10.20.1.30")).toBeNull();
    expect(networkCellProblem("gateway", "10.20.1")).toMatch(/IP address/);
    expect(networkCellProblem("subnetMask", "255.255.255.0")).toBeNull();
    expect(networkCellProblem("subnetMask", "255.255.255")).toMatch(/mask/);
    expect(networkCellProblem("mac", "00:40:8c:aa:bb:01")).toBeNull();
    expect(networkCellProblem("mac", "00408CAABB02")).toBeNull();
    expect(networkCellProblem("mac", "00:40-8c:aa:bb:01")).toMatch(/MAC/);
    expect(networkCellProblem("mac", "00:40:8c:aa:bb")).toMatch(/MAC/);
    expect(networkCellProblem("ip", "")).toBeNull();
    expect(networkCellProblem("tag", "anything")).toBeNull();
  });

  it("lists the cell, its column and the reason", () => {
    const keys = ["tag", "ip", "mac"] as const;
    expect(invalidCells(keys, [["C-1-01", "10.0.0.1", ""], ["C-1-02", "10.0.0.256", "zz"]])).toEqual([
      [1, 1, "Type an IP address like 10.20.1.11"],
      [1, 2, "Type a MAC address like 00:40:8C:AA:BB:01"],
    ]);
  });
});

describe("an Excel tag in other capitals is the same Device", () => {
  it("reads c-1-08 as C-1-08, keeps new and exact tags", () => {
    const rows = [{ tag: "c-1-08", x: 1 }, { tag: "C-1-01", x: 2 }, { tag: "c-1-99", x: 3 }, { tag: " ", x: 4 }];
    expect(matchTagCase(rows, ["C-1-01", "C-1-08"]).map((row) => row.tag)).toEqual(["C-1-08", "C-1-01", "c-1-99", " "]);
  });

  it("leaves the row as typed when two Devices differ only by case", () => {
    expect(matchTagCase([{ tag: "ab-1" }], ["Ab-1", "AB-1"]).map((row) => row.tag)).toEqual(["ab-1"]);
  });

  it("updates the Device through a Camera Schedule import", () => {
    const job = doc();
    const tag = job.devices[0]!.name;
    const next = applyAction({
      document: job,
      action: { type: "applyScheduleExcel", kind: "camera", rows: [{ tag: tag.toLowerCase(), type: "", sheet: "", description: "Lobby" }] },
    });
    expect(next.devices).toHaveLength(1);
    expect(next.devices[0]!.description).toBe("Lobby");
  });
});

describe("a job file name that differs only by capitals", () => {
  it("is refused on create, as Windows would", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-c7-"));
    writePlot({ document: doc(), path: path.join(folder, "Maple Street School.plt"), create: true, baseRevision: null });
    expect(caseTwinOf(path.join(folder, "maple street school.plt"))).toBe("Maple Street School.plt");
    expect(caseTwinOf(path.join(folder, "Maple Street School.plt"))).toBeNull();
    expect(() => writePlot({ document: doc("maple street school"), path: path.join(folder, "maple street school.plt"), create: true, baseRevision: null })).toThrow(
      /Maple Street School\.plt already exists/,
    );
  });
});

describe("a room is named only from inside its walls", () => {
  /** A 100 x 60 plan with one wall down x = 50. */
  function plan() {
    const width = 100;
    const height = 60;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let y = 0; y < height; y += 1) rgba.fill(0, (y * width + 50) * 4, (y * width + 50) * 4 + 3);
    return inkMaskOf(rgba, width, height);
  }

  it("gives no room when the only label in reach is behind a wall", () => {
    const mask = plan();
    const kitchen = [{ text: "KITCHEN 107", xIn: 70, yIn: 30 }];
    const lines = (label: { xIn: number; yIn: number }) => inkCrossings(mask, 40, 30, label.xIn, label.yIn, () => false);
    expect(roomInSight(kitchen, 40, 30, 60, lines)).toBeNull();
  });

  it("does not count the wall a Device sits on", () => {
    const mask = plan();
    expect(inkCrossings(mask, 50, 30, 20, 30, () => false)).toBe(0);
    expect(inkCrossings(mask, 50, 30, 80, 30, () => false)).toBe(0);
  });
});

describe("History names what an edit touched", () => {
  it("names the Device and field for a schedule or panel edit", () => {
    const job = doc();
    const device = job.devices[0]!;
    const action = { type: "editScheduleField" as const, deviceId: device.id, field: "description" as const, value: "Lobby" };
    const next = applyAction({ document: job, action });
    expect(nameTheStep(historyLabel(action)!, action, job, next)).toBe(`Edit ${device.name}: Description`);
    const mount = { ...action, field: "mountHeight" as never };
    expect(nameTheStep(historyLabel(mount)!, mount, job, next)).toBe(`Edit ${device.name}: Mount height`);
  });

  it("names a Door placed in a Wall", () => {
    const job = doc();
    const add = { type: "editWalls" as const, sheetId: "B1", edit: { op: "addOpening" as const, shapeId: "w", kind: "door" as const, offsetIn: 1, widthIn: 0.3 } };
    expect(nameTheStep(historyLabel(add)!, add, job, job)).toBe("Place Door");
    const win = { ...add, edit: { ...add.edit, kind: "window" as const } };
    expect(nameTheStep(historyLabel(win)!, win, job, job)).toBe("Place Window");
  });
});

describe("a sorted Schedule puts blank cells last, as Excel does", () => {
  it("keeps blanks at the bottom both ways", () => {
    const view = { ids: ["a", "b", "c"], cells: [["", "x"], ["Library", "y"], ["Corridor", "z"]] } as unknown as Parameters<typeof orderedRows>[0];
    expect(orderedRows(view, { col: 0, dir: 0 }).ids).toEqual(["c", "b", "a"]);
    expect(orderedRows(view, { col: 0, dir: 1 }).ids).toEqual(["b", "c", "a"]);
  });
});

describe("feet and inches read back as Plot writes them", () => {
  it("reads a fraction of an inch", () => {
    const scale = 3 / 32 / 12;
    expect(parseTypedLength(`21'-4 1/8"`, scale)).toBeCloseTo((21 * 12 + 4.125) * scale, 9);
    expect(parseTypedLength(`0'-1/2"`, scale)).toBeCloseTo(0.5 * scale, 9);
    expect(parseTypedLength(`12'`, scale)).toBeCloseTo(144 * scale, 9);
    const paper = 2.92;
    expect(parseTypedLength(formatSpan(paper, scale), scale)).toBeCloseTo(paper, 3);
  });
});
