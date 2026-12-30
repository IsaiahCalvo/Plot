import { describe, expect, it } from "vitest";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { applyActionsInOneSync, applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { deviceSuiteId } from "../src/document/device.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { locationOf } from "../src/document/set-schedules/table.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1055: the crew's words, spots and answers coming back more than once. */
describe("what the field said before, read against what was taken here since", async () => {
  const start = (await landed(createProject({ name: "Since" }), await walkOf({ nodes: [{ id: "c1", tag: "C-1", x: 0.2, y: 0.3 }] }))).document;
  const sheet = (document: PlotDocument) => allSheets(document).find((one) => drawingNumber(one.id) === "B01")!;
  const device = (document: PlotDocument) => document.devices[0]!;
  const file = (document: PlotDocument, item: object, exportedAt: string, annotations: unknown[] = []): FieldPackage => ({
    sourceApp: "survey", exportedAt, job: { suiteJobId: document.project.id }, annotations,
    items: [{ suiteId: deviceSuiteId(device(start)), pageId: "B01", takenSeen: {}, source: { app: "plot", nativeId: device(start).id }, ...item }],
    pages: [{ pageId: "B01", widthPt: 1224, heightPt: 792, source: { app: "plot", nativeId: sheet(document).id } }],
  }) as unknown as FieldPackage;
  const words = (document: PlotDocument, pkg: FieldPackage) => fieldSuggestions(document, pkg).suggestions.map((one) => one.words);
  const take = (document: PlotDocument, pkg: FieldPackage) => parsePlot(serializePlot(applyActionsInOneSync(document, acceptActions(document, fieldSuggestions(document, pkg).suggestions))));
  const crew = { tag: "CREW", location: "Crew room", wing: "East", notes: "Crew note", was: { notes: "", answers: {} } };
  const taken = take(start, file(start, crew, "2026-12-30T12:00:00.000Z"));

  it("offers the old words again when the field put them back", () => {
    expect([device(taken).name, device(taken).wing, device(taken).description]).toEqual(["CREW", "East", "Crew note"]);
    const back = file(taken, { tag: "C-1", location: null, wing: null, was: { notes: "", answers: {} }, undone: ["tag", "location", "wing", "notes"] }, "2026-12-30T13:00:00.000Z");
    expect(words(taken, back)).toHaveLength(4);
    const now = take(taken, back);
    expect([device(now).name, device(now).wing ?? "", device(now).description ?? "", locationOf(device(now))]).toEqual(["C-1", "", "", ""]);
    expect(words(now, back)).toEqual([]);
  });

  it("asks nothing about words put back that were never taken here", () => {
    const own = applyAction({ document: start, action: { type: "editScheduleField", deviceId: device(start).id, field: "tag", value: "PLOT" } });
    expect(words(own, file(own, { tag: "C-1", undone: ["tag"] }, "2026-12-30T13:00:00.000Z"))).toEqual([]);
  });

  it("doesn't ask to undo what the designer changed after taking the field's word", () => {
    const later = parsePlot(serializePlot(applyActionsInOneSync(taken, [{ type: "editScheduleField", deviceId: device(taken).id, field: "location", value: "Plot room" }, { type: "setSuiteFields", deviceId: device(taken).id, wing: "West" }, { type: "editScheduleField", deviceId: device(taken).id, field: "tag", value: "PLOT" }, { type: "editScheduleField", deviceId: device(taken).id, field: "description", value: "Plot note" }])));
    expect(words(later, file(later, crew, "2026-12-30T13:00:00.000Z"))).toEqual([]);
    // The field has had the job since and gives its word again: that is news.
    const at = "2026-12-30T12:00:00.000Z";
    expect(words(later, file(later, { location: "Crew room", takenSeen: { location: at } }, "2026-12-30T14:00:00.000Z"))).toEqual([expect.stringContaining('"Plot room" to "Crew room"')]);
    // A file from an older Survey doesn't say, so it is asked about as before.
    expect(words(later, file(later, { location: "Crew room", takenSeen: undefined }, "2026-12-30T14:00:00.000Z"))).toHaveLength(1);
  });

  it("puts the field's next note in place of the one taken, not under it", () => {
    const next = file(taken, { notes: "Crew note, lower", was: { notes: "", answers: {} } }, "2026-12-30T13:00:00.000Z");
    expect(device(take(taken, next)).description).toBe("Crew note, lower");
  });
});
