import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { parsePlot, PLOT_SHARED_FILES_VERSION, serializePlot } from "../src/document/model.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Mt Holly (KAL-709, gap 18): the job was 13.8 MB and its set 14 MB for a 1.3 MB design. The pictures went in as
 * PNGs decoded from EDC's JPEGs (the rebuild's extract.py now keeps the JPEG), and the set copied a plan page's
 * photos again for every Sheet that showed that page (Folwell's plan and its garage inset). The set now copies each
 * page once; the job file already kept each plan once (`plot-file:` names), and older files open as they did.
 */

const { ok, root } = useJob();

/** A two-page plan whose first page carries a photo, as EDC's design pages do. */
async function planWithPhoto(): Promise<string> {
  const pdf = await PDFDocument.create();
  const photo = await pdf.embedJpg(readFileSync(path.join(import.meta.dirname, "fixtures", "grass.jpg")));
  pdf.addPage([1224, 792]).drawImage(photo, { x: 100, y: 100, width: 400, height: 300 });
  pdf.addPage([1224, 792]).drawText("Second floor", { x: 100, y: 700 });
  const file = path.join(root(), "design.pdf");
  writeFileSync(file, await pdf.save());
  return file;
}

/** The photo-sized pictures in a PDF: Plot's own art (the logo) is a different size. */
function photosIn(pdf: PDFDocument, width: number): number {
  return pdf.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(PDFName.of("Subtype"))?.toString() === "/Image" && o.dict.get(PDFName.of("Width"))?.toString() === String(width)).length;
}

describe("a plan page shown on two Sheets", () => {
  it("is stored once in the job and its photo is copied once into the set", async () => {
    const file = await planWithPhoto();
    const width = (await PDFDocument.load(readFileSync(file))).context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFRawStream ? o.dict.get(PDFName.of("Width"))?.toString() : undefined)).find(Boolean)!;
    await ok("sheet", "plan", JOB, "B01", "--file", file, "--page", "1", "--crop", "0,0,700,792", "--fit");
    await ok("sheet", "plan", JOB, "B02", "--file", file, "--page", "1", "--crop", "500,0,1224,792", "--fit");
    // The same photo placed beside the plan, as EDC's closet photos sit beside its plans and on its pages.
    await ok("shape", "picture", JOB, "B01", "--file", path.join(import.meta.dirname, "fixtures", "grass.jpg"), "--box", "20,1,2");
    const text = readFileSync(path.join(root(), FILE), "utf8");
    expect(JSON.parse(text).version).toBe(PLOT_SHARED_FILES_VERSION);
    expect(Object.keys(JSON.parse(text).files)).toHaveLength(2);
    const out = path.join(root(), "set.pdf");
    await ok("job", "issue", JOB, "--out", out);
    const set = await PDFDocument.load(readFileSync(out));
    // Before: one copy of the page's photo per Sheet, and one more for the placed picture.
    expect(photosIn(set, Number(width))).toBe(1);
    expect(set.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it("opens a version 1 job that stored the plan's bytes on each Sheet, and saves it with the plan once", () => {
    const shared = readFileSync(path.join(root(), FILE), "utf8");
    const now = JSON.parse(shared) as Record<string, unknown>;
    // An old-shape file: version 1, the same plan's bytes written out in full under each Sheet, no files table.
    const plan = "JVBERi0xLjcK".padEnd(4096, "A");
    const sheets = (now.sections as { sheets: { viewport: Record<string, unknown> }[] }[]).flatMap((s) => s.sheets).slice(0, 2);
    for (const sheet of sheets) {
      sheet.viewport.underlay = { source: { kind: "pdf", fileName: "design.pdf", mimeType: "application/pdf", bytesBase64: plan, page: 1, pageCount: 1, width: 1224, height: 792, unit: "pdfUser" }, placement: { xIn: 1, yIn: 1, widthIn: 10, heightIn: 6 }, pageScales: [], layerId: "layer-underlay" };
    }
    const old = JSON.stringify({ ...now, version: 1 });
    expect(old).not.toContain("plot-file:");
    const doc = parsePlot(old);
    const underlays = doc.sections.flatMap((s) => s.sheets).map((s) => s.viewport.underlay?.source.bytesBase64).filter(Boolean);
    expect(underlays).toEqual([plan, plan]);
    const again = JSON.parse(serializePlot(doc)) as { version: number; files: Record<string, string> };
    expect(again.version).toBe(PLOT_SHARED_FILES_VERSION);
    expect(Object.values(again.files)).toEqual([plan]);
    expect(parsePlot(serializePlot(doc)).sections.flatMap((s) => s.sheets).map((s) => s.viewport.underlay?.source.bytesBase64).filter(Boolean)).toEqual([plan, plan]);
    expect(readPlot(path.join(root(), FILE)).document.devices).toEqual(doc.devices);
  });
});
