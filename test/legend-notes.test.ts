import { inflateSync } from "node:zlib";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { renderIssuePdf } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { legendRows, legendSymbolRows, legendSymbols } from "../src/document/front-data.ts";
import { legendOrderWrites, legendWordsKey } from "../src/document/legend-overrides.ts";
import { noteRefProblems, noteText, resolveNoteText } from "../src/document/note-refs.ts";
import { RISER_NOTE } from "../src/document/general-notes.ts";
import { removeLibraryNote, saveLibraryNote, emptyNotesLibrary, shownNotes, parseNotesLibrary } from "../src/document/notes-library.ts";
import { notesLibraryRoute } from "../src/document/notes-library-api.ts";
import { tableData } from "../src/document/tables/index.ts";
import { actionsForEdits, gridViewOf } from "../src/sheet/schedule-grid-map.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { overrideRows } from "../src/document/overrides-list.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Slice 15 of docs/ui/ux-architecture/BUILD-PLAN.md: Legend rewording, Cable Types table, live note references, notes library. */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));
const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const riserNumber = (doc: PlotDocument): string => drawingNumber(allSheets(doc).find((sheet) => sheet.kind === "riser")!.id);

async function pdfText(doc: PlotDocument): Promise<string> {
  const text = Buffer.from(await renderIssuePdf(doc)).toString("latin1");
  return [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)]
    .map((m) => {
      const raw = Buffer.from(m[1]!, "latin1");
      try {
        return inflateSync(raw).toString("latin1");
      } catch {
        return raw.toString("latin1");
      }
    })
    .join("\n");
}

/** The riser moves one number up: his own Sheet goes first in Section C and the Section renumbers. */
function renumberRiser(doc: PlotDocument): PlotDocument {
  let next = run(doc, { type: "createSheet", section: "C" });
  const mine = allSheets(next).filter((sheet) => sheet.id.startsWith("C") && sheet.kind !== "riser").at(-1)!;
  next = run(next, { type: "moveSheet", sheetId: mine.id, section: "C", index: 0 });
  return run(next, { type: "renumberSheets", section: "C" });
}

describe("Legend rows: his words and his order", () => {
  it("rewords a row, prints it, survives a save, and resets", async () => {
    const doc = sample();
    const row = legendSymbols(doc)[0]!;
    const next = run(doc, { type: "editFront", edit: { field: "legendWords", blockId: row.blockId, words: "  Proximity   card reader " } });
    expect(next.overrides?.[legendWordsKey(row.blockId)]?.value).toBe("Proximity card reader");
    expect(legendSymbolRows(next).rows.some((item) => item.name === "Proximity card reader")).toBe(true);
    expect(overrideRows(next).some((item) => item.words.includes('reads "Proximity card reader"'))).toBe(true);
    const back = parsePlot(serializePlot(next));
    expect(legendRows(back).find((item) => item.blockId === row.blockId)!.name).toBe("Proximity card reader");
    expect(await pdfText(next)).toContain("Proximity card reader");
    // Blank or Plot's own words: no change kept.
    expect(run(next, { type: "editFront", edit: { field: "legendWords", blockId: row.blockId, words: "" } }).overrides?.[legendWordsKey(row.blockId)]).toBeUndefined();
    // Plot's own words are the ones the Legend prints for that row ("Fixed camera, interior (CD53)"), not the Block's name.
    const printed = legendSymbolRows(doc).rows.find((item) => item.blockId === row.blockId)!.plotName;
    expect(run(next, { type: "editFront", edit: { field: "legendWords", blockId: row.blockId, words: printed } }).overrides?.[legendWordsKey(row.blockId)]).toBeUndefined();
    expect(run(next, { type: "resetOverride", key: legendWordsKey(row.blockId) }).overrides?.[legendWordsKey(row.blockId)]).toBeUndefined();
  }, 60_000);

  it("moves a row to the top with one change, and refuses a hidden row", () => {
    const doc = sample();
    const shown = legendSymbols(doc);
    const last = shown.at(-1)!;
    const next = run(doc, { type: "editFront", edit: { field: "legendOrder", blockId: last.blockId, to: 0 } });
    expect(legendSymbols(next)[0]!.blockId).toBe(last.blockId);
    expect(legendSymbols(next).slice(1).map((row) => row.blockId)).toEqual(shown.slice(0, -1).map((row) => row.blockId));
    const hidden = legendRows(doc).find((row) => row.hidden)!;
    expect(() => run(doc, { type: "editFront", edit: { field: "legendOrder", blockId: hidden.blockId, to: 0 } })).toThrow(/Show it first/);
  });

  it("writes one key between neighbours, or every key when two tie", () => {
    const rows = [{ blockId: "a", key: 0 }, { blockId: "b", key: 1 }, { blockId: "c", key: 2 }];
    expect([...legendOrderWrites(rows, "c", 1)]).toEqual([["c", 0.5]]);
    expect([...legendOrderWrites(rows, "a", 2)]).toEqual([["a", 3]]);
    const tied = [{ blockId: "a", key: 1 }, { blockId: "b", key: 1 }, { blockId: "c", key: 2 }];
    expect(new Map(legendOrderWrites(tied, "c", 1))).toEqual(new Map([["a", 0], ["c", 1], ["b", 2]]));
  });
});

describe("Cable Types as a table", () => {
  it("reads the job's cables and writes a typed cell back to the Cable Type", () => {
    const doc = sample();
    const data = tableData(doc, "cableTypes");
    expect(data.rows).toHaveLength(doc.cableTypes.length);
    const a1 = doc.cableTypes.find((type) => type.code === "A1")!;
    const view = gridViewOf(doc, "cableTypes");
    const actions = actionsForEdits(view, [{ deviceId: a1.id, key: "set-3", value: "Ethernet, Data (CAT 6), Plenum" }]);
    expect(actions).toEqual([{ type: "editCableType", cableTypeId: a1.id, patch: { application: "Ethernet, Data (CAT 6), Plenum" } }]);
    const next = run(doc, actions[0] as PlotAction);
    expect(next.cableTypes.find((type) => type.id === a1.id)!.application).toBe("Ethernet, Data (CAT 6), Plenum");
    // The On Legend column is Plot's.
    expect(actionsForEdits(view, [{ deviceId: a1.id, key: "set-7", value: "No" }])).toEqual([]);
  });
});

describe("live references in notes", () => {
  it("general note 3 follows the riser after a renumber, and the PDF prints it", async () => {
    const doc = run(sample(), { type: "addNoteItem", sheetId: "B1", text: RISER_NOTE });
    const before = riserNumber(doc);
    const note = allSheets(doc).find((sheet) => sheet.id === "B1")!.notes!.notes.at(-1)!;
    expect(noteText(doc, note.text)).toBe(`See ${before} for closets, backbones and head-end equipment.`);
    const moved = renumberRiser(doc);
    const after = riserNumber(moved);
    expect(after).not.toBe(before);
    const kept = allSheets(moved).find((sheet) => sheet.id === "B1")!.notes!.notes.at(-1)!;
    expect(kept.text).toBe(RISER_NOTE);
    expect(noteText(moved, kept.text)).toBe(`See ${after} for closets, backbones and head-end equipment.`);
    expect(await pdfText(moved)).toContain(`(See ${after} for closets`);
  }, 60_000);

  it("prints plain words for a reference to nothing, and Issue says so", () => {
    const doc = run(sample(), { type: "addNoteItem", sheetId: "B1", text: "See {sheet:typical:ZZ9} and {sheet:legend}." });
    const resolved = resolveNoteText(doc, "See {sheet:typical:ZZ9} and {sheet:legend}.");
    expect(resolved.text).toMatch(/^See the ZZ9 detail and A0\d\.$/);
    expect(resolved.bad).toEqual(["{sheet:typical:ZZ9}"]);
    expect(noteRefProblems(doc)).toHaveLength(1);
    expect(setWarnings(doc).filter((w) => w.kind === "noteRef").map(setWarningText)[0]).toMatch(/Keynote \d+ on B01 points at \{sheet:typical:ZZ9\}/);
  });

  it("names a Section's range", () => {
    expect(resolveNoteText(sample(), "{sheets:B}").text).toMatch(/^B01( through B\d\d)?$/);
  });
});

describe("the EDC notes library", () => {
  it("saves, replaces and removes his notes; Plot's stay", () => {
    let lib = saveLibraryNote(emptyNotesLibrary(), "Field verify", "Field verify every wall.");
    expect(shownNotes(lib).find((note) => note.name === "Field verify")).toMatchObject({ text: "Field verify every wall.", mine: true });
    lib = saveLibraryNote(lib, "Roof work", "Coordinate roof work with the GC.");
    lib = removeLibraryNote(lib, "field VERIFY");
    expect(shownNotes(lib).find((note) => note.name === "Field verify")!.mine).toBe(false);
    expect(() => removeLibraryNote(lib, "Riser")).toThrow(/comes with Plot/);
    expect(() => saveLibraryNote(lib, "", "x")).toThrow(/name/);
    expect(() => saveLibraryNote(lib, "Empty", "   ")).toThrow(/empty/);
    expect(parseNotesLibrary(JSON.stringify(lib)).notes).toEqual(lib.notes);
  });

  it("answers the API with the saved file, and refuses bad input", async () => {
    let saved = emptyNotesLibrary();
    const store = { read: () => saved, write: (next: typeof saved) => void (saved = next) };
    const ok = await notesLibraryRoute("POST", "/api/notes-library/save", async () => ({ name: "Roof", text: "Coordinate roof work." }), store);
    expect(ok?.status).toBe(200);
    expect(saved.notes).toHaveLength(1);
    const bad = await notesLibraryRoute("POST", "/api/notes-library/save", async () => ({ name: "", text: "x" }), store);
    expect(bad?.status).toBe(400);
    expect(await notesLibraryRoute("GET", "/api/jobs", async () => ({}), store)).toBeNull();
  });

  it("works from the command line: library add, sheet notes --from-library, --list prints, front legend --words and --order", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-notes-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: sample(), path: path.join(root, "School", "School.plt") });
      const cli = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as any;
      };
      await cli("notes", "library", "add", "Roof", "--text", "See {sheet:riser} before roof work.");
      expect(readFileSync(path.join(root, "plot-notes-library.json"), "utf8")).toContain("Roof");
      await cli("sheet", "notes", "School", "B01", "--from-library", "roof");
      const last = (await cli("sheet", "notes", "School", "B01", "--list")).notes.at(-1);
      expect(last.text).toBe("See {sheet:riser} before roof work.");
      expect(last.prints).toMatch(/^See C0\d before roof work\.$/);
      await expect(cli("sheet", "notes", "School", "B01", "--from-library", "Nope")).rejects.toThrow(/no note named "Nope"/);
      await expect(cli("notes", "library", "remove", "Riser")).rejects.toThrow(/comes with Plot/);
      const block = sample().stencil.blocks.find((item) => item.id === legendSymbols(sample()).at(-1)!.blockId)!;
      await cli("front", "legend", "School", block.id, "--words", "Fixed dome camera", "--order", "1");
      const front = await cli("front", "show", "School");
      expect(front.legendPrints[0]).toBe("Fixed dome camera");
      await expect(cli("front", "legend", "School", block.id)).rejects.toThrow(/Say show or hide/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
