import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { sampleTwoStory } from "../scripts/demo/make-site-jobs.ts";
import { renderIssuePdf, inspectIssuePdf } from "../src/document/print.ts";
import { issuePlot } from "../src/document/files.ts";
import { packPdf } from "../src/document/pdf-pack.ts";

/** Smaller issued sets (an idea from Stirling-PDF's Compress): the set goes out packed, the pages the same. */

async function plainStreams(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  let plain = 0;
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (object instanceof PDFRawStream && !object.dict.has(PDFName.of("Filter")) && object.getContents().length >= 256) plain += 1;
  }
  return plain;
}

describe("a packed set", () => {
  it("is a fraction of the size, with the same pages, words, bookmarks, layers and links", async () => {
    const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
    const drawn = await renderIssuePdf(sampleTwoStory(plan, plan) as never, { kind: "all" });
    const packed = await packPdf(drawn);
    expect(await plainStreams(drawn)).toBeGreaterThan(0);
    expect(await plainStreams(packed)).toBe(0);
    // The Sample Two-Story set: 1.9 MB drawn, about 0.5 MB packed.
    expect(packed.length).toBeLessThan(drawn.length * 0.5);
    const before = inspectIssuePdf(drawn);
    const after = inspectIssuePdf(packed);
    expect(after.pageCount).toBe(before.pageCount);
    expect(after.mediaBoxes).toEqual(before.mediaBoxes);
    expect(after.text).toEqual(before.text);
    const text = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);
    for (const key of ["/Outlines", "/OCProperties", "/PageLabels", "/Annots"]) expect(text(packed).includes(key), key).toBe(text(drawn).includes(key));
    // Packing twice changes nothing more.
    expect(await packPdf(packed)).toBe(packed);
  }, 120_000);

  it("is what Issue writes to the job folder", async () => {
    const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
    const file = await issuePlot({ document: sampleTwoStory(plan, plan), path: path.join(mkdtempSync(path.join(tmpdir(), "plot-pack-")), "Set.pdf") });
    const bytes = readFileSync(file);
    expect(await plainStreams(bytes)).toBe(0);
    expect(inspectIssuePdf(bytes).text.join(" ")).toMatch(/Drawing Number/);
  }, 120_000);
});
