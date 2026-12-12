import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFString, PDFNumber } from "pdf-lib";
import { pageMeasure } from "../src/document/pdf-measure.ts";

/** A PDF's stored measuring scale (ISO 32000-1, 12.9), as AutoCAD and Bluebeam write it. */

type Viewport = { bbox: [number, number, number, number]; unit: string; perPoint: number; ratio?: string; subtype?: string };

async function planWith(viewports: Viewport[]): Promise<PDFDocument> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([2592, 1728]);
  const ctx = pdf.context;
  const vps = viewports.map((vp) =>
    ctx.obj({
      Type: "Viewport",
      BBox: vp.bbox,
      Measure: ctx.obj({
        Type: "Measure",
        Subtype: vp.subtype ?? "RL",
        ...(vp.ratio ? { R: PDFString.of(vp.ratio) } : {}),
        X: [ctx.obj({ Type: "NumberFormat", U: PDFString.of(vp.unit), C: PDFNumber.of(vp.perPoint) })],
      }),
    }),
  );
  page.node.set(PDFName.of("VP"), ctx.obj(vps));
  // Read back from saved bytes, as Plot would read a real file.
  return PDFDocument.load(await pdf.save());
}

describe("the scale a PDF stores for measuring", () => {
  it("reads 1/8\" = 1'-0\" in feet, and 1:100 in metres", async () => {
    const eighth = await planWith([{ bbox: [36, 36, 2200, 1690], unit: "ft", perPoint: 96 / 72 / 12, ratio: "1/8 in = 1 ft" }]);
    const found = pageMeasure(eighth, 0)!;
    expect(found.paperInPerWorldIn).toBeCloseTo(1 / 96, 9);
    expect(found.ratio).toBe("1/8 in = 1 ft");
    const metric = await planWith([{ bbox: [36, 36, 2200, 1690], unit: "m", perPoint: (0.0254 / 72) * 100 }]);
    expect(pageMeasure(metric, 0)!.paperInPerWorldIn).toBeCloseTo(1 / 100, 9);
  });

  it("takes the big plan viewport over a small detail at another scale", async () => {
    const pdf = await planWith([
      { bbox: [2250, 1300, 2550, 1690], unit: "ft", perPoint: 24 / 72 / 12 },
      { bbox: [36, 36, 2200, 1690], unit: "ft", perPoint: 48 / 72 / 12 },
    ]);
    expect(pageMeasure(pdf, 0)!.paperInPerWorldIn).toBeCloseTo(1 / 48, 9);
  });

  it("reads nothing from a small box alone, a map's measure, an odd unit, or a page with none", async () => {
    expect(pageMeasure(await planWith([{ bbox: [2250, 1300, 2550, 1690], unit: "ft", perPoint: 0.1 }]), 0)).toBeNull();
    expect(pageMeasure(await planWith([{ bbox: [36, 36, 2200, 1690], unit: "ft", perPoint: 0.1, subtype: "GEO" }]), 0)).toBeNull();
    expect(pageMeasure(await planWith([{ bbox: [36, 36, 2200, 1690], unit: "cubits", perPoint: 0.1 }]), 0)).toBeNull();
    const bare = await PDFDocument.create();
    bare.addPage([612, 792]);
    expect(pageMeasure(bare, 0)).toBeNull();
    expect(pageMeasure(bare, 3)).toBeNull();
  });
});
