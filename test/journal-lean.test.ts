import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { JOURNAL_FOLDER } from "../src/agent/journal.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { readPlot } from "../src/document/plot-store.ts";

/**
 * Saddle River, Kent Place, Hillsdale (gap S19-1): the command-line journal held
 * 20 whole jobs with their plan PDFs and the PLT held the plan once per Sheet.
 * Now each plan is kept once, in the PLT and in the history.
 */

let root = "";
const JOB = "Big Plan";
const FILE = "Big Plan/Big Plan School.plt";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

/** A two-page PDF padded with noise to about 600 KB, as a real architect set is big. */
async function bigPdf(file: string): Promise<void> {
  const pdf = await PDFDocument.create();
  pdf.addPage([1224, 792]);
  pdf.addPage([1224, 792]);
  const noise = new Uint8Array(600_000);
  for (let i = 0; i < noise.length; i += 1) noise[i] = (i * 2654435761) >>> 24;
  pdf.attach(noise, "noise.bin", { mimeType: "application/octet-stream" });
  writeFileSync(file, await pdf.save({ useObjectStreams: false }));
}

function folderBytes(folder: string): number {
  let total = 0;
  for (const name of readdirSync(folder, { recursive: true }) as string[]) {
    const stat = statSync(path.join(folder, name));
    if (stat.isFile()) total += stat.size;
  }
  return total;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-journal-"));
  await ok("job", "new", JOB, "--name", "Big Plan School");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("lean command-line journal and PLT", () => {
  it("keeps a plan once in the PLT however many Sheets show it", async () => {
    const pdf = path.join(root, "set.pdf");
    await bigPdf(pdf);
    await ok("sheet", "add", JOB, "--section", "B");
    await ok("sheet", "plan", JOB, "B01", "--file", pdf, "--page", "1", "--fit", "--whole-file");
    await ok("sheet", "plan", JOB, "B02", "--file", pdf, "--page", "2", "--fit", "--whole-file");
    const text = readFileSync(path.join(root, FILE), "utf8");
    const pdfSize = statSync(pdf).size;
    // One copy in base64 (4/3) plus the job itself, not two.
    expect(text.length).toBeLessThan(pdfSize * 4 / 3 + 400_000);
    const { document } = readPlot(path.join(root, FILE));
    const sheets = document.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.viewport?.underlay);
    expect(sheets.map((sheet) => sheet.viewport!.underlay!.source.page)).toEqual([1, 2]);
    expect(sheets[0]!.viewport!.underlay!.source.bytesBase64).toBe(sheets[1]!.viewport!.underlay!.source.bytesBase64);
    // Saved again it reads the same.
    expect(serializePlot(parsePlot(text))).toBe(text);
  });

  it("keeps each plan once across all its undo steps, and still undoes and redoes", async () => {
    const pdf = path.join(root, "set.pdf");
    await bigPdf(pdf);
    await ok("sheet", "plan", JOB, "B01", "--file", pdf, "--fit", "--whole-file");
    for (let i = 0; i < 6; i += 1) await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${10 + i},8`);
    const history = path.join(root, JOB, JOURNAL_FOLDER);
    // Seven steps; the plan stored once (base64 of ~600 KB is ~800 KB), never seven times.
    expect(folderBytes(history)).toBeLessThan(statSync(pdf).size * 4 / 3 + 7 * 400_000);
    const blobs = readdirSync(path.join(history, "Big Plan School.plt.blobs"));
    expect(blobs).toHaveLength(1);
    expect((await ok("device", "list", JOB))).toHaveLength(6);
    await ok("undo", JOB);
    await ok("undo", JOB);
    expect((await ok("device", "list", JOB))).toHaveLength(4);
    await ok("redo", JOB);
    expect((await ok("device", "list", JOB))).toHaveLength(5);
    // Undo back past the plan: the Sheet loses it, then gets it back whole.
    for (let i = 0; i < 6; i += 1) await ok("undo", JOB);
    expect(readPlot(path.join(root, FILE)).document.sections.flatMap((s) => s.sheets).some((s) => s.viewport?.underlay)).toBe(false);
    await ok("redo", JOB);
    const back = readPlot(path.join(root, FILE)).document.sections.flatMap((s) => s.sheets).find((s) => s.viewport?.underlay);
    expect(Buffer.from(back!.viewport!.underlay!.source.bytesBase64, "base64").equals(readFileSync(pdf))).toBe(true);
  });

  it("keeps only the page a Sheet shows from a many-page PDF", async () => {
    const pdf = path.join(root, "set.pdf");
    await bigPdf(pdf);
    await ok("sheet", "plan", JOB, "B01", "--file", pdf, "--page", "2", "--fit");
    const source = readPlot(path.join(root, FILE)).document.sections.flatMap((s) => s.sheets).find((s) => s.viewport?.underlay)!.viewport!.underlay!.source;
    expect(source).toMatchObject({ page: 1, pageCount: 1 });
    const bytes = Buffer.from(source.bytesBase64, "base64");
    expect(bytes.length).toBeLessThan(50_000);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it("drops step files and plans no kept step names", async () => {
    for (let i = 0; i < 25; i += 1) await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", `${5 + i},8`);
    const steps = readdirSync(path.join(root, JOB, JOURNAL_FOLDER, "Big Plan School.plt.steps"));
    expect(steps.length).toBe(20);
  });

  it("starts again from an old single-file journal instead of reading it", async () => {
    const index = path.join(root, JOB, JOURNAL_FOLDER, "Big Plan School.plt.json");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8");
    writeFileSync(index, JSON.stringify({ kind: "plot-agent-history", version: 1, past: [{ label: "x", at: "", revision: "", document: {} }], future: [] }));
    expect((await ok("history", JOB)).undo).toEqual([]);
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "11,8");
    expect((await ok("history", JOB)).undo).toHaveLength(1);
  });
});
