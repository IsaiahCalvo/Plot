// Bughunt 33: bughunt 32's left items 1 and 3, then a fresh workflow (docs/ui/build-v4/BUGHUNT-33.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { noteText } from "../src/document/note-refs.ts";
import { makeLivePlan } from "../src/document/note-refs-live.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const notesOf = (doc: PlotDocument, sheetId: string) => allSheets(doc).find((sheet) => sheet.id === sheetId)!.notes!.notes;

beforeAll(() => {
  sample();
}, 180000);

/** B01 with one typed note, made live. */
function madeLive(text: string): { doc: PlotDocument; typed: string[]; after: string } {
  const doc = run(sample(), { type: "addNoteItem", sheetId: "B1", text });
  const plan = makeLivePlan(doc);
  const next = run(doc, { type: "makeNotesLive", edits: plan.edits });
  const note = notesOf(next, "B1").at(-1)!;
  return { doc: next, typed: [...plan.made, ...plan.ask].map((find) => find.typed), after: note.text };
}

describe("make page numbers live reads only page numbers (bughunt 32 left 1)", { timeout: 60_000 }, () => {
  it("leaves a rack or room name alone", () => {
    const { typed, after } = madeLive("Patch at rack A01 in MDF 120.");
    expect(typed).toEqual([]);
    expect(after).toBe("Patch at rack A01 in MDF 120.");
  });

  it("still makes a number live after See, Refer to, on and Sheet", () => {
    expect(madeLive("See C01 for the riser.").after).toBe("See {sheet:riser} for the riser.");
    expect(madeLive("Refer to G02 for the rack.").after).toBe("Refer to {sheet:wall:MDF} for the rack.");
    expect(madeLive("Camera details on O01 through O03.").after).toBe("Camera details on {sheets:O}.");
    expect(madeLive("Riser is Sheet C01.").after).toBe("Riser is Sheet {sheet:riser}.");
  });

  it("follows a list after one cue word, and stops at the next sentence", () => {
    expect(madeLive("See C01 and G02. Patch at rack A01.").after).toBe("See {sheet:riser} and {sheet:wall:MDF}. Patch at rack A01.");
  });
});

describe("a SEC- range is one Section (bughunt 32 left 3)", { timeout: 60_000 }, () => {
  it("makes SEC-O01 through SEC-O03 the O Section, so a new O page joins it", () => {
    const { doc, after } = madeLive("See SEC-O01 through SEC-O03 for camera details.");
    expect(after).toBe("See {sheets:O} for camera details.");
    const grown = run(doc, { type: "createSheet", section: "O" });
    expect(noteText(grown, after)).toBe("See O01 through O04 for camera details.");
  });

  it("reads a lone SEC- number as its page", () => {
    expect(madeLive("See SEC-C01 for the riser.").after).toBe("See {sheet:riser} for the riser.");
  });
});
