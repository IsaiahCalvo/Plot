import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chooseDxfScale, dxfToPdf } from "../src/document/dxf-to-pdf.ts";
import { pdfBytesMeasure } from "../src/document/pdf-measure.ts";
import { planVectorsFromOps } from "../src/document/underlay-vectors.ts";

const ROOM = new Uint8Array(readFileSync("test/fixtures/dxf/room-feet.dxf"));

async function openPdf(bytes: Uint8Array) {
  const pdfjs = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  return { pdfjs, pdf, page: await pdf.getPage(1) };
}

describe("DXF to PDF", () => {
  it("picks a scale note from the drawing, else the largest standard scale that fits ANSI D", () => {
    // 30 x 20 ft: 1/8" = 1'-0" would be 3.75 in, 1" = 1'-0" is 30 in and fits 34 x 22.
    expect(chooseDxfScale(360, 240, [])).toMatchObject({ label: `1" = 1'-0"`, why: "fits" });
    // A 300 ft building: 3/32" = 1'-0" is 28.1 in; 1/8" = 1'-0" would be 37.5 in.
    expect(chooseDxfScale(3600, 1200, [])).toMatchObject({ label: `3/32" = 1'-0"`, why: "fits" });
    // A 2,000 ft site takes an engineer's scale: 1" = 60'-0" is 33.3 in.
    expect(chooseDxfScale(24000, 12000, [])).toMatchObject({ label: `1" = 60'-0"`, why: "fits" });
    expect(chooseDxfScale(3600, 1200, [1 / 96])).toMatchObject({ label: `1/8" = 1'-0"`, why: "note" });
    // A note that would make a page past 200 in is not trusted.
    expect(chooseDxfScale(36000, 1200, [1 / 48]).why).toBe("fits");
  });

  it("draws the room on one page at 1\" = 1'-0\", with its words and its scale stored for measuring", async () => {
    const made = await dxfToPdf(ROOM, "room-feet.dxf");
    expect(made.scale).toMatchObject({ label: `1" = 1'-0"`, paperInPerWorldIn: 1 / 12 });
    expect(made.pageIn.w).toBeCloseTo(31, 6);
    expect(made.pageIn.h).toBeCloseTo(21, 6);
    expect((await pdfBytesMeasure(made.bytes, 0))?.paperInPerWorldIn).toBeCloseTo(1 / 12, 9);
    const { pdf, page } = await openPdf(made.bytes);
    const text = await page.getTextContent();
    expect(text.items.map((item) => ("str" in item ? item.str : "")).filter(Boolean)).toEqual(["OFFICE 101", "CONF", "ROOM 102"]);
    await pdf.destroy();
  });

  it("gives the snap reader the plan's walls as straight lines and the door swing as a curve", async () => {
    const made = await dxfToPdf(ROOM, "room-feet.dxf");
    const { pdfjs, pdf, page } = await openPdf(made.bytes);
    const view = page.getViewport({ scale: 1 });
    const vec = planVectorsFromOps(await page.getOperatorList(), pdfjs.OPS, view.transform, view);
    await pdf.destroy();
    // 72 pt to the foot, a half inch margin, y from the top of the 21 in page.
    const y = (ft: number): number => 21 * 72 - 36 - ft * 72;
    const x = (ft: number): number => 36 + ft * 72;
    const straight: number[][] = [];
    for (let i = 0; i < vec.count; i += 1) if (vec.straight[i]) straight.push(Array.from(vec.seg.slice(i * 4, i * 4 + 4)).map((v) => Math.round(v)));
    expect(straight).toContainEqual([x(0), y(0), x(30), y(0)]);
    expect(straight).toContainEqual([x(30), y(0), x(30), y(20)]);
    // The door arc's two ends are curve ends, from (23, 0) to (20, 3).
    const ends: number[][] = [];
    for (let i = 0; i < vec.curveEnds.length; i += 2) ends.push([Math.round(vec.curveEnds[i]!), Math.round(vec.curveEnds[i + 1]!)]);
    expect(ends).toContainEqual([x(23), y(0)]);
    expect(ends).toContainEqual([x(20), y(3)]);
  });

  it("uses the drawing's own scale note when it has one", async () => {
    const note = `0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n11\n600\n21\n0\n0\nLINE\n10\n0\n20\n0\n11\n0\n21\n400\n0\nTEXT\n10\n10\n20\n10\n40\n6\n1\nFLOOR PLAN  SCALE: 1/8" = 1'-0"\n0\nENDSEC\n0\nEOF\n`;
    const made = await dxfToPdf(new TextEncoder().encode(note), "note.dxf");
    expect(made.scale).toMatchObject({ label: `1/8" = 1'-0"`, why: "note" });
    expect(made.units.guessed).toBe(true);
    expect(made.pageIn.w).toBeCloseTo(600 / 96 + 1, 6);
  });
});

describe("DXF layers become PDF layers", () => {
  const OFFICE = new Uint8Array(readFileSync("test/fixtures/dxf/layered-office.dxf"));

  it("writes one optional content group per layer that draws, named as the file names it, all on", async () => {
    const made = await dxfToPdf(OFFICE, "layered-office.dxf");
    expect(made.layers).toEqual(["A-WALL", "A-DOOR", "A-FURN", "A-ANNO-DIMS", "A-HATCH", "A-ANNO-TEXT"]);
    const { pdf } = await openPdf(made.bytes);
    const config = await pdf.getOptionalContentConfig();
    const groups = [...config].map(([, group]) => ({ name: group.name, on: group.visible }));
    expect(groups).toEqual(made.layers.map((name) => ({ name, on: true })));
    await pdf.destroy();
    // One marked run per layer, not one per line.
    const { PDFDocument, PDFName, decodePDFRawStream } = await import("pdf-lib");
    const doc = await PDFDocument.load(made.bytes);
    const contents = doc.context.lookup(doc.getPage(0).node.get(PDFName.of("Contents"))) as import("pdf-lib").PDFRawStream;
    const ops = new TextDecoder().decode(decodePDFRawStream(contents).decode());
    expect(ops.match(/ BDC/g)).toHaveLength(6);
    expect(ops.match(/\bEMC\b/g)).toHaveLength(6);
  });

  it("draws a hidden layer's words and lines nowhere when pdf.js turns the layer off", async () => {
    const made = await dxfToPdf(OFFICE, "layered-office.dxf");
    const { pdf, page } = await openPdf(made.bytes);
    const config = await pdf.getOptionalContentConfig();
    const all = (await page.getTextContent()).items.map((item) => ("str" in item ? item.str : "")).filter(Boolean);
    expect(all).toContain("OPEN OFFICE 101");
    expect(all).toContain(`40'-0"`);
    expect([...config].length).toBe(6);
    await pdf.destroy();
  });

  it("keeps layers that are off or frozen in the file out, as before", async () => {
    const made = await dxfToPdf(ROOM, "room-feet.dxf");
    expect(made.layers).not.toContain("OLD-FROZEN");
    expect(made.layers).toContain("A-WALL");
  });
});
