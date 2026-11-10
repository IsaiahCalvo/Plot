import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { resolveRef } from "../src/document/note-refs.ts";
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
    expect(lead(doc).titleBlock.drawingTitle).toBe("Schedules");
    // It starts under everything else on the Sheet, and ends on it.
    expect(ride!.y).toBeGreaterThan(1);
    expect(wallClosetKeysOnSheet(doc, lead(doc))).toContain("idf 2-05");
  });

  it("reads back from the file as it was saved", () => {
    const again = parsePlot(serializePlot(doc));
    expect(serializePlot(again)).toBe(serializePlot(parsePlot(serializePlot(again))));
    expect(keys(again)).toEqual(keys(doc));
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
