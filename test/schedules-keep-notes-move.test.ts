// Plot finds a Sheet's notes list a clear corner a moment after the Sheet first shows
// (sheet/notes-settle.ts). No schedule reads where the list sits, so that move must not work the
// schedules out again: on a job of 537 Devices it was 100 ms and more after the first edit or pick
// that opened a Sheet (Watchung, 2026-11-10).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { SET_SCHEDULE_KINDS, setScheduleOf } from "../src/document/set-schedules/index.ts";

const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");

const tables = (doc: PlotDocument) => SET_SCHEDULE_KINDS.map((kind) => setScheduleOf(doc, kind));
/** The same job with every object new, so no cache anywhere knows it. */
const afresh = (doc: PlotDocument): PlotDocument => structuredClone(doc);

describe("schedules kept when a Sheet's notes list moves", () => {
  const start = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const plan = start.sections.flatMap((section) => section.sheets).find((sheet) => sheet.kind === "plan")!;
  const withNotes = plan.notes ? start : applyAction({ document: start, action: { type: "addNotes", sheetId: plan.id } });
  const sheetOf = (doc: PlotDocument) => doc.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === plan.id)!;

  it("hands back the very same tables after the list moves, as Plot's settle moves it", () => {
    const before = tables(withNotes);
    const frame = sheetOf(withNotes).notes!;
    const moved = applyAction({ document: withNotes, action: { type: "moveNotes", sheetId: plan.id, xIn: frame.xIn + 2, yIn: frame.yIn + 1, auto: true } });
    expect(sheetOf(moved).notes).not.toEqual(frame);
    const after = tables(moved);
    after.forEach((table, at) => expect(table, SET_SCHEDULE_KINDS[at]).toBe(before[at]));
    expect(JSON.stringify(after)).toBe(JSON.stringify(tables(afresh(moved))));
  });

  it("still follows the job: an edit after the move shows in the tables", () => {
    const frame = sheetOf(withNotes).notes!;
    const moved = applyAction({ document: withNotes, action: { type: "moveNotes", sheetId: plan.id, xIn: frame.xIn + 3, yIn: frame.yIn, auto: true } });
    const camera = moved.devices.find((device) => device.name === "C-1-03")!;
    const edited = applyAction({ document: moved, action: { type: "editScheduleField", deviceId: camera.id, field: "location", value: "Moved notes room" } });
    const now = tables(edited);
    expect(JSON.stringify(now)).toContain("Moved notes room");
    expect(JSON.stringify(now)).toBe(JSON.stringify(tables(afresh(edited))));
  });

  it("works the schedules out again when the Sheet itself changes, notes moved or not", () => {
    const before = tables(withNotes);
    const frame = sheetOf(withNotes).notes!;
    const floor = applyAction({ document: withNotes, action: { type: "setSheetBuildingFloor", sheetId: plan.id, buildingFloor: plan.buildingFloor + 1 } });
    const moved = applyAction({ document: floor, action: { type: "moveNotes", sheetId: plan.id, xIn: frame.xIn + 1, yIn: frame.yIn + 1, auto: true } });
    const after = tables(moved);
    expect(JSON.stringify(after)).toBe(JSON.stringify(tables(afresh(moved))));
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
  });
});
