import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { setScheduleBlocks } from "../src/document/set-schedules/sheets.ts";
import { wallLeads, wallRide, wallSheetItems } from "../src/document/wall-fields/sheets.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";
import { act, drop } from "./wall-fields-job.ts";

/**
 * A job with no enclosure has no Enclosure Schedule, so its lone Sheet of unsurveyed walls had nothing to ride
 * and stood four fifths blank beside a Schedules Sheet with room (Hazlet G01, Nov 12). The walls now print at
 * the foot of Section G's first schedule Sheet when they fit there.
 */

const g = (doc: PlotDocument) => doc.sections.find((section) => section.letter === "G")?.sheets ?? [];
const count = (doc: PlotDocument) => doc.sections.reduce((sum, section) => sum + section.sheets.length, 0);

function job(cameras: number): PlotDocument {
  let doc = act(noAutoSchedules(createProject({ name: "Existing Closet" })), { type: "createSheet", section: "B" });
  doc = drop(doc, "B1", "block-sw", 20, 10, "IDF 1-05");
  for (let k = 0; k < cameras; k += 1) doc = drop(doc, "B1", "block-c", 3 + (k % 20) * 0.8, 12 + Math.floor(k / 20) * 0.5);
  return act(doc, { type: "setScheduleInSet", kind: "cable", on: true });
}

const existing = (doc: PlotDocument) => act(doc, { type: "setClosetSetting", closetKey: "IDF 1-05", wall: "existing" });

describe("unsurveyed walls with no Enclosure Schedule to ride", () => {
  const before = job(4);
  const doc = existing(before);

  it("print at the foot of the first schedule Sheet, which opens Section G", () => {
    expect(wallLeads(before)).toBe(false);
    expect(wallLeads(doc)).toBe(true);
    const sheets = g(doc);
    expect(sheets.map((sheet) => sheet.generated?.recipe)).toEqual(["enclosureSchedule"]);
    expect(sheets[0]!.titleBlock.drawingTitle).toBe("Schedules and Wall Layouts");
    expect(sheets[0]!.alsoSchedules).toEqual(["cable", "walls"]);
    // The wall's own Sheet is gone: one plan Sheet and this one.
    expect(count(doc)).toBe(count(before) - 1);
  });

  it("starts the first schedule at the Sheet's top, with no empty Enclosure Schedule over it", () => {
    const lead = g(doc)[0]!;
    expect(setScheduleBlocks(doc as never, lead).map((block) => [block.kind, block.y])).toEqual([["cable", 0]]);
    const items = wallSheetItems(doc, lead, 32.25, 22.9);
    // The schedules, then the wall's title and its tables: no Enclosure Schedule drawing with typicalId "".
    expect(items.filter((item) => item.kind === "generated" && item.typicalId === "")).toEqual([]);
    expect(items.some((item) => item.kind === "schedule")).toBe(true);
    expect(items.flatMap((item) => (item.kind === "text" ? [item.text] : []))).toEqual(["Wall Layout IDF 1-05, Existing Conditions"]);
    expect(wallRide(doc)!.y).toBeGreaterThan(1);
  });

  it("reads back from the file as it was saved", () => {
    const again = parsePlot(serializePlot(doc));
    expect(g(again).map((sheet) => sheet.generated?.key)).toEqual(g(doc).map((sheet) => sheet.generated?.key));
    expect(serializePlot(again)).toBe(serializePlot(parsePlot(serializePlot(again))));
  });

  it("keeps its own Sheet once he gives it one", () => {
    const alone = applyAction({ document: doc, action: { type: "setScheduleAlone", kind: "walls", alone: true } });
    expect(wallLeads(alone)).toBe(false);
    expect(g(alone).map((sheet) => sheet.generated?.recipe).sort()).toEqual(["schedule", "wallLayout"].sort());
    const back = applyAction({ document: alone, action: { type: "setScheduleAlone", kind: "walls", alone: false } });
    expect(g(back).map((sheet) => sheet.generated?.recipe)).toEqual(["enclosureSchedule"]);
  });

  it("leaves the Sheets alone when the schedule Sheet has no room for the walls", () => {
    const full = existing(job(60));
    expect(wallLeads(full)).toBe(false);
    expect(g(full).some((sheet) => sheet.generated?.recipe === "wallLayout")).toBe(true);
    expect(g(full).some((sheet) => sheet.generated?.recipe === "enclosureSchedule")).toBe(false);
  });
});
