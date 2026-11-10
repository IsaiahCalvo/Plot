import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { isPatchingSheet, patchingPageIndex, rowsOnPatchingSheet } from "../src/document/patching.ts";
import { setScheduleKindOfSheet, setScheduleLayout } from "../src/document/set-schedules/sheets.ts";
import { applyTableView } from "../src/document/schedule-placement.ts";
import { cameraSchedule } from "../src/document/set-schedules/index.ts";
import { scheduleInSet } from "../src/document/schedule-actions.ts";
import { historyLabel } from "../src/document/history.ts";

/** BUILD-PLAN slice 12: schedules automatic, one placement, print columns. */

/** These tests look at one Section's own packing: the schedules of other Sections keep their own Sheets (by default a short one rides G's Sheet, guest-schedules.test.ts). */
const alone = (document: PlotDocument): PlotDocument => (["camera", "access", "av", "intrusion"] as const).reduce((doc, kind) => applyAction({ document: doc, action: { type: "setScheduleAlone", kind, alone: true } }), document);

function job(): PlotDocument {
  return alone(applyAction({ document: createProject({ name: "Slice 12" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } }));
}

function drop(document: PlotDocument, blockId: string, xIn: number, yIn = 3): PlotDocument {
  return applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn } });
}

const cameraSheets = (doc: PlotDocument) => allSheets(doc).filter((sheet) => setScheduleKindOfSheet(sheet) === "camera");
const patchingSheets = (doc: PlotDocument) => allSheets(doc).filter(isPatchingSheet);
const step = (document: PlotDocument, action: Parameters<typeof applyAction>[0]["action"]) => applyAction({ document, action });

describe("a schedule the job needs appears by itself", () => {
  it("gives a new job with one camera its Camera Schedule on N01 and its Patching Schedule on D01", () => {
    const before = job();
    expect(cameraSheets(before)).toHaveLength(0);
    const doc = drop(before, "block-c", 4);
    const n = cameraSheets(doc);
    expect(n.map((sheet) => sheet.id)).toEqual(["N1"]);
    expect(n[0]!.generated).toMatchObject({ recipe: "schedule", key: "schedule:camera:1" });
    // One row rides G's Schedules Sheet (patching-ride.test.ts); with its own Sheet it is D01.
    expect(patchingSheets(doc)).toHaveLength(0);
    const d = patchingSheets(step(doc, { type: "setScheduleAlone", kind: "patching", alone: true }));
    expect(d.map((sheet) => sheet.id)).toEqual(["D1"]);
    expect(d[0]!.generated?.key).toBe("schedule:patching:1");
    expect(rowsOnPatchingSheet(step(doc, { type: "setScheduleAlone", kind: "patching", alone: true }), patchingPageIndex(d[0]!)).map((row) => row.tag)).toEqual(["C-1-01"]);
  });

  it("takes a schedule off the set and keeps it off until he puts it back", () => {
    let doc = drop(job(), "block-c", 4);
    doc = step(doc, { type: "setScheduleInSet", kind: "camera", on: false });
    expect(cameraSheets(doc)).toHaveLength(0);
    expect(scheduleInSet(doc, "camera")).toBe(false);
    doc = drop(doc, "block-c", 8);
    expect(cameraSheets(doc)).toHaveLength(0);
    doc = step(doc, { type: "setScheduleInSet", kind: "camera", on: true });
    expect(cameraSheets(doc).map((sheet) => sheet.id)).toEqual(["N1"]);
    expect(historyLabel({ type: "setScheduleInSet", kind: "camera", on: false })).toBe("Take Camera Schedule off the set");
  });

  it("takes the Patching Schedule off with --off and back on", () => {
    let doc = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "patching", alone: true });
    doc = step(doc, { type: "setScheduleInSet", kind: "patching", on: false });
    expect(patchingSheets(doc)).toHaveLength(0);
    doc = drop(doc, "block-c", 8);
    expect(patchingSheets(doc)).toHaveLength(0);
    doc = step(doc, { type: "setScheduleInSet", kind: "patching", on: true });
    expect(patchingSheets(doc).map((sheet) => sheet.id)).toEqual(["D1"]);
  });

  it("treats deleting a schedule's page as taking it off the set", () => {
    let doc = drop(job(), "block-c", 4);
    doc = step(doc, { type: "deleteSheet", sheetId: "N1", devices: "unplace" });
    expect(doc.schedulesOff).toContain("camera");
    doc = drop(doc, "block-c", 8);
    expect(cameraSheets(doc)).toHaveLength(0);
  });

  it("numbers Patching pages after his own Sheets in Section D", () => {
    let doc = step(job(), { type: "createSheet", section: "D", buildingFloor: 1 });
    doc = step(drop(doc, "block-c", 4), { type: "setScheduleAlone", kind: "patching", alone: true });
    expect(patchingSheets(doc).map((sheet) => sheet.id)).toEqual(["D2"]);
  });
});

describe("print columns, order and sort, saved per job", () => {
  it("prints only the chosen columns, in his order, sorted, and keeps it through a save", () => {
    let doc = drop(drop(job(), "block-c", 4), "block-c", 8);
    const all = cameraSchedule(doc as never).columns;
    doc = step(doc, { type: "setTableView", kind: "camera", view: { printColumns: ["tag", "location"], order: ["location"], sort: { col: "tag", dir: "desc" } } });
    const layout = setScheduleLayout(doc, "camera");
    const name = all.find((column) => column.key === "tag");
    expect(name).toBeDefined();
    expect(layout.header.raw).toEqual(["Location", name!.header]);
    const again = parsePlot(serializePlot(doc));
    expect(again.tableViews?.camera).toEqual(doc.tableViews?.camera);
    doc = step(doc, { type: "setTableView", kind: "camera", view: null });
    expect(doc.tableViews).toBeUndefined();
    expect(setScheduleLayout(doc, "camera").header.raw).toHaveLength(all.length);
  });

  it("sorts inside each group and leaves the table alone with no view", () => {
    const table = {
      title: "T",
      columns: [{ key: "a", header: "A", weight: 1 }, { key: "b", header: "B", weight: 1 }],
      groups: [{ heading: "Floor 1", rows: [{ deviceIds: ["1"], cells: ["x", "2"] }, { deviceIds: ["2"], cells: ["y", "10"] }] }],
      mergedColumns: 1,
    };
    expect(applyTableView(table, undefined)).toBe(table);
    const sorted = applyTableView(table, { sort: { col: "b", dir: "desc" } });
    expect(sorted.groups[0]!.rows.map((row) => row.cells[1])).toEqual(["10", "2"]);
    expect(sorted.mergedColumns).toBeUndefined();
    const picked = applyTableView(table, { printColumns: ["a"] });
    expect(picked.columns.map((column) => column.key)).toEqual(["a"]);
    expect(picked.mergedColumns).toBe(1);
  });

  it("saves columns on the Patching Schedule too, as the other schedules (slice 12 leftover)", () => {
    const doc = drop(job(), "block-c", 4);
    const next = step(doc, { type: "setTableView", kind: "patching", view: { printColumns: ["tag", "ip"] } });
    expect(next.tableViews?.patching).toEqual({ printColumns: ["tag", "ip"] });
    expect(step(next, { type: "setTableView", kind: "patching", view: null }).tableViews?.patching).toBeUndefined();
  });
});
