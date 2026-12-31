import { describe, expect, it } from "vitest";
import { deviceSuiteId } from "../src/document/device.ts";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { fieldFileAge } from "../src/document/field-file-age.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyActionsInOneSync, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { locationOf } from "../src/document/set-schedules/table.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { jpeg, landed, walkOf } from "./walk-kit.ts";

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

describe("photos of a walk that Plot and Survey both have", async () => {
  const at = (hour: number | string) => `2026-12-30T${hour}:00:00.000Z`;
  type On = readonly [readonly string[], readonly string[]];
  const walk = (hour: number, on: On) => walkOf({
    id: "walk-1", sentAt: at(hour), mediaLeftOut: [],
    nodes: [{ id: "c1", tag: "C-1", x: 0.2, y: 0.3, mediaIds: [...on[0]] }, { id: "c2", tag: "C-2", x: 0.4, y: 0.3, mediaIds: [...on[1]] }],
    media: on.flat().map((id) => ({ id, kind: "photo", bytes: jpeg(Number(id.slice(1))) })),
  });
  const again = (document: PlotDocument) => parsePlot(serializePlot(document));
  const on = (document: PlotDocument) => ["c1", "c2"].map((id) => (document.devices.find((one) => one.suiteId === id)!.jobAttachments ?? []).map((one) => one.mediaId));
  const start = again((await landed(createProject({ name: "Both" }), await walk(10, [["p1"], []]))).document);
  /** Survey's file: photos it adds, and what the walk brought straight to it, with what the crew took off. */
  const survey = (document: PlotDocument, hour: number, sentAt: number, photos: readonly (readonly [string, string])[], ids: On, off: On = [[], []]): PlotDocument => {
    const pkg = {
      sourceApp: "survey", exportedAt: at(hour), job: { suiteJobId: document.project.id }, annotations: [], items: [], pages: [{ pageId: "B01", widthPt: 1224, heightPt: 792 }],
      media: photos.map(([mediaId, suiteId]) => ({ mediaId, suiteId, kind: "photo", file: `media/${mediaId}.jpg` })), files: Object.fromEntries(photos.map(([id]) => [`media/${id}.jpg`, jpeg(Number(id.slice(1)))])),
      walkMedia: [{ id: "walk-1", sentAt: at(sentAt), devices: { c1: { ids: ids[0], off: off[0] }, c2: { ids: ids[1], off: off[1] } } }],
    } as unknown as FieldPackage;
    const { suggestions } = fieldSuggestions(document, pkg);
    return again(applyActionsInOneSync(document, [...acceptActions(document, suggestions), ...fieldFileAge(document, pkg, suggestions).actions]));
  };
  const file = (document: PlotDocument) => kvjobPackage(document, allSheets(document).map((sheet) => ({ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 1224, heightPt: 792 })), at(20));

  it("knows a photo that came by way of Survey as the walk's own: one the walker moves next moves here", async () => {
    const heard = survey(start, 12, 11, [["p2", "c1"]], [["p1", "p2"], []]);
    expect(on(heard)).toEqual([["p1", "p2"], []]);
    expect(on((await landed(heard, await walk(13, [["p1"], ["p2"]]))).document)).toEqual([["p1"], ["p2"]]);
    expect(on((await landed(heard, await walk(13, [["p1"], []]))).document)).toEqual([["p1"], []]);
  });

  it("takes off one the walk took off before Survey told of it", async () => {
    // Survey says the walk has no photo on the device now; Plot still shows p1 until the walk comes.
    const heard = survey(start, 12, 11, [], [[], []]);
    expect(on(heard)).toEqual([["p1"], []]);
    expect(on((await landed(heard, await walk(13, [[], []]))).document)).toEqual([[], []]);
  });

  it("leaves off one the crew took off, when the walk comes with it", async () => {
    const heard = survey(start, 12, 11, [], [["p1", "p2"], []], [["p2"], []]);
    expect(on((await landed(heard, await walk(13, [["p1", "p2"], []]))).document)).toEqual([["p1"], []]);
  });

  it("goes by Survey's newer list when an older file of the walk comes after it", async () => {
    const heard = survey(start, 12, 11, [["p2", "c2"]], [[], ["p2"]]);
    // A file from before the first one, and one from between the two.
    for (const hour of [9, 10.5]) {
      const old = (await landed(heard, await walkOf({ id: "walk-1", sentAt: hour === 9 ? at("09") : at(10).replace(":00:00", ":30:00"), mediaLeftOut: [], nodes: [{ id: "c1", tag: "C-1", x: 0.2, y: 0.3, mediaIds: ["p1"] }, { id: "c2", tag: "C-2", x: 0.4, y: 0.3 }], media: [{ id: "p1", kind: "photo", bytes: jpeg(1) }] }))).document;
      expect([on(old), old.walks?.[0]?.mediaAt]).toEqual([[["p1"], ["p2"]], at(11)]);
      expect(on((await landed(old, await walk(13, [[], ["p2"]]))).document)).toEqual([[], ["p2"]]);
    }
  });

  it("tells Survey which photos the walk had, and when it said so", () => {
    expect(file(start).job.walkMediaAt).toBeUndefined();
    expect(file(start).items.map((item) => item.walk?.media)).toEqual([["p1"], undefined]);
    const heard = file(survey(start, 12, 11, [["p2", "c1"]], [["p1", "p2"], []]));
    expect([heard.job.walkSentAt, heard.job.walkMediaAt]).toEqual([[at(10)], [at(11)]]);
    expect(heard.items[0]!.walk?.media).toEqual(["p1", "p2"]);
  });

  it("leaves its own list alone when Survey's is older, or of a walk it doesn't have", () => {
    const newer = survey(start, 12, 9, [], [[], []]);
    expect([newer.walks?.[0]?.mediaAt, newer.walks?.[0]?.devices.c1?.media]).toEqual([undefined, ["p1"]]);
  });
});
