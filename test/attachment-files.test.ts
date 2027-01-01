import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openPlot, saveNewPlot, savePlot } from "../src/document/files.ts";
import { applyAction, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { attachmentsOf, frontOf, type AttachmentFile } from "../src/document/front-matter.ts";
import { attachedPageCount, readAttachmentFile } from "../src/document/print-attachments.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";

/** Attached PDFs live beside the .plt in the job folder, named by the job file (slice 19 leftover). */

let root: string;
const pdfOf = async (words: string, pages = 1): Promise<AttachmentFile> => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let n = 0; n < pages; n += 1) pdf.addPage([612, 792]).drawText(`${words} ${n + 1}`, { x: 72, y: 700, size: 18, font });
  const read = await readAttachmentFile("Cut sheets.pdf", await pdf.save());
  if (typeof read === "string") throw new Error(read);
  return read;
};
const withAttached = (doc: PlotDocument, file: AttachmentFile, title = "Manufacturer cut sheets"): PlotDocument =>
  applyAction({ document: doc, action: { type: "editFront", edit: { field: "attachment", index: attachmentsOf(frontOf(doc)).length, attachment: { title, file } } } });

beforeAll(() => {
  root = mkdtempSync(path.join(process.cwd(), ".plot-jobs-attach-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("attached PDFs beside the job file", () => {
  it("writes the PDF beside the .plt, names it there, and reads it back on open", async () => {
    const folder = path.join(root, "One");
    const file = await pdfOf("Reader", 2);
    const job = path.join(folder, "School.plt");
    saveNewPlot({ document: withAttached(newProjectDocument({ name: "School" }), file), path: job });
    const text = readFileSync(job, "utf8");
    expect(text).not.toContain(file.bytesBase64.slice(0, 200));
    expect(text).toContain('"fileName": "Cut sheets.pdf"');
    expect(readFileSync(path.join(folder, "Cut sheets.pdf")).toString("base64")).toBe(file.bytesBase64);
    const opened = openPlot({ path: job });
    expect(attachmentsOf(frontOf(opened))[0]!.file).toMatchObject({ bytesBase64: file.bytesBase64, pages: 2, fileName: "Cut sheets.pdf" });
    expect(attachedPageCount(attachmentsOf(frontOf(opened)))).toBe(2);
    // Saving again leaves the PDF as it is and writes no second copy.
    savePlot({ document: opened, path: job });
    expect(readdirSync(folder).filter((name) => name.endsWith(".pdf"))).toEqual(["Cut sheets.pdf"]);
  });

  it("moves an old job's PDF out of the .plt on its next save", async () => {
    const folder = path.join(root, "Old");
    const file = await pdfOf("Strike");
    const job = path.join(folder, "Old.plt");
    saveNewPlot({ document: newProjectDocument({ name: "Old" }), path: job });
    // A job from before kept the PDF inside the file.
    writeFileSync(job, serializePlot(withAttached(newProjectDocument({ name: "Old" }), file)));
    const before = readFileSync(job).length;
    const opened = openPlot({ path: job });
    expect(attachmentsOf(frontOf(opened))[0]!.file?.bytesBase64).toBe(file.bytesBase64);
    savePlot({ document: opened, path: job });
    expect(readFileSync(job).length).toBeLessThan(before - file.bytesBase64.length / 2);
    expect(existsSync(path.join(folder, "Cut sheets.pdf"))).toBe(true);
    expect(attachmentsOf(frontOf(openPlot({ path: job })))[0]!.file?.bytesBase64).toBe(file.bytesBase64);
  });

  it("gives two jobs in one folder their own PDFs when the names match", async () => {
    const folder = path.join(root, "Two");
    const first = await pdfOf("First job");
    const second = await pdfOf("Second job");
    saveNewPlot({ document: withAttached(newProjectDocument({ name: "A" }), first), path: path.join(folder, "A.plt") });
    saveNewPlot({ document: withAttached(newProjectDocument({ name: "B" }), second), path: path.join(folder, "B.plt") });
    expect(readdirSync(folder).filter((name) => name.endsWith(".pdf")).sort()).toEqual(["Cut sheets (2).pdf", "Cut sheets.pdf"]);
    expect(attachmentsOf(frontOf(openPlot({ path: path.join(folder, "A.plt") })))[0]!.file?.bytesBase64).toBe(first.bytesBase64);
    expect(attachmentsOf(frontOf(openPlot({ path: path.join(folder, "B.plt") })))[0]!.file?.bytesBase64).toBe(second.bytesBase64);
  });

  it("says so when the PDF is gone from the folder, and prints no pages for it", async () => {
    const folder = path.join(root, "Gone");
    const job = path.join(folder, "Gone.plt");
    saveNewPlot({ document: withAttached(newProjectDocument({ name: "Gone" }), await pdfOf("Lost")), path: job });
    unlinkSync(path.join(folder, "Cut sheets.pdf"));
    const opened = openPlot({ path: job });
    const row = attachmentsOf(frontOf(opened))[0]!;
    expect(row.file).toMatchObject({ bytesBase64: "", fileName: "Cut sheets.pdf", pages: 1 });
    expect(attachedPageCount(attachmentsOf(frontOf(opened)))).toBe(0);
    const words = setWarnings(opened as never).map((warning) => setWarningText(warning));
    expect(words).toContain("Cut sheets.pdf is not in the job folder, so Manufacturer cut sheets prints no pages. Put the PDF back beside the job file, or attach it again on the Drawing List.");
    // Put back, it prints again.
    writeFileSync(path.join(folder, "Cut sheets.pdf"), Buffer.from((await pdfOf("Lost")).bytesBase64, "base64"));
    expect(attachedPageCount(attachmentsOf(frontOf(openPlot({ path: job }))))).toBe(1);
  });
});
