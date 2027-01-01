import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { historyLabel } from "../src/document/history.ts";
import { scheduleRowHits } from "../src/document/page-sources.ts";
import { resolveRef } from "../src/document/note-refs.ts";
import { detailSheetPlacements } from "../src/document/print-details.ts";
import { isScheduleAlone } from "../src/document/schedule-placement.ts";
import { SHARE_GAP_IN, setScheduleBlocks, setScheduleKindOfSheet, setScheduleKindsOnSheet, setScheduleRiders, setScheduleSheetItems, setScheduleSheetsOf } from "../src/document/set-schedules/sheets.ts";

/**
 * Short schedules of one Section share a Sheet (2026-11-09), as Schneider's small packages stack
 * theirs down one sheet (Columbia SEC-I02, N01; Galaxy fitout "ACS Schedules").
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const step = (document: PlotDocument, action: Action): PlotDocument => applyAction({ document, action });
/** These tests look at one Section's own packing: the schedules of other Sections keep their own Sheets (by default a short one rides G's Sheet, guest-schedules.test.ts and patching-ride.test.ts). */
const alone = (document: PlotDocument): PlotDocument => (["camera", "access", "av", "intrusion", "patching"] as const).reduce((doc, kind) => applyAction({ document: doc, action: { type: "setScheduleAlone", kind, alone: true } }), document);
const job = (): PlotDocument => alone(step(createProject({ name: "Shared Sheets" }), { type: "createSheet", section: "B", buildingFloor: 1 }));
const drop = (document: PlotDocument, blockId: string, xIn: number, yIn = 3): PlotDocument => step(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const inG = (doc: PlotDocument): string[] => allSheets(doc).filter((one) => one.id.startsWith("G")).map((one) => `${one.id} ${one.titleBlock.drawingTitle}`);
const titles = (doc: PlotDocument, id: string): string[] =>
  setScheduleSheetItems(doc, sheet(doc, id)).flatMap((item) => (item.kind === "text" && item.bold && /Schedule$|Bill of Materials$|List$/.test(item.text) ? [item.text] : []));
const issue = (sheetIds?: string[]): Action => ({ type: "recordIssue", issue: { number: "0", date: "11/09/26", description: "Submittal", basis: "", by: "IC", ...(sheetIds ? { sheetIds } : {}) } });

describe("short schedules of one Section share a Sheet", () => {
  it("puts a one-camera job's Cable Schedule and Bill of Materials on one G Sheet, the second under the first", () => {
    const doc = drop(job(), "block-c", 4);
    expect(inG(doc)).toEqual(["G1 Schedules"]);
    const g1 = sheet(doc, "G1");
    expect(g1.generated).toMatchObject({ recipe: "schedule", key: "schedule:cable:1", title: "Schedules" });
    expect(setScheduleKindsOnSheet(g1)).toEqual(["cable", "bom"]);
    expect(titles(doc, "G1")).toEqual(["Cable Schedule", "Block Count and Bill of Materials"]);
    expect(setScheduleSheetsOf(allSheets(doc), "bom").map((one) => one.id)).toEqual(["G1"]);
  });

  it("leaves Schneider's gap between them: 9 pt on 11x17 from a table's foot to the next title band", () => {
    const doc = drop(job(), "block-c", 4);
    const [cable, bom] = setScheduleBlocks(doc, sheet(doc, "G1"));
    const rules = setScheduleSheetItems(doc, sheet(doc, "G1")).flatMap((item) => (item.kind === "rule" && item.y1 < bom!.y ? [Math.max(item.y1, item.y2)] : []));
    expect(cable!.y).toBe(0);
    expect(bom!.y - Math.max(...rules)).toBeCloseTo(SHARE_GAP_IN, 5);
    expect(SHARE_GAP_IN * 72 * (11 / 24)).toBeCloseTo(9, 5);
  });

  it("knows each row's own schedule, so a double-click opens the right table", () => {
    const doc = drop(job(), "block-c", 4);
    const hits = scheduleRowHits(doc, sheet(doc, "G1"));
    expect([...new Set(hits.map((hit) => hit.kind))]).toEqual(["cable", "bom"]);
    const bomTop = setScheduleBlocks(doc, sheet(doc, "G1"))[1]!.y;
    expect(hits.filter((hit) => hit.kind === "bom").every((hit) => hit.y > bomTop)).toBe(true);
    expect(hits.filter((hit) => hit.kind === "cable").every((hit) => hit.y < bomTop)).toBe(true);
  });

  it("keeps a schedule too long for one page on its own Sheets; only its last page takes a short one that follows", () => {
    let doc = job();
    for (let n = 0; n < 170; n += 1) doc = drop(doc, "block-c", 2 + (n % 20), 2 + Math.floor(n / 20) * 2);
    const cable = allSheets(doc).filter((one) => setScheduleKindOfSheet(one) === "cable");
    expect(cable.length).toBeGreaterThan(1);
    // Look pass 5: a long table's last page stood part empty while a short one took a Sheet (Davion K01).
    expect(cable.slice(0, -1).every((one) => setScheduleRiders(one).length === 0)).toBe(true);
    expect(cable[0]!.titleBlock.drawingTitle).toMatch(/^Cable Schedule 1 of /);
    expect(cable.at(-1)!.titleBlock.drawingTitle).toMatch(/^Cable Schedule \d+ of /);
    const riders = setScheduleRiders(cable.at(-1)!);
    const blocks = setScheduleBlocks(doc, cable.at(-1)!);
    expect(blocks.map((block) => block.kind)).toEqual(["cable", ...riders]);
    expect(blocks[0]!.page).toBe(cable.length - 1);
    // Whatever rides starts under the last page's rows, and nothing rides twice.
    for (const [index, block] of blocks.entries()) if (index > 0) expect(block.y).toBeGreaterThan(blocks[index - 1]!.y);
    for (const kind of riders) expect(allSheets(doc).filter((one) => setScheduleKindOfSheet(one) === kind)).toEqual([]);
    // Given its own Sheets, it takes none.
    const alone = step(doc, { type: "setScheduleAlone", kind: "cable", alone: true });
    expect(allSheets(alone).filter((one) => setScheduleKindOfSheet(one) === "cable").every((one) => setScheduleRiders(one).length === 0)).toBe(true);
  }, 60_000);
});

describe("his own Sheet for one schedule", () => {
  it("splits a schedule onto its own Sheet and lets it share again, each one undo step with its own name", () => {
    let doc = drop(job(), "block-c", 4);
    doc = step(doc, { type: "setScheduleAlone", kind: "bom", alone: true });
    expect(inG(doc)).toEqual(["G1 Cable Schedule", "G2 Block Count and Bill of Materials"]);
    expect(isScheduleAlone(doc, "bom")).toBe(true);
    // It stays split through later edits and a save.
    doc = parsePlot(serializePlot(drop(doc, "block-c", 8)));
    expect(inG(doc)).toEqual(["G1 Cable Schedule", "G2 Block Count and Bill of Materials"]);
    doc = step(doc, { type: "setScheduleAlone", kind: "bom", alone: false });
    expect(inG(doc)).toEqual(["G1 Schedules"]);
    expect(historyLabel({ type: "setScheduleAlone", kind: "bom", alone: true })).toBe("Give the Block Count and Bill of Materials its own Page");
    expect(historyLabel({ type: "setScheduleAlone", kind: "bom", alone: false })).toBe("Let the Block Count and Bill of Materials share a Page");
  });

  it("refuses a table that is no set schedule", () => {
    expect(() => step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "cableTypes", alone: true })).toThrow(/Only a set schedule, the Board Schedule or the existing walls share a Page/);
  });

  it("keeps a Sheet that holds his typed title out of the sharing", () => {
    let doc = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "bom", alone: true });
    const raw = JSON.parse(serializePlot(doc));
    for (const section of raw.sections) for (const one of section.sheets) if (one.id === "G2") one.titleBlock.drawingTitle = "Materials, Owner Furnished";
    raw.schedulesOff = raw.schedulesOff.filter((mark: string) => mark !== "=bom");
    doc = drop(parsePlot(JSON.stringify(raw)), "block-c", 8);
    expect(inG(doc)).toEqual(["G1 Cable Schedule", "G2 Materials, Owner Furnished"]);
  });

  it("takes every schedule on a shared Sheet off the set when he deletes the Sheet", () => {
    let doc = drop(job(), "block-c", 4);
    doc = step(doc, { type: "deleteSheet", sheetId: "G1", devices: "unplace" });
    expect(doc.schedulesOff).toEqual(expect.arrayContaining(["cable", "bom"]));
    expect(inG(drop(doc, "block-c", 8))).toEqual([]);
  });
});

describe("a recorded revision follows a schedule to the Sheet it prints on", () => {
  it("lists both Sheets once a schedule that went out on a shared Sheet gets its own", () => {
    let doc = step(drop(job(), "block-c", 4), issue());
    expect(doc.issues![0]!.sheetIds).toContain("G1");
    doc = step(doc, { type: "setScheduleAlone", kind: "bom", alone: true });
    expect(doc.issues![0]!.sheetIds.filter((id) => id.startsWith("G"))).toEqual(["G1", "G2"]);
  });

  it("moves a schedule's revision onto the Sheet it comes to share", () => {
    let doc = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "bom", alone: true });
    doc = step(doc, issue(["B1", "G2"]));
    doc = step(doc, { type: "setScheduleAlone", kind: "bom", alone: false });
    expect(inG(doc)).toEqual(["G1 Schedules"]);
    expect(doc.issues![0]!.sheetIds).toEqual(["B1", "G1"]);
  });

  it("packs a job saved before sharing when it opens, and its revision follows", () => {
    let doc = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "bom", alone: true });
    doc = step(doc, issue(["B1", "G1", "G2", "N1"]));
    const raw = JSON.parse(serializePlot(doc));
    raw.schedulesOff = raw.schedulesOff.filter((mark: string) => mark !== "=bom");
    const opened = parsePlot(JSON.stringify(raw));
    expect(inG(opened)).toEqual(["G1 Schedules"]);
    expect(opened.issues![0]!.sheetIds).toEqual(["B1", "G1", "N1"]);
    // And it reads back the same.
    expect(inG(parsePlot(serializePlot(opened)))).toEqual(["G1 Schedules"]);
    expect(setScheduleRiders(sheet(parsePlot(serializePlot(opened)), "G1"))).toEqual(["bom"]);
  });
});

describe("a note that points at a schedule sharing a Sheet", () => {
  it("names the Sheet the schedule prints on, with or without its page number, for every kind that rides", () => {
    const doc = drop(job(), "block-c", 4);
    expect(setScheduleRiders(sheet(doc, "G1"))).toEqual(["bom"]);
    expect(resolveRef(doc, "sheet", "schedule:bom")).toMatchObject({ text: "G01", ok: true });
    expect(resolveRef(doc, "sheet", "schedule:bom:1")).toMatchObject({ text: "G01", ok: true });
    expect(resolveRef(doc, "sheet", "schedule:cable")).toMatchObject({ text: "G01", ok: true });
    // A schedule with no rows is on no Sheet, and a second page that does not exist is still nothing.
    expect(resolveRef(doc, "sheet", "schedule:zones").ok).toBe(false);
    expect(resolveRef(doc, "sheet", "schedule:bom:2").ok).toBe(false);
  });

  it("follows the schedule back to its own Sheet", () => {
    const doc = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "bom", alone: true });
    expect(resolveRef(doc, "sheet", "schedule:bom")).toMatchObject({ text: "G02", ok: true });
  });

  it("names G01 for the Board Schedule under the Enclosure Schedule", () => {
    const doc = drop(drop(job(), "block-acp", 4), "block-cr", 8);
    expect(resolveRef(doc, "sheet", "boardSchedule:1")).toMatchObject({ text: "G01", ok: true });
    const own = step(doc, { type: "setScheduleAlone", kind: "board", alone: true });
    expect(resolveRef(own, "sheet", "boardSchedule:1")).toMatchObject({ text: "H01", ok: true });
  });
});

describe("the Enclosure Schedule leads Section G's shared Sheet", () => {
  const acs = (): PlotDocument => drop(drop(job(), "block-acp", 4), "block-cr", 8);

  it("stacks the short G schedules under it on G01, named for them all", () => {
    const doc = acs();
    expect(inG(doc)).toEqual(["G1 Schedules", "G2 Wall Layouts"]); // a page with no rack is "Wall Layouts", as Galaxy SEC-G01-P1 (owner OK 2026-12-02)
    const g1 = sheet(doc, "G1");
    expect(g1.generated).toMatchObject({ recipe: "enclosureSchedule", key: "enclosure" });
    expect(setScheduleRiders(g1)).toEqual(["cable", "bom"]);
    const items = detailSheetPlacements(doc as never, g1);
    // The Enclosure Schedule, the Board Schedule's tables under it, then the set schedules.
    expect(items.map((item) => item.kind)).toEqual(["generated", "generated", "schedule"]);
    const under = items.flatMap((item) => (item.kind === "schedule" ? item.items : []));
    const first = Math.min(...under.flatMap((item) => (item.kind === "text" ? [item.y] : [])));
    // Under the Enclosure Schedule's last row, never over it.
    expect(first).toBeGreaterThan(setScheduleBlocks(doc, g1)[0]!.y);
    expect(setScheduleBlocks(doc, g1)[0]!.y).toBeGreaterThan(0.5);
  });

  it("goes back to its own name when the schedules under it get their own Sheets", () => {
    let doc = step(acs(), { type: "setScheduleAlone", kind: "cable", alone: true });
    doc = step(doc, { type: "setScheduleAlone", kind: "bom", alone: true });
    // The Board Schedule still sits under it, so the Sheet still names them all.
    expect(inG(doc)[0]).toBe("G1 Schedules");
    doc = step(doc, { type: "setScheduleAlone", kind: "board", alone: true });
    expect(inG(doc)).toEqual(["G1 Enclosure Schedule", "G2 Wall Layouts", "G3 Cable Schedule", "G4 Block Count and Bill of Materials"]); // a page with no rack is "Wall Layouts", as Galaxy SEC-G01-P1 (owner OK 2026-12-02)
    expect(setScheduleRiders(sheet(doc, "G1"))).toEqual([]);
  });

  it("keeps a recorded revision on the shared Sheet when the schedules split off", () => {
    let doc = step(acs(), issue());
    doc = step(doc, { type: "setScheduleAlone", kind: "bom", alone: true });
    expect(inG(doc)).toEqual(["G1 Schedules", "G2 Wall Layouts", "G3 Block Count and Bill of Materials"]); // a page with no rack is "Wall Layouts", as Galaxy SEC-G01-P1 (owner OK 2026-12-02)
    expect(doc.issues![0]!.sheetIds.filter((id) => id.startsWith("G"))).toEqual(["G1", "G2", "G3"]);
  });
});
