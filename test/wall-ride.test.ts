import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { resolveRef } from "../src/document/note-refs.ts";
import { setScheduleBlocks } from "../src/document/set-schedules/sheets.ts";
import { wallClosetKeysOnSheet, wallRide, wallSheetItems } from "../src/document/wall-fields/sheets.ts";
import { act, schoolJob } from "./wall-fields-job.ts";

/**
 * Look pass 5 (2026-11-10): an unsurveyed wall's page is words and a few short tables. Alone it left a Sheet
 * four fifths blank (River Edge G02, Calvary G02). It prints on the Enclosure Schedule's Sheet when that has room.
 */

const g = (doc: PlotDocument) => doc.sections.find((section) => section.letter === "G")?.sheets ?? [];
const keys = (doc: PlotDocument) => g(doc).map((sheet) => sheet.generated?.key ?? sheet.id);
const lead = (doc: PlotDocument) => g(doc).find((sheet) => sheet.generated?.recipe === "enclosureSchedule")!;
const words = (doc: PlotDocument) => wallSheetItems(doc, lead(doc), 32.25, 22.9).flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("an unsurveyed wall rides the Enclosure Schedule's Sheet", () => {
  const before = schoolJob({ floor2Cameras: 3 });
  const doc = act(before, { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });

  it("prints there, titled, in place of a Sheet of its own", () => {
    const ride = wallRide(doc);
    expect(ride?.entries.map((entry) => entry.title)).toEqual(["Wall Layout IDF 2-05, Existing Conditions"]);
    expect(keys(doc).some((key) => key.startsWith("wall:idf 2-05"))).toBe(false);
    expect(g(doc).length).toBe(g(before).length - 1);
    expect(words(doc)).toContain("Wall Layout IDF 2-05, Existing Conditions");
    expect(lead(doc).titleBlock.drawingTitle).toBe("Schedules and Wall Layouts");
    // It starts under everything else on the Sheet, and ends on it.
    expect(ride!.y).toBeGreaterThan(1);
    expect(wallClosetKeysOnSheet(doc, lead(doc))).toContain("idf 2-05");
  });

  it("reads back from the file as it was saved", () => {
    const again = parsePlot(serializePlot(doc));
    expect(serializePlot(again)).toBe(serializePlot(parsePlot(serializePlot(again))));
    expect(keys(again)).toEqual(keys(doc));
  });

  it("stays on the Sheet when he locks the pages, and through the file", () => {
    expect(lead(doc).alsoSchedules).toContain("walls");
    const locked = applyAction({ document: doc, action: { type: "lockPages", sheetIds: g(doc).map((sheet) => sheet.id) } } as never);
    expect(lead(locked).generated?.state).toBe("locked");
    expect(wallRide(locked)?.entries.map((entry) => entry.title)).toEqual(["Wall Layout IDF 2-05, Existing Conditions"]);
    expect(keys(locked)).toEqual(keys(doc));
    expect(keys(parsePlot(serializePlot(locked)))).toEqual(keys(doc));
  });

  it("keeps its own Sheet once he gives it one, and shares again", () => {
    const alone = applyAction({ document: doc, action: { type: "setScheduleAlone", kind: "walls", alone: true } });
    expect(wallRide(alone)).toBeNull();
    expect(keys(alone).some((key) => key.startsWith("wall:idf 2-05"))).toBe(true);
    expect(words(alone)).not.toContain("Wall Layout IDF 2-05, Existing Conditions");
    const back = applyAction({ document: alone, action: { type: "setScheduleAlone", kind: "walls", alone: false } });
    expect(keys(back)).toEqual(keys(doc));
  });
});

describe("the schedules make room for the wall when that saves a Sheet", () => {
  // Look pass 8: South Amboy, Calvary and Manchester kept the wall alone on a Sheet because G01 was full.
  const on = (doc: PlotDocument, kinds: readonly string[]) => kinds.reduce((job, kind) => act(job, { type: "setScheduleInSet", kind, on: true }), doc);
  const count = (doc: PlotDocument) => doc.sections.reduce((sum, section) => sum + section.sheets.length, 0);

  it("moves a schedule down a Sheet and prints the wall under the tables that stay", () => {
    const before = on(schoolJob({ floor2Cameras: 3, cameras: 12 }), ["camera", "bom", "access"]);
    expect(lead(before).alsoSchedules).toEqual(["bom"]);
    const doc = act(before, { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });
    expect(lead(doc).alsoSchedules?.at(-1)).toBe("walls");
    expect(keys(doc).some((key) => key.startsWith("wall:idf 2-05"))).toBe(false);
    expect(count(doc)).toBeLessThan(count(before));
    // Under every table on the Sheet, and on it.
    const tables = Math.max(...setScheduleBlocks(doc, lead(doc)).map((block) => block.y));
    expect(wallRide(doc)!.y).toBeGreaterThan(tables);
    expect(wallRide(doc)!.y).toBeLessThan(20);
  });

  it("leaves the wall its own Sheet when making room only moves the blank to another Sheet", () => {
    const before = on(schoolJob({ floor2Cameras: 3, cameras: 30 }), ["camera", "bom"]);
    const doc = act(before, { type: "setClosetSetting", closetKey: "IDF 2-05", wall: "existing" });
    expect(wallRide(doc)).toBeNull();
    expect(lead(doc).alsoSchedules).toEqual(["bom"]);
    // Its own Sheet draws no wall and no rack, and its title says what it holds (look pass 11, Noor Add-on G01).
    const own = g(doc).find((sheet) => sheet.generated?.key.startsWith("wall:idf 2-05"))!;
    expect(own.titleBlock.drawingTitle).toBe("Closet Equipment, Existing Conditions");
    const drawn = g(doc).filter((sheet) => sheet.generated?.recipe === "wallLayout" && sheet !== own).map((sheet) => sheet.titleBlock.drawingTitle);
    expect(drawn.every((title) => title.startsWith("Wall Layouts and Rack Elevations"))).toBe(true);
    expect(drawn.some((title) => / of /.test(title)) ? drawn.every((title) => title.endsWith(` of ${drawn.length}`)) : drawn.length === 1).toBe(true);
  });
});
