import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { ATTACHED_WORD, drawingList } from "../src/document/front-data.ts";
import { applyFrontEdit, attachmentsOf, defaultFrontMatter, frontOf, parseFrontMatter, type AttachmentFile } from "../src/document/front-matter.ts";
import { drawingListItems } from "../src/document/front-layout-list.ts";
import { readAttachmentFile, attachedPageCount } from "../src/document/print-attachments.ts";
import { DRAFT_MARK, draftPdfName, inspectIssuePdf, renderDraftPdf, renderIssuePdf } from "../src/document/print.ts";
import { allSheets, formatSheetInSet, setSheets } from "../src/document/sheet.ts";
import { attachedLine, printPromptFrom } from "../src/sheet/print-ui.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/** Slice 19's leftovers (BUILD-PLAN.md): Attached rows on the Drawing List, and a one-off print of a draft. */

let school: PlotDocument;
let cutSheets: Uint8Array;
let cutFile: AttachmentFile;
beforeAll(async () => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  // A maker's cut sheet: two letter pages.
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const words of ["Card reader cut sheet", "Strike cut sheet"]) pdf.addPage([612, 792]).drawText(words, { x: 72, y: 700, size: 18, font });
  cutSheets = await pdf.save();
  const read = await readAttachmentFile("Cut sheets.pdf", cutSheets);
  if (typeof read === "string") throw new Error(read);
  cutFile = read;
}, 240_000);

const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const attach = (index: number, title: string, file?: AttachmentFile): PlotAction => ({ type: "editFront", edit: { field: "attachment", index, attachment: { title, ...(file ? { file } : {}) } } });

describe("Attached rows on the Drawing List", () => {
  it("adds, renames and removes a row, and refuses a blank name", () => {
    let front = applyFrontEdit(defaultFrontMatter(), { field: "attachment", index: 0, attachment: { title: "  Manufacturer   cut sheets " } });
    expect(attachmentsOf(front)).toEqual([{ title: "Manufacturer cut sheets" }]);
    front = applyFrontEdit(front, { field: "attachment", index: 1, attachment: { title: "Fire alarm narrative" } });
    front = applyFrontEdit(front, { field: "attachment", index: 0, attachment: { title: "Cut sheets" } });
    expect(attachmentsOf(front).map((item) => item.title)).toEqual(["Cut sheets", "Fire alarm narrative"]);
    expect(() => applyFrontEdit(front, { field: "attachment", index: 0, attachment: { title: " " } })).toThrow("Type a name");
    expect(() => applyFrontEdit(front, { field: "attachment", index: 5, attachment: null })).toThrow("not on the Drawing List");
    front = applyFrontEdit(front, { field: "attachment", index: 0, attachment: null });
    expect(attachmentsOf(front).map((item) => item.title)).toEqual(["Fire alarm narrative"]);
  });

  it("lists them as Attached after the Sheets, off the Sheet count, and keeps them through a save", () => {
    const total = setSheets(school).length;
    const plan = setSheets(school).find((sheet) => sheet.id.startsWith("B"))!.id;
    const doc = run(school, attach(0, "Manufacturer cut sheets", cutFile), attach(1, "Fire alarm narrative"));
    const list = drawingList(doc);
    expect(list.rows).toHaveLength(total + 2);
    expect(list.rows.slice(-2)).toEqual([
      { number: ATTACHED_WORD, title: "Manufacturer cut sheets", marks: list.issues.map(() => false), attached: true },
      { number: ATTACHED_WORD, title: "Fire alarm narrative", marks: list.issues.map(() => false), attached: true },
    ]);
    expect(setSheets(doc)).toHaveLength(total);
    expect(formatSheetInSet(doc, plan)).toBe(formatSheetInSet(school, plan));
    const again = parsePlot(serializePlot(doc));
    expect(attachmentsOf(frontOf(again))).toEqual(attachmentsOf(frontOf(doc)));
    // An old job has none, and a damaged file entry keeps the row without its PDF.
    expect(attachmentsOf(frontOf(school))).toEqual([]);
    expect(parseFrontMatter({ attachments: [{ title: "Narrative", file: { bytesBase64: "", pages: 0 } }, { title: "" }] })?.attachments).toEqual([{ title: "Narrative" }]);
  });

  it("prints Attached in the Drawing Number column of A03", () => {
    const doc = run(school, attach(0, "Manufacturer cut sheets"));
    const words = drawingListItems(drawingList(doc), 0, 32, 21).flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain(ATTACHED_WORD);
    expect(words).toContain("Manufacturer cut sheets");
  });

  it("puts the attached PDF's pages at the end of a whole-set Issue, and not on a page range", { timeout: 240_000 }, async () => {
    const total = setSheets(school).length;
    const doc = run(school, attach(0, "Manufacturer cut sheets", cutFile), attach(1, "Fire alarm narrative"));
    expect(attachedPageCount(attachmentsOf(frontOf(doc)))).toBe(2);
    const whole = inspectIssuePdf(await renderIssuePdf(doc));
    expect(whole.pageCount).toBe(total + 2);
    expect(whole.mediaBoxes.at(-1)).toEqual({ widthIn: 8.5, heightIn: 11 });
    const range = inspectIssuePdf(await renderIssuePdf(doc, { kind: "range", from: 1, to: 2 }));
    expect(range.pageCount).toBe(2);
    const prompt = printPromptFrom(doc);
    expect(prompt.pageCount).toBe(total);
    expect(attachedLine(prompt)).toBe(" Then 1 attached PDF, 2 pages.");
    expect(attachedLine({ ...prompt, kind: "range" })).toBe(" A page range leaves out the 1 attached PDF, 2 pages.");
  });

  it("refuses a file that is not a PDF", async () => {
    expect(await readAttachmentFile("notes.txt", new TextEncoder().encode("hello"))).toBe("That file is not a PDF. Attach a PDF");
    expect(await readAttachmentFile("empty.pdf", new Uint8Array())).toBe("That file is empty");
    expect(cutFile.pages).toBe(2);
  });
});

/** A system diagram he is still arranging, taken out of the set. */
function withDraft(doc: PlotDocument): { doc: PlotDocument; id: string } {
  const added = run(doc, { type: "createSheet", section: "C", name: "System Diagram" });
  const id = allSheets(added).filter((sheet) => sheet.id.startsWith("C")).at(-1)!.id;
  return { doc: run(added, { type: "setSheetInSet", sheetId: id, inSet: false }), id };
}

describe("Print this draft", () => {
  it("prints one page marked DRAFT — NOT FOR CONSTRUCTION, and changes nothing in the set", { timeout: 240_000 }, async () => {
    const { doc, id } = withDraft(school);
    const before = serializePlot(doc);
    const pdf = inspectIssuePdf(await renderDraftPdf(doc, id));
    expect(pdf.pageCount).toBe(1);
    expect(pdf.text[0]).toContain("NOT FOR CONSTRUCTION");
    expect(serializePlot(doc)).toBe(before);
    expect(setSheets(doc).map((sheet) => sheet.id)).not.toContain(id);
    expect(draftPdfName("Sample School.plt", id)).toMatch(/^Sample School C\d+ Draft\.pdf$/);
    expect(DRAFT_MARK).toBe("DRAFT — NOT FOR CONSTRUCTION");
    await expect(renderDraftPdf(doc, "Z9")).rejects.toThrow("That Sheet is not in this job");
  });
});

describe("plot front attachment and plot sheet print --draft", () => {
  it("adds, edits and deletes an Attached row, and prints a draft to the job folder", { timeout: 240_000 }, async () => {
    const root = mkdtempSync(path.join(process.cwd(), ".plot-jobs-extras-"));
    try {
      const { doc, id } = withDraft(school);
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: doc, path: path.join(root, "School", "School.plt") });
      const pdfPath = path.join(root, "cut-sheets.pdf");
      writeFileSync(pdfPath, cutSheets);
      const call = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      await call("front", "attachment", "add", "School", "--title", "Manufacturer cut sheets", "--file", pdfPath);
      await call("front", "attachment", "add", "School", "--title", "Fire alarm narrative");
      await call("front", "attachment", "edit", "School", "2", "--title", "Fire alarm sequence");
      expect((await call("front", "show", "School")).attachments).toEqual([
        // The PDF is its own file beside School.plt now.
        { row: 1, title: "Manufacturer cut sheets", file: "cut-sheets.pdf", pages: 2, savedAs: "cut-sheets.pdf" },
        { row: 2, title: "Fire alarm sequence" },
      ]);
      await call("front", "attachment", "edit", "School", "1", "--file", "");
      await call("front", "attachment", "delete", "School", "2");
      expect((await call("front", "show", "School")).attachments).toEqual([{ row: 1, title: "Manufacturer cut sheets" }]);
      const bad = await runCommand(root, ["front", "attachment", "delete", "School", "4"]);
      expect(bad.ok ? "" : bad.error).toContain("Give a row from 1 to 1");
      const blank = await runCommand(root, ["front", "attachment", "add", "School"]);
      expect(blank.ok ? "" : blank.error).toContain("--title");

      const noFlag = await runCommand(root, ["sheet", "print", "School", id]);
      expect(noFlag.ok ? "" : noFlag.error).toContain("Add --draft");
      const printed = await call("sheet", "print", "School", id, "--draft");
      expect(printed.pages).toBe(1);
      expect(printed.inSet).toBe(false);
      const bytes = readFileSync(path.join(root, String(printed.pdf)));
      expect(inspectIssuePdf(bytes).text[0]).toContain("NOT FOR CONSTRUCTION");
      expect(String(printed.pdf)).toMatch(/School[\\/]School C\d+ Draft\.pdf$/);
      // Nothing in the set changed: the draft is still out.
      expect(JSON.stringify(await call("sheet", "list", "School"))).toContain('"inSet":false');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
