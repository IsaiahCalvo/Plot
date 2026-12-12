import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { noteText, resolveRef } from "../src/document/note-refs.ts";
import { filterChoices, refChoices } from "../src/document/note-ref-choices.ts";
import { findTypedNumbers, liveEdits, liveMadeWords, makeLivePlan } from "../src/document/note-refs-live.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

/** Slice 15's two leftovers: the reference picker's list and "Make page numbers live". */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const notesOf = (doc: PlotDocument, sheetId: string) => allSheets(doc).find((sheet) => sheet.id === sheetId)!.notes!.notes;

/** The riser moves one number up: a Sheet of his goes first in Section C. */
function renumberRiser(doc: PlotDocument): PlotDocument {
  let next = run(doc, { type: "createSheet", section: "C" });
  const mine = allSheets(next).filter((sheet) => sheet.id.startsWith("C") && sheet.kind !== "riser").at(-1)!;
  next = run(next, { type: "moveSheet", sheetId: mine.id, section: "C", index: 0 });
  return run(next, { type: "renumberSheets", section: "C" });
}

/** B01 with old typed notes: a riser, a wall, a range, a page shared by several Typicals, a Typical named. */
function oldNotes(): PlotDocument {
  return run(
    sample(),
    { type: "addNoteItem", sheetId: "B1", text: "See C01 for the riser." },
    { type: "addNoteItem", sheetId: "B1", text: "Rack in the MDF, see G02." },
    { type: "addNoteItem", sheetId: "B1", text: "Camera details on O01 through O02." },
    { type: "addNoteItem", sheetId: "B1", text: "Door hardware on L01." },
    { type: "addNoteItem", sheetId: "B1", text: "Typical A2 is on L01. Cat6 C1 is not a page; nor is Z99." },
  );
}

describe("the picker's pages", { timeout: 60_000 }, () => {
  it("lists the set's pages by what they are, with what each prints", () => {
    const choices = refChoices(sample());
    const by = (token: string) => choices.find((item) => item.token === token)!;
    expect(by("{sheet:riser}").prints).toBe("C01");
    expect(by("{sheet:legend}").prints).toBe("A02");
    expect(by("{sheet:list}").label).toBe("Drawing List");
    expect(by("{sheet:typical:A1}").prints).toBe("L01");
    expect(by("{sheet:wall:MDF}").prints).toBe("G02");
    expect(by("{sheets:O}").prints).toBe("O01 through O02");
    expect(by("{sheet:schedule:cable:1}").label).toBe("Cable Schedule 1 of 2");
    // The riser and MDF pages are named once, by role, not again by key.
    expect(choices.some((item) => item.token === "{sheet:riser:1}" || item.token === "{sheet:wall:closet-mdf}")).toBe(false);
    expect(filterChoices(choices, "ris").map((item) => item.token)).toEqual(["{sheet:riser}", "{sheets:C}"]);
    expect(filterChoices(choices, "mdf wall").map((item) => item.token)).toEqual(["{sheet:wall:MDF}"]);
    expect(filterChoices(choices, "g02")[0]!.token).toBe("{sheet:wall:MDF}");
    expect(filterChoices(choices, "zzzz")).toEqual([]);
  });

  it("marks a draft page and prints its number as a draft", () => {
    const doc = run(sample(), { type: "setSheetInSet", sheetId: "C1", inSet: false });
    const riser = refChoices(doc).find((item) => item.token === "{sheet:riser}")!;
    expect(riser).toMatchObject({ draft: true, prints: "C01" });
  });

  it("finds a Typical's detail page (it used to print plain words)", () => {
    expect(resolveRef(sample(), "sheet", "typical:A1")).toEqual({ text: "L01", ok: true });
  });
});

describe("make page numbers live", () => {
  it("makes the sure ones live and asks about the rest", () => {
    const doc = oldNotes();
    const plan = makeLivePlan(doc);
    const made = plan.made.map((find) => `${find.typed}=${find.certain!.token}`);
    expect(made).toEqual(["C01={sheet:riser}", "G02={sheet:wall:MDF}", "O01 through O02={sheets:O}", "L01={sheet:typical:A2}"]);
    expect(plan.ask.map((find) => find.typed)).toEqual(["L01"]);
    expect(plan.ask[0]!.choices.map((item) => item.token)).toContain("{sheet:detail:door:1}");
    expect(liveMadeWords(plan.made[0]!)).toMatch(/^Keynote \d+ on B01: C01 now follows the riser\.$/);
    const next = run(doc, { type: "makeNotesLive", edits: plan.edits });
    const texts = notesOf(next, "B1").map((note) => note.text);
    expect(texts).toContain("See {sheet:riser} for the riser.");
    expect(texts).toContain("Camera details on {sheets:O}.");
    expect(texts).toContain("Typical A2 is on {sheet:typical:A2}. Cat6 C1 is not a page; nor is Z99.");
    expect(next.notesLive).toBe(true);
    // Nothing is found twice.
    expect(makeLivePlan(next).made).toEqual([]);
  });

  it("follows the riser through a renumber after converting", () => {
    const doc = oldNotes();
    const next = renumberRiser(run(doc, { type: "makeNotesLive", edits: makeLivePlan(doc).edits }));
    const riser = drawingNumber(allSheets(next).find((sheet) => sheet.kind === "riser")!.id);
    expect(riser).toBe("C02");
    const note = notesOf(next, "B1").find((item) => item.text === "See {sheet:riser} for the riser.")!;
    expect(noteText(next, note.text)).toBe("See C02 for the riser.");
  });

  it("puts a picked page in for an asked one", () => {
    const doc = oldNotes();
    const ask = makeLivePlan(doc).ask[0]!;
    const [edit] = liveEdits(doc, [{ find: ask, token: "{sheet:detail:door:1}" }]);
    expect(edit!.text).toBe("Door hardware on {sheet:detail:door:1}.");
  });

  it("leaves a number that names a draft or no page", () => {
    const doc = run(oldNotes(), { type: "setSheetInSet", sheetId: "C1", inSet: false });
    expect(findTypedNumbers(doc).some((find) => find.typed === "C01")).toBe(false);
  });

  it("keeps the mark through a save, and a new job starts marked", () => {
    const doc = run(oldNotes(), { type: "makeNotesLive", edits: [] });
    expect(parsePlot(serializePlot(doc)).notesLive).toBe(true);
    const { notesLive: _gone, ...old } = doc;
    expect(parsePlot(serializePlot(old as PlotDocument)).notesLive).toBeUndefined();
    expect(newProjectDocument({ name: "Fresh" }).notesLive).toBe(true);
  });
});

describe("plot sheet notes --make-live", () => {
  it("shows with --dry-run, then saves the sure ones in one step", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-live-"));
    try {
      mkdirSync(path.join(root, "Live"));
      const { notesLive: _gone, ...old } = oldNotes();
      saveNewPlot({ document: old as PlotDocument, path: path.join(root, "Live", "Live.plt") });
      const dry = (await runCommand(root, ["sheet", "notes", "Live", "--make-live", "--dry-run"])) as { ok: true; result: { made: { token: string }[]; ask: { choices: unknown[] }[] } };
      expect(dry.ok).toBe(true);
      expect(dry.result.made).toHaveLength(4);
      expect(dry.result.ask[0]!.choices.length).toBeGreaterThan(1);
      const listed = (await runCommand(root, ["sheet", "notes", "Live", "B01", "--list"])) as { ok: true; result: { notes: { text: string }[] } };
      expect(listed.result.notes.some((note) => note.text === "See C01 for the riser.")).toBe(true);
      const done = (await runCommand(root, ["sheet", "notes", "Live", "--make-live"])) as { ok: true; result: { made: unknown[] } };
      expect(done.ok).toBe(true);
      expect(done.result.made).toHaveLength(4);
      const after = (await runCommand(root, ["sheet", "notes", "Live", "B01", "--list"])) as { ok: true; result: { notes: { text: string; prints?: string }[] } };
      expect(after.result.notes.find((note) => note.text === "See {sheet:riser} for the riser.")!.prints).toBe("See C01 for the riser.");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
