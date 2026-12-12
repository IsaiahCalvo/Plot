import { writeFileSync } from "node:fs";
import path from "node:path";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFName, PDFRawStream, PDFRef, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { renderDraftPdf, type PrintDocument } from "../src/document/print.ts";
import { allSheets } from "../src/document/sheet.ts";
import { LAYER_WIPEOUTS } from "../src/document/layers.ts";

/**
 * Hub job 157 gap 3 (Center Square): the owner's legend sits inside any crop that keeps the whole plan, and the
 * rebuilder painted it out of a copy of the PDF. A Wipeout over that part of a PDF plan blanks it in the paper's
 * white, on the desk (its own layer right over the plan, draw-ui.ts) and in print, right after the plan.
 */

const { ok, root } = useJob();

async function planWithLegend(file: string): Promise<string> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([11 * 72, 8.5 * 72]);
  page.drawRectangle({ x: 36, y: 36, width: 720, height: 540, borderWidth: 3 });
  page.drawText("LEGEND  DOOR CAMERA  CARD READER", { x: 50, y: 60, size: 10, font });
  writeFileSync(file, await doc.save());
  return file;
}

/** A PDF page's drawing, every content stream decoded and run together. */
function pageOps(pdf: PDFDocument, index: number): string {
  const raw = pdf.getPage(index).node.get(PDFName.of("Contents"));
  const contents = raw instanceof PDFRef ? pdf.context.lookup(raw) : raw;
  const parts = contents instanceof PDFArray ? Array.from({ length: contents.size() }, (_, i) => pdf.context.lookup(contents.get(i))) : [contents];
  return parts.map((part) => (part instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(part).decode()).toString("latin1") : "")).join("\n");
}

describe("blanking part of a PDF floor plan (hub job 157 gap 3)", () => {
  it("a Wipeout over the owner's legend paints paper white over the plan, before anything Plot draws", async () => {
    const file = await planWithLegend(path.join(root(), "office.pdf"));
    const fit = await ok("sheet", "plan", JOB, "B01", "--file", file, "--fit");
    const p = fit.plan.pointIn;
    // The legend's words, from the page's top left: x 50 to about 250 pt, y about 540 to 552 pt.
    const box = { x: fit.plan.box.x + 45 * p, y: fit.plan.box.y + 535 * p, w: 220 * p, h: 22 * p };
    const made = await ok("shape", "wipeout", JOB, "B01", "--box", `${box.x},${box.y},${box.w},${box.h}`);
    expect(made.wipeouts).toHaveLength(1);
    const document = readPlot(path.join(root(), FILE)).document;
    const sheet = allSheets(document as never).find((s) => s.kind === "plan" && s.shapes.some((shape) => shape.wipeout))!;
    const wipe = sheet.shapes.find((shape) => shape.wipeout)!;
    expect(wipe.fill).toEqual({ kind: "solid", color: "#ffffff" });
    expect(wipe.layerId).toBe(LAYER_WIPEOUTS);

    const pdf = await PDFDocument.load(await renderDraftPdf(document as unknown as PrintDocument, sheet.id));
    const ops = pageOps(pdf, 0);
    // The plan is a form drawn with Do on its Layer; the very next Layer drawn is the Wipeout, a white filled box.
    const plan = ops.search(/\/\S+ Do/);
    expect(plan).toBeGreaterThan(-1);
    const next = /EMC[\s\S]*?\/OC \/\S+ BDC\s*q\s*1 1 1 rg\s*([\d. mlh]+)f\*/.exec(ops.slice(plan));
    expect(next).not.toBeNull();
    // Four corners, as the box was drawn: a rectangle, not a sliver.
    const xs = next![1]!.trim().split(/\s+/).filter((_, i) => i % 3 === 0).map(Number).filter(Number.isFinite);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(100);
  });
});
