import { describe, expect, it } from "vitest";
import { deviceSuiteId } from "../src/document/device.ts";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyActionsInOneSync, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { locationOf } from "../src/document/set-schedules/table.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1055: one walk comes to Plot, and goes straight to Survey too. */
describe("a walk that Plot and Survey both have", async () => {
  const at = (hour: number) => `2026-12-30T${hour}:00:00.000Z`;
  const walk = (hour: number, location: string, note: string) => walkOf({ id: "walk-1", sentAt: at(hour), nodes: [{ id: "c1", tag: "C-1", x: 0.2, y: 0.3, location, notes: [note] }] });
  const again = (document: PlotDocument) => parsePlot(serializePlot(document));
  const start = again((await landed(createProject({ name: "Both" }), await walk(10, "Lobby", "High"))).document);
  const device = (document: PlotDocument) => document.devices[0]!;
  const said = (document: PlotDocument) => [locationOf(device(document)), device(document).description ?? ""];
  const design = (document: PlotDocument, location: string) => again(applyActionsInOneSync(document, [{ type: "editScheduleField", deviceId: device(document).id, field: "location", value: location }]));
  /** Survey's file: what is on the marker, and which of it only the walk brought there. */
  const survey = (location: string, notes: string, was: string, walkSaid: object | undefined, hour: number): FieldPackage => ({
    sourceApp: "survey", exportedAt: at(hour), job: { suiteJobId: start.project.id }, annotations: [],
    items: [{ suiteId: deviceSuiteId(device(start)), pageId: "B01", takenSeen: {}, source: { app: "plot", nativeId: device(start).id }, location, notes, was: { notes: was, answers: {} }, ...(walkSaid ? { walkSaid } : {}) }],
    pages: [{ pageId: "B01", widthPt: 1224, heightPt: 792, source: { app: "plot", nativeId: allSheets(start).find((one) => drawingNumber(one.id) === "B01")!.id } }],
  }) as unknown as FieldPackage;
  const offers = (document: PlotDocument, pkg: FieldPackage) => fieldSuggestions(document, pkg).suggestions;
  const take = (document: PlotDocument, pkg: FieldPackage) => again(applyActionsInOneSync(document, acceptActions(document, offers(document, pkg))));
  const word = (text: string, hour: number) => ({ said: text, id: "walk-1", at: at(hour) });

  it("tells Survey what the walk last said, and when, beside the designer's own word", () => {
    const designed = design(start, "Room 4");
    const pkg = kvjobPackage(designed, allSheets(designed).map((sheet) => ({ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 1224, heightPt: 792 })), at(12));
    expect([pkg.job.walkIds, pkg.job.walkSentAt]).toEqual([["walk-1"], [at(10)]]);
    expect(pkg.items[0]).toMatchObject({ location: "Room 4", walk: { from: 0, location: "Lobby", note: "High" } });
  });

  it("doesn't take the walk's own word in Survey for a change the crew made", () => {
    const designed = design(start, "Room 4");
    const back = survey("Lobby", "High", "", { location: word("Lobby", 10), note: word("High", 10) }, 12);
    expect(offers(designed, back)).toEqual([]);
    // An older Survey doesn't say whose word it is, so it is asked about as before.
    expect(offers(designed, survey("Lobby", "High", "High", undefined, 12))).toHaveLength(1);
    // A word the crew wrote over it is the crew's.
    expect(offers(designed, survey("Yard", "High", "", { location: word("Lobby", 10), note: word("High", 10) }, 12))).toHaveLength(1);
  });

  it("puts the crew's note, or the walk's newer one, in place of the walk's last note", () => {
    expect(said(take(start, survey("Lobby", "Low", "", { note: word("High", 10) }, 12)))).toEqual(["Lobby", "Low"]);
    expect(said(take(start, survey("Lobby", "Higher", "", { note: word("Higher", 11) }, 12)))).toEqual(["Lobby", "Higher"]);
  });

  it("takes the walk's next words after one came by way of Survey", async () => {
    const taken = take(start, survey("Roof", "Higher", "", { location: word("Roof", 11), note: word("Higher", 11) }, 12));
    expect(said(taken)).toEqual(["Roof", "Higher"]);
    const { plan, document } = await landed(taken, await walk(13, "Attic", "Highest"));
    expect(plan.changes?.every((one) => one.ticked)).toBe(true);
    expect(said(document)).toEqual(["Attic", "Highest"]);
    // Changed here since, it is asked about.
    const changed = (await landed(design(taken, "Room 4"), await walk(13, "Attic", "Highest"))).plan.changes ?? [];
    expect(changed.filter((one) => !one.ticked)).toHaveLength(1);
  });
});
