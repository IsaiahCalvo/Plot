import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { drawingList } from "../src/document/front-data.ts";
import { allSheets, authoredSheets, drawingNumber, formatSheetInSet, setSheets } from "../src/document/sheet.ts";
import { issuedSheets } from "../src/document/print.ts";
import { noteRefProblems, noteRefProblemWords, resolveNoteText } from "../src/document/note-refs.ts";
import { printPromptFrom, draftsHtml } from "../src/sheet/print-ui.ts";

/** Slice 19 of docs/ui/ux-architecture/BUILD-PLAN.md: a draft stays in the job, out of the issued set. */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 240_000);

const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);

/** A system diagram he is still arranging: a plain Sheet in Section C, then taken out of the set. */
function withDraftDiagram(doc: PlotDocument): { doc: PlotDocument; id: string } {
  const added = run(doc, { type: "createSheet", section: "C", name: "System Diagram" });
  const id = allSheets(added).filter((sheet) => sheet.id.startsWith("C")).at(-1)!.id;
  return { doc: run(added, { type: "setSheetInSet", sheetId: id, inSet: false }), id };
}

describe("In the set", () => {
  it("keeps a draft out of Sheet N of M, the Drawing List and Issue, and brings it back", { timeout: 240_000 }, async () => {
    const total = setSheets(school).length;
    const { doc, id } = withDraftDiagram(school);
    expect(allSheets(doc).some((sheet) => sheet.id === id)).toBe(true);
    expect(setSheets(doc)).toHaveLength(total);
    expect(authoredSheets(doc)).toHaveLength(total + 1);
    expect(formatSheetInSet(doc, id)).toBe("Draft");
    const plan = setSheets(doc).find((sheet) => sheet.id.startsWith("B"))!.id;
    const b01 = formatSheetInSet(doc, plan);
    expect(b01).toMatch(new RegExp(` of ${total}$`));
    expect(drawingList(doc).rows.map((row) => row.number)).not.toContain(drawingNumber(id));
    expect(issuedSheets(doc).map((sheet) => sheet.id)).not.toContain(id);
    const pdf = inspectIssuePdf(await renderIssuePdf(doc));
    expect(pdf.pageCount).toBe(total);

    const back = run(doc, { type: "setSheetInSet", sheetId: id, inSet: true });
    expect(setSheets(back)).toHaveLength(total + 1);
    expect(formatSheetInSet(back, plan)).toMatch(new RegExp(` of ${total + 1}$`));
    expect(drawingList(back).rows.map((row) => row.number)).toContain(drawingNumber(id));
    expect(allSheets(back).find((sheet) => sheet.id === id)!.inSet).toBeUndefined();
  });

  it("saves the switch, and an old PLT opens with every Sheet in the set", () => {
    const { doc, id } = withDraftDiagram(school);
    const reopened = parsePlot(serializePlot(doc));
    expect(allSheets(reopened).find((sheet) => sheet.id === id)!.inSet).toBe(false);
    const old = parsePlot(serializePlot(school));
    expect(setSheets(old)).toHaveLength(authoredSheets(old).length);
  });

  it("keeps a generated page off through a regenerate", () => {
    const riser = allSheets(school).find((sheet) => sheet.kind === "riser")!;
    let doc = run(school, { type: "setSheetInSet", sheetId: riser.id, inSet: false });
    doc = run(doc, { type: "renameProject", name: "Woodland Library Two" });
    expect(allSheets(doc).find((sheet) => sheet.id === riser.id)!.inSet).toBe(false);
    expect(drawingList(doc).rows.map((row) => row.number)).not.toContain(drawingNumber(riser.id));
  });

  it("warns when a note points at a draft, and prints plain words", () => {
    const riser = allSheets(school).find((sheet) => sheet.kind === "riser")!;
    const doc = run(school, { type: "setSheetInSet", sheetId: riser.id, inSet: false });
    const resolved = resolveNoteText(doc, "See {sheet:riser} for the riser.");
    expect(resolved.text).toBe("See the riser for the riser.");
    expect(resolved.drafts).toEqual([{ token: "{sheet:riser}", sheet: drawingNumber(riser.id) }]);
    const problems = noteRefProblems(doc).filter((problem) => problem.draft);
    expect(problems.length).toBeGreaterThan(0);
    expect(noteRefProblemWords(problems[0]!)).toContain("a draft that is not in the set");
  });

  it("Issue names the drafts it leaves out", () => {
    const { doc, id } = withDraftDiagram(school);
    const prompt = printPromptFrom(doc);
    expect(prompt.drafts?.map((item) => item.sheetId)).toEqual([id]);
    expect(draftsHtml(prompt)).toContain("1 draft stays out of the PDF");
  });

  it("records an issue on the set, not the drafts", () => {
    const { doc, id } = withDraftDiagram(school);
    const issued = run(doc, { type: "recordIssue", issue: { number: "9", date: "", description: "", basis: "", by: "" } });
    expect(issued.issues!.at(-1)!.sheetIds).not.toContain(id);
  });

  it("keeps a draft a draft through a renumber", () => {
    const { doc, id } = withDraftDiagram(school);
    const moved = run(doc, { type: "moveSheet", sheetId: id, section: "C", index: 0 }, { type: "renumberSheets", section: "C" });
    const first = moved.sections.find((section) => section.letter === "C")!.sheets[0]!;
    expect(first.id).toBe("C1");
    expect(first.inSet).toBe(false);
    expect(drawingList(moved).rows.map((row) => row.number)).not.toContain("C01");
  });

  it("says every Sheet is a draft when none is left to issue", async () => {
    const doc = authoredSheets(school).reduce((next, sheet) => run(next, { type: "setSheetInSet", sheetId: sheet.id, inSet: false }), school);
    expect(drawingList(doc).rows).toHaveLength(0);
    await expect(renderIssuePdf(doc)).rejects.toThrow(/Every Sheet is a draft/);
  });
});

describe("plot sheet set", () => {
  it("takes a Sheet out of the set and puts it back from the CLI", { timeout: 120_000 }, async () => {
    const root = mkdtempSync(path.join(process.cwd(), ".plot-jobs-in-set-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: school, path: path.join(root, "School", "School.plt") });
      const cli = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as { sheet: string; inSet: boolean }[];
      };
      await cli("sheet", "set", "School", "C01", "--in-set", "off");
      const list = await cli("sheet", "list", "School");
      expect(list.find((row) => row.sheet === "C01")!.inSet).toBe(false);
      expect(list.filter((row) => row.inSet).length).toBe(setSheets(school).length - 1);
      await expect(cli("sheet", "set", "School", "C01", "--in-set", "maybe")).rejects.toThrow(/on or off/);
      await expect(cli("page", "render", "School", "C01")).rejects.toThrow(/draft, out of the set/);
      await cli("sheet", "set", "School", "C01", "--in-set", "on");
      expect((await cli("sheet", "list", "School")).find((row) => row.sheet === "C01")!.inSet).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
