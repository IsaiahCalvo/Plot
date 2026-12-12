import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { isPatchingSheet } from "../src/document/patching.ts";
import { PATCHING_FILL_IN_NOTE } from "../src/document/patching-print.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { resolveRef } from "../src/document/note-refs.ts";
import { carriesPatching, patchingRide, setScheduleSheetItems } from "../src/document/set-schedules/sheets.ts";

/**
 * A short Patching Schedule prints on Section G's schedule Sheet (2026-11-09, look pass 4 and the
 * Elm Street walk): one row sat alone on D01 on nine jobs. Galaxy fitout P1's "ACS Schedules"
 * gathers the short tables on one sheet.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const step = (document: PlotDocument, action: Action): PlotDocument => applyAction({ document, action });
const job = (): PlotDocument => step(createProject({ name: "Patching" }), { type: "createSheet", section: "B", buildingFloor: 1 });
const drop = (document: PlotDocument, blockId: string, xIn: number, yIn = 3): PlotDocument => step(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const own = (doc: PlotDocument): string[] => allSheets(doc).filter(isPatchingSheet).map((one) => one.id);
const words = (doc: PlotDocument, id: string): string[] => setScheduleSheetItems(doc, sheet(doc, id)).flatMap((item) => (item.kind === "text" ? [item.text] : []));

describe("a short Patching Schedule rides Section G's schedule Sheet", () => {
  it("prints a one-camera job's Patching Schedule under G01's tables, with no D01", () => {
    const doc = drop(job(), "block-c", 4);
    expect(own(doc)).toEqual([]);
    expect(patchingRide(doc)).not.toBeNull();
    expect(carriesPatching(doc, sheet(doc, "G1"))).toBe(true);
    const printed = words(doc, "G1");
    expect(printed).toContain("Patching Schedule");
    expect(printed).toContain("Switch port");
    expect(printed).toContain("C-1-01");
    // The worksheet's blank columns still say what they are for.
    expect(printed).toContain(PATCHING_FILL_IN_NOTE);
    expect(sheet(doc, "G1").titleBlock.drawingTitle).toBe("Schedules");
  });

  it("starts under the last table above it and stays inside the page", () => {
    const doc = drop(job(), "block-c", 4);
    const items = setScheduleSheetItems(doc, sheet(doc, "G1"));
    const title = items.find((item) => item.kind === "text" && item.text === "Patching Schedule") as { y: number };
    const above = items.filter((item) => item.kind === "text" && item.bold && /Schedule$|Bill of Materials$/.test(item.text) && item.text !== "Patching Schedule") as { y: number }[];
    expect(above.length).toBeGreaterThan(0);
    for (const one of above) expect(title.y).toBeGreaterThan(one.y);
    expect(patchingRide(doc)!.y).toBeGreaterThan(0);
  });

  it("points a note's {sheet:schedule:patching} at G01, and survives a save", () => {
    const doc = drop(job(), "block-c", 4);
    expect(resolveRef(doc, "sheet", "schedule:patching")).toMatchObject({ text: "G01", ok: true });
    const again = parsePlot(serializePlot(doc));
    expect(own(again)).toEqual([]);
    expect(carriesPatching(again, sheet(again, "G1"))).toBe(true);
  });

  it("gives it D01 when he asks, and lets it ride again", () => {
    const riding = drop(job(), "block-c", 4);
    const split = step(riding, { type: "setScheduleAlone", kind: "patching", alone: true });
    expect(own(split)).toHaveLength(1);
    expect(patchingRide(split)).toBeNull();
    expect(words(split, "G1")).not.toContain("Patching Schedule");
    const back = step(split, { type: "setScheduleAlone", kind: "patching", alone: false });
    expect(own(back)).toEqual([]);
    expect(words(back, "G1")).toContain("Patching Schedule");
  });

  it("takes D01 back once it is a worksheet of many rows, never both and never neither", () => {
    let doc = job();
    for (let n = 0; n < 14; n += 1) {
      doc = drop(doc, "block-c", 2 + n * 0.5);
      expect(own(doc).length === 0, `${n + 1} cameras`).toBe(patchingRide(doc) !== null);
    }
    doc = drop(doc, "block-c", 12, 6);
    expect(patchingRide(doc)).toBeNull();
    expect(own(doc)).toHaveLength(1);
    expect(allSheets(doc).some((one) => carriesPatching(doc, one))).toBe(false);
  });

  it("leaves the set with the schedule: off the set, no Sheet prints it", () => {
    const doc = step(drop(job(), "block-c", 4), { type: "setScheduleInSet", kind: "patching", on: false });
    expect(own(doc)).toEqual([]);
    expect(patchingRide(doc)).toBeNull();
    expect(words(doc, "G1")).not.toContain("Patching Schedule");
  });

  it("keeps a Patching Sheet that holds his notes", () => {
    const split = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "patching", alone: true });
    const [id] = own(split);
    const noted = step(split, { type: "addGeneralNotes", sheetId: id! });
    const back = step(noted, { type: "setScheduleAlone", kind: "patching", alone: false });
    expect(own(back)).toEqual([id]);
    expect(patchingRide(back)).toBeNull();
  });
});
