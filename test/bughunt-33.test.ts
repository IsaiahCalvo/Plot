// Bughunt 33: bughunt 32's left items 1 and 3, then a fresh workflow (docs/ui/build-v4/BUGHUNT-33.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { noteText } from "../src/document/note-refs.ts";
import { makeLivePlan } from "../src/document/note-refs-live.ts";
import { frontItems } from "../src/document/front-layout.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { legendItems, type LegendInput } from "../src/document/front-layout-legend.ts";
import { widthOf, type FrontItem } from "../src/document/front-layout-kit.ts";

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
    expect(madeLive("Camera details on O01 through O02.").after).toBe("Camera details on {sheets:O}.");
    expect(madeLive("Riser is Sheet C01.").after).toBe("Riser is Sheet {sheet:riser}.");
  });

  it("follows a list after one cue word, and stops at the next sentence", () => {
    expect(madeLive("See C01 and G02. Patch at rack A01.").after).toBe("See {sheet:riser} and {sheet:wall:MDF}. Patch at rack A01.");
  });
});

describe("a SEC- range is one Section (bughunt 32 left 3)", { timeout: 60_000 }, () => {
  it("makes SEC-O01 through SEC-O02 the O Section, so a new O page joins it", () => {
    const { doc, after } = madeLive("See SEC-O01 through SEC-O02 for camera details.");
    expect(after).toBe("See {sheets:O} for camera details.");
    const grown = run(doc, { type: "createSheet", section: "O" });
    expect(noteText(grown, after)).toBe("See O01 through O03 for camera details.");
  });

  it("reads a lone SEC- number as its page", () => {
    expect(madeLive("See SEC-C01 for the riser.").after).toBe("See {sheet:riser} for the riser.");
  });
});

describe("the Legend as printed", { timeout: 60_000 }, () => {
  type Text = Extract<FrontItem, { kind: "text" }>;
  const texts = (items: FrontItem[]): Text[] => items.filter((item): item is Text => item.kind === "text");

  it("keeps the Cable Types headers apart and 23AWG – 4P on one line beside the Drawing List", () => {
    const doc = run(sample(), { type: "setFrontCombine", combine: true } as PlotAction);
    const legend = allSheets(doc).find((sheet) => sheet.kind === "legend")!;
    const all = texts(frontItems(doc, legend));
    const maker = all.find((item) => item.text === "Manufacturer")!;
    const part = all.find((item) => item.text === "Part No.")!;
    expect(part.x).toBeGreaterThan(maker.x + widthOf("Manufacturer", maker.sizePt, false) + 0.05);
    expect(all.some((item) => item.text === "23AWG – 4P")).toBe(true);
    expect(all.some((item) => item.text === "23AWG –")).toBe(false);
  });

  it("wraps a long meaning in two Abbreviations lists rather than cutting it off", () => {
    const abbreviations = Array.from({ length: 60 }, (_, index) => ({ code: `X${String(index).padStart(2, "0")}`, meaning: index % 7 === 0 ? "Intermediate Distribution Frame Cabinet" : "Patch Panel" }));
    const input: LegendInput = { symbols: [], abbreviations, labeling: null, cables: [], typicals: [] };
    const all = texts(legendItems(input, 0, 30, 20));
    expect(all.filter((item) => item.text.endsWith("...")).map((item) => item.text)).toEqual([]);
    expect(all.filter((item) => item.text.startsWith("Intermediate"))).toHaveLength(9);
  });

  it("warns at Issue when a cable the set uses would print a blank Legend row", () => {
    const blank = { ...sample(), cableTypes: sample().cableTypes.map((type) => (type.code === "L4" ? { ...type, description: "", application: " ", partNumber: "" } : type)) };
    const words = setWarnings(blank).map(setWarningText);
    expect(words).toContain("Cable L4 prints on the Legend with no description, application or part number. Fill it in on the Cable Types table.");
    expect(setWarnings(sample()).some((warning) => warning.kind === "blankCable")).toBe(false);
  });
});
