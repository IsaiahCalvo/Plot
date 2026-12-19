// Bughunt 32: bughunt 31's left item 2, then a fresh workflow (docs/ui/build-v4/BUGHUNT-32.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { jobDoors } from "../src/document/panel-layout/doors.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";
import { tagsChangedSinceIssue } from "../src/document/cable-tag-changes.ts";
import { allSheets } from "../src/document/sheet.ts";
import { drawNotesFrame } from "../src/document/print-notes.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { noteText } from "../src/document/note-refs.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

beforeAll(() => {
  sample();
}, 180000);

/** A new card reader dropped beside CR-1-02 on B01, as Ctrl V or the Blocks panel adds one. */
function withNewReader(document: PlotDocument): PlotDocument {
  const cr = document.devices.find((device) => device.name === "CR-1-02")!;
  if (cr.placement.kind !== "placed") throw new Error("CR-1-02 is not placed");
  const action = { type: "dropDevice", sheetId: cr.placement.sheetId, blockId: "block-cr", xIn: cr.placement.xIn + 3, yIn: cr.placement.yIn } as PlotAction;
  return applyAction({ document, action });
}

const doorNames = (document: PlotDocument): Record<string, string> =>
  Object.fromEntries(jobDoors(document as never).map((door) => [door.lead.name, door.name]));

describe("bughunt 32: a new door after an issue", { timeout: 60000 }, () => {
  it("gives a door added after an issue the next free number, so the intercom door keeps D-1-07", () => {
    expect(doorNames(sample())["IC-1-01"]).toBe("D-1-07");
    const next = withNewReader(sample());
    const names = doorNames(next);
    expect(names["CR-1-07"]).toBe("D-1-08");
    expect(names["IC-1-01"]).toBe("D-1-07");
  });

  it("leaves Issue no cable labels to replace", () => {
    const next = withNewReader(sample());
    expect(tagsChangedSinceIssue(next as never).changes).toEqual([]);
  });

  it("prints one name per door on the Access Control Point Schedule", () => {
    const doors = accessDoors(withNewReader(sample()) as never);
    const byLead = Object.fromEntries(doors.map((door) => [door.lead.name, door.door]));
    expect(byLead["CR-1-07"]).toBe("D-1-08");
    expect(byLead["IC-1-01"]).toBe("D-1-07");
    expect(new Set(doors.map((door) => door.door)).size).toBe(doors.length);
  });

  it("numbers doors as before when the set has not gone out", () => {
    const names = doorNames(withNewReader({ ...sample(), issues: [] } as PlotDocument));
    expect(names["CR-1-07"]).toBe("D-1-07");
    expect(names["IC-1-01"]).toBe("D-1-08");
  });
});

const b01 = (document: PlotDocument) => allSheets(document).find((sheet) => sheet.id === "B1")!;
const note = (document: PlotDocument, at: number) => b01(document).notes!.notes[at]!;

describe("bughunt 32: the Notes", { timeout: 60000 }, () => {
  it("closes up the note numbers when you delete a note", () => {
    const doc = applyAction({ document: sample(), action: { type: "deleteNote", sheetId: "B1", noteId: note(sample(), 1).id } });
    expect(b01(doc).notes!.notes.map((item) => item.number)).toEqual([1, 2]);
    const more = applyAction({ document: doc, action: { type: "addNoteItem", sheetId: "B1", text: "Field verify." } });
    expect(b01(more).notes!.notes.map((item) => item.number)).toEqual([1, 2, 3]);
  });

  it("prints the last line of a note whose live page numbers run longer than you typed", () => {
    // "{sheets:L}" prints "L01 through L02": the typed words fit one line, the printed ones take two.
    const text = "See {sheets:L} and then pull each cable to its closet and label it.";
    const doc = applyAction({ document: sample(), action: { type: "editNote", sheetId: "B1", noteId: note(sample(), 2).id, text } });
    const page = new PdfPageBuilder();
    drawNotesFrame(page, b01(doc), false, (words) => noteText(doc as never, words, b01(doc)));
    const ops = page.build().operators as string;
    const clip = /([\d.]+) ([\d.]+) m ([\d.]+) ([\d.]+) l ([\d.]+) ([\d.]+) l ([\d.]+) ([\d.]+) l W n/.exec(ops)!;
    const bottom = Math.min(...[2, 4, 6, 8].map((at) => Number(clip[at])));
    const lines = [...ops.matchAll(/([\d.]+) ([\d.]+) Td\s+\((.*?)\) Tj/g)].map((m) => ({ y: Number(m[2]), text: m[3]! }));
    const last = lines.find((line) => line.text.includes("label it."));
    expect(last).toBeDefined();
    expect(last!.y).toBeGreaterThan(bottom);
  });

  it("prints no lone Note: heading once every note is gone", () => {
    let doc = sample();
    while (b01(doc).notes!.notes.length > 0) doc = applyAction({ document: doc, action: { type: "deleteNote", sheetId: "B1", noteId: note(doc, 0).id } });
    const page = new PdfPageBuilder();
    drawNotesFrame(page, b01(doc));
    expect(page.build().operators as string).not.toContain("(Note:) Tj");
  });
});
