// One press gives the speakers their zones and the amplifiers those zones take (KAL-1013).
import { describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { withEdcBlockDefaults } from "../src/document/block-defaults.ts";
import { deviceField } from "../src/document/device.ts";
import { homeClosetOf } from "../src/document/links/closets.ts";
import { areaOf, pagingPlaces, placesSomething } from "../src/document/systems/place-amps.ts";
import { pagingZones, zonesOnExistingWiring } from "../src/document/systems/paging-zones.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";
import { nextStepHtml } from "../src/shell/page-rail.ts";
import { landingsOf } from "../src/document/kvjob-landing.ts";
import { act, schoolJob, withClosets } from "./riser-helpers.ts";

const step = (doc: PlotDocument, action: unknown): PlotDocument => act(doc, action as PlotAction);
type Spk = { sheet: string; at?: string; tap?: string; zone?: string; block?: string; model?: string };
/** Speakers on two floors, MDF on Floor 1 and IDF 1 on Floor 2, each tagged on its plan. */
function school(speakers: readonly Spk[]): PlotDocument {
  const job = schoolJob(2, { cameras: 0, doors: 0 });
  let doc = withClosets({ ...job, stencil: withEdcBlockDefaults(job.stencil) }, [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf", name: "IDF 1", floor: 2 }]);
  doc = step(doc, { type: "placeClosetSpot", closetId: "mdf", sheetId: "B1", at: { xIn: 12, yIn: 12 } });
  doc = step(doc, { type: "placeClosetSpot", closetId: "idf", sheetId: "B2", at: { xIn: 12, yIn: 12 } });
  speakers.forEach((one, n) => (doc = speaker(doc, one, n)));
  return doc;
}
function speaker(doc: PlotDocument, one: Spk, n = 0): PlotDocument {
  let next = step(doc, { type: "dropDevice", sheetId: one.sheet, blockId: one.block ?? "block-spk", xIn: 2 + (n % 14) * 1.5, yIn: 3 + Math.floor(n / 14) * 1.5 });
  const id = next.devices.at(-1)!.id;
  for (const [field, value] of Object.entries({ location: one.at, tap: one.tap, zone: one.zone, model: one.model })) if (value !== undefined) next = step(next, { type: "editScheduleField", deviceId: id, field, value });
  return next;
}
const many = (count: number, one: Spk): Spk[] => Array.from({ length: count }, () => one);
const place = (doc: PlotDocument) => step(doc, { type: "placeAmps" });
const zonesOf = (doc: PlotDocument) => pagingZones(doc as never).map((zone) => `${zone.number} ${zone.name}: ${zone.speakers.length} at ${zone.watts} W on ${zone.amp?.device.name ?? "none"}`);
const gear = (doc: PlotDocument) => doc.devices.filter((device) => ["block-amp", "block-pa"].includes(device.blockId)).map((device) => `${device.name} ${deviceField(device, "model") || "blank"} in ${homeClosetOf(doc as never, device)?.closet.name}: ${deviceField(device, "zone")}`);

const CLASS = { sheet: "B1", at: "Classroom 101" };
const UP = { sheet: "B2", at: "Room 201" };
const tagged = (doc: PlotDocument, tag: string) => doc.devices.find((one) => one.name === tag)!;
const set = (doc: PlotDocument, tag: string, field: string, value: string) => step(doc, { type: "editScheduleField", deviceId: tagged(doc, tag).id, field, value });
/** The Next card with the earlier steps done: each plan has its floor plan and scale, and no cable waits to land. */
function card(doc: PlotDocument): string {
  const ready = { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => (sheet.kind === "plan" ? { ...sheet, viewport: { ...sheet.viewport, underlay: { source: { page: 1 }, pageScales: [], placement: { xIn: 0, yIn: 0, scale: 1 } }, drawingScale: '1/8" = 1\'-0"' } } : sheet)) })) } as unknown as PlotDocument;
  return nextStepHtml(ready, ready.sections.flatMap((section) => section.sheets).find((one) => one.id === "B1")!);
}
const drop = (doc: PlotDocument, blockId: string, sheetId = "B1") => step(doc, { type: "dropDevice", sheetId, blockId, xIn: 13, yIn: 13 });

describe("the speakers get zones and power in one press", () => {
  const whole = () => school([...many(10, CLASS), ...many(4, { sheet: "B1", at: "Main Hall" }), ...many(6, { sheet: "B1", at: "Gym", block: "block-hrn" }), ...many(8, UP), ...many(2, { sheet: "B2", at: "Exterior North" })]);

  it("zones them by closet and room, and sizes an amplifier in each closet", () => {
    const doc = place(whole());
    expect(zonesOf(doc)).toEqual([
      "1 Classrooms Floor 1: 10 at 20 W on AMP-1-01",
      "2 Halls Floor 1: 4 at 8 W on AMP-1-01",
      "3 Gym Floor 1: 6 at 45 W on AMP-1-01",
      "4 Rooms Floor 2: 8 at 16 W on AMP-2-01",
      "5 Outdoor Floor 2: 2 at 2 W on AMP-2-01",
    ]);
    expect(gear(doc)).toEqual([
      "PA-1-01 blank in MDF: ",
      "AMP-1-01 NQ-A4060-G2 in MDF: 1 Classrooms Floor 1, 2 Halls Floor 1, 3 Gym Floor 1",
      "AMP-2-01 NQ-A4060-G2 in IDF 1: 4 Rooms Floor 2, 5 Outdoor Floor 2",
    ]);
    expect(pagingChecks(doc as never).filter((one) => /zone|amplif|channel|head end/i.test(JSON.stringify(one)))).toEqual([]);
    expect(placesSomething(pagingPlaces(doc))).toBe(false);
    expect(() => place(doc)).toThrow(/Every speaker has its zone/);
  });

  it("tells Survey which amplifier channel each speaker lands on", () => {
    const doc = place(whole());
    const landing = landingsOf(doc);
    expect(landing(tagged(doc, "SPK-1-01"))).toEqual({ closet: "MDF", panel: "AMP-1-01", port: "Ch 3, Zone 1 Classrooms Floor 1" });
    expect(landing(tagged(doc, "HRN-1-01"))).toEqual({ closet: "MDF", panel: "AMP-1-01", port: "Ch 1, Zone 3 Gym Floor 1" });
  });

  it("draws each zone once on the riser, none as existing wiring", () => {
    const doc = place(whole());
    const amp = tagged(doc, "AMP-1-01");
    expect(zonesOnExistingWiring(doc as never, amp)).toEqual([]);
    const listed = set(doc, "AMP-1-01", "zone", `${deviceField(amp, "zone")}, 9 Old Wing @ 25 V`);
    // Gym takes the bridged pair, so a fourth 25 V zone has no output left and keeps its place in the list.
    expect(zonesOnExistingWiring(listed as never, tagged(listed, "AMP-1-01")).map((one) => one.name.replace(/ @.*/, ""))).toEqual(["9 Old Wing"]);
  });

  it("feeds one or two zones from the head end's own amplifier", () => {
    const doc = place(school([...many(3, CLASS), ...many(2, { sheet: "B1", at: "Main Hall" })]));
    expect(gear(doc)).toEqual(["PA-1-01 blank in MDF: 1 Classrooms, 2 Halls"]);
    expect(zonesOf(doc)).toEqual(["1 Classrooms: 3 at 6 W on PA-1-01", "2 Halls: 2 at 4 W on PA-1-01"]);
  });

  it("keeps the zone and tap someone typed, and puts a new speaker in the zone it belongs to", () => {
    const start = place(school([{ ...CLASS, zone: "7 Main Office", tap: "4 W @ 25 V" }, CLASS]));
    expect(zonesOf(start)).toEqual(["7 Main Office: 2 at 6 W on PA-1-01"]);
    const more = place(speaker(speaker(start, CLASS, 5), { sheet: "B1", at: "Gym" }, 6));
    expect(zonesOf(more)).toEqual(["7 Main Office: 3 at 8 W on PA-1-01", "8 Gym: 1 at 2 W on PA-1-01"]);
    expect(gear(more)).toHaveLength(1);
  });

  it("gives a zone someone typed its amplifier, and leaves a head end it has alone", () => {
    const doc = place(drop(school([{ ...CLASS, zone: "1 Halls" }]), "block-pa"));
    expect(gear(doc)).toEqual(["PA-1-01 blank in MDF: 1 Halls"]);
  });

  it("splits a zone past the biggest amplifier", () => {
    const doc = place(school(many(20, { sheet: "B1", at: "Gym", block: "block-hrn", tap: "30 W @ 70 V" })));
    expect(zonesOf(doc).map((one) => one.replace(/ on .*/, ""))).toEqual(["1 Gym: 16 at 480 W", "2 Gym: 4 at 120 W"]);
    expect(zonesOf(doc).join()).not.toContain("none");
  });

  it("gives zones only on the owner's old head end, on another maker's amplifier, and to network speakers", () => {
    let old = set(drop(school([CLASS]), "block-pa"), "PA-1-01", "model", "Bogen Multicom 2000");
    old = place(step(old, { type: "setDeviceStatus", deviceIds: [tagged(old, "PA-1-01").id], status: "existing" }));
    expect(gear(old)).toEqual(["PA-1-01 Bogen Multicom 2000 in MDF: "]);
    // The old line's voltage is not Plot's to pick, so the speaker keeps its own tap.
    expect(zonesOf(old)[0]).toContain("1 Classrooms: 1 at 1 W");
    const other = place(set(drop(school([CLASS]), "block-amp"), "AMP-1-01", "model", "Crown CDi 1000"));
    expect(gear(other)).toEqual(["AMP-1-01 Crown CDi 1000 in MDF: "]);
    expect(zonesOf(other)[0]).toContain("1 Classrooms: 1 at 1 W on none");
    const ip = place(school(many(3, { ...CLASS, block: "block-ips" })));
    expect(gear(ip)).toEqual([]);
    expect(deviceField(tagged(ip, "IPS-1-01"), "zone")).toBe("1 Classrooms");
  });

  it("puts the gear in Unplaced when its closet is on no plan", () => {
    const job = schoolJob(1, { cameras: 0, doors: 0 });
    const doc = place(speaker(withClosets({ ...job, stencil: withEdcBlockDefaults(job.stencil) }, [{ id: "mdf", name: "MDF", floor: 1 }]), CLASS));
    expect(gear(doc)).toEqual(["PA-1-01 blank in MDF: 1 Classrooms"]);
    expect(tagged(doc, "PA-1-01").placement.kind).toBe("unplaced");
  });

  it("asks for a closet first", () => {
    const job = schoolJob(1, { cameras: 0, doors: 0 });
    const doc = speaker({ ...job, stencil: withEdcBlockDefaults(job.stencil) }, CLASS);
    expect(placesSomething(pagingPlaces(doc))).toBe(false);
    expect(() => place(doc)).toThrow(/Add a closet first/);
  });

  it("reads the room from the Location", () => {
    const rows: [string, string][] = [["Gym", "Gym"], ["Gym Office", "Rooms"], ["Main Gymnasium", "Gym"], ["Cafeteria", "Cafeteria"], ["2nd Floor Corridor", "Halls"], ["Stair 3", "Halls"], ["Hall Storage", "Halls"], ["Boys WC 104", "Halls"], ["Girls Toilet", "Halls"], ["Roof Corridor", "Halls"], ["Roof stair, indoor", "Halls"], ["Roof", "Outdoor"], ["Field House", "Gym"], ["Exterior stair", "Outdoor"], ["Exterior by gym", "Outdoor"], ["Lecture Hall", "Auditorium"], ["Room 12", "Rooms"], ["", "Rooms"]];
    for (const [words, area] of rows) expect([words, areaOf(words)]).toEqual([words, area]);
    expect(areaOf("", true)).toBe("Horns");
  });

  it("says it on the Next card, then moves on", () => {
    const doc = whole();
    expect(card(doc)).toMatch(/data-next-place-amps[^>]*>Give 30 speakers zones and power</);
    expect(card(doc)).toContain("Plot puts them in 5 zones by closet and room. It adds a PA head end and 2 amplifiers in MDF and IDF 1.");
    expect(card(place(doc))).not.toContain("data-next-place-amps");
  });
});
