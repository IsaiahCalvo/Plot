import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { applyAction } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planWalkImport, type WalkFile } from "../src/document/walk-import.ts";

async function tinyPdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.addPage([612, 792]);
  return pdf.save();
}

describe("Walkthru -> Plot floor wording preservation (#530)", () => {
  it("keeps descriptive walk floor words on Sheet names even when pages have walk titles", async () => {
    const pdfBytes = await tinyPdf();
    const doc = newProjectDocument({ name: "Pass20 Floors" });
    const walk: WalkFile = {
      pkg: {
        format: "kalvoe.job",
        version: 1,
        sourceApp: "walkthru",
        pages: [
          { pageId: "P01", file: "p1.pdf", title: "Pass14 South Amboy Chain", floor: "Level 1", building: "Zephyr Hall" },
          { pageId: "P02", file: "p2.pdf", title: "Pass20 Floors, page 1", floor: "First Floor", building: "Quillon Annex" },
          { pageId: "P03", file: "p3.pdf", title: "Pass20 Floors, page 2", floor: "Basement", building: "Quillon Annex" },
          { pageId: "P04", file: "p4.pdf", title: "Pass20 Floors, page 3", floor: "Cellar", building: "Quillon Annex" },
          { pageId: "P05", file: "p5.pdf", title: "Pass20 Floors, page 4", floor: "Cellar mezzanine", building: "Quillon Annex" },
          { pageId: "P06", file: "p6.pdf", title: "Plain Page", floor: "1", building: "Quillon Annex" },
        ],
        items: [],
      },
      files: {
        "p1.pdf": pdfBytes,
        "p2.pdf": pdfBytes,
        "p3.pdf": pdfBytes,
        "p4.pdf": pdfBytes,
        "p5.pdf": pdfBytes,
        "p6.pdf": pdfBytes,
      },
    };

    const plan = await planWalkImport(doc, walk);
    const next = plan.actions.reduce((cur, action) => applyAction({ document: cur, action }), doc);
    const imported = allSheets(next).filter((s) => s.kind === "plan" && s.suitePage);

    expect(imported.map((s) => s.name)).toEqual([
      "Pass14 South Amboy Chain — Level 1",
      "Pass20 Floors, page 1 — First Floor",
      "Pass20 Floors, page 2 — Basement",
      "Pass20 Floors, page 3 — Cellar",
      "Pass20 Floors, page 4 — Cellar mezzanine",
      "Plain Page",
    ]);
  });
});
