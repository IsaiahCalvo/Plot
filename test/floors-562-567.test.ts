import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { floorChangeMessage, floorLabel, parseFloor } from "../src/document/floor-label.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";

async function blankPdf(pages: number): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i += 1) {
    pdf.addPage([1224, 792]).drawText(`Page ${i + 1}`, { x: 72, y: 700, size: 20 });
  }
  return pdf.save();
}

describe("Plot floor import & feedback (#562, #567)", () => {
  it("keeps Basement and Cellar in the same building on distinct below-grade floors (#562)", async () => {
    const pkg = {
      format: "kalvoe.job",
      version: 1,
      sourceApp: "walkthru",
      exportedAt: "2026-11-25T20:00:00Z",
      job: { suiteJobId: "walk-562", name: "Pass20 Floors", source: { app: "walkthru", nativeId: "walk-562" } },
      pages: [
        { pageId: "P01", file: "pages/set.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, building: "Quillon Annex", floor: "First Floor" },
        { pageId: "P02", file: "pages/set.pdf", pageIndex: 1, widthPt: 1224, heightPt: 792, building: "Quillon Annex", floor: "Basement" },
        { pageId: "P03", file: "pages/set.pdf", pageIndex: 2, widthPt: 1224, heightPt: 792, building: "Quillon Annex", floor: "Cellar" },
      ],
      items: [],
      annotations: [],
      media: [],
    };
    const zipBytes = zipSync({
      "package.json": strToU8(JSON.stringify(pkg)),
      "pages/set.pdf": await blankPdf(3),
    });
    const walk = readWalkFile(zipBytes);
    let doc = createProject({ name: "Pass20 Floors" });
    const plan = await planWalkImport(doc, walk);
    for (const action of plan.actions) doc = applyAction({ document: doc, action });

    const planSheets = allSheets(doc).filter((s) => s.kind === "plan");
    expect(planSheets.map((s) => floorLabel(s.buildingFloor))).toEqual(["1", "P1", "P2"]);
    expect(planSheets[2]!.name).toBe("Cellar Plan");
    expect(plan.notes.join(" ")).toContain('Cellar');
    expect(plan.notes.join(" ")).toContain("P2");
  });

  it("keeps two pages with the same Basement label on P1 and isolates separate buildings (#562)", async () => {
    const pkg = {
      format: "kalvoe.job",
      version: 1,
      sourceApp: "walkthru",
      exportedAt: "2026-11-25T20:00:00Z",
      job: { suiteJobId: "walk-562b", name: "Same Basement", source: { app: "walkthru", nativeId: "walk-562b" } },
      pages: [
        { pageId: "P01", file: "pages/set.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, building: "Annex A", floor: "Basement" },
        { pageId: "P02", file: "pages/set.pdf", pageIndex: 1, widthPt: 1224, heightPt: 792, building: "Annex A", floor: "basement" },
        { pageId: "P03", file: "pages/set.pdf", pageIndex: 2, widthPt: 1224, heightPt: 792, building: "Annex B", floor: "Cellar" },
      ],
      items: [],
      annotations: [],
      media: [],
    };
    const zipBytes = zipSync({
      "package.json": strToU8(JSON.stringify(pkg)),
      "pages/set.pdf": await blankPdf(3),
    });
    const walk = readWalkFile(zipBytes);
    let doc = createProject({ name: "Same Basement" });
    const plan = await planWalkImport(doc, walk);
    for (const action of plan.actions) doc = applyAction({ document: doc, action });

    const planSheets = allSheets(doc).filter((s) => s.kind === "plan");
    expect(planSheets.map((s) => floorLabel(s.buildingFloor))).toEqual(["P1", "P1", "P1"]);
  });

  it("explains when a typed floor word is stored as a short code like M1 (#567)", () => {
    const mezz = parseFloor("Mezzanine")!;
    expect(floorChangeMessage("Mezzanine", mezz)).toBe('Saved "Mezzanine" as floor code M1');
    expect(floorChangeMessage("Roof", parseFloor("Roof")!)).toBe('Saved "Roof" as floor code R');
    expect(floorChangeMessage("Basement", parseFloor("Basement")!)).toBe('Saved "Basement" as floor code P1');
    expect(floorChangeMessage("M1", mezz)).toBe("Floor changed");
    expect(floorChangeMessage("2", 2, "Floor 2")).toBe("Floor 2");
  });
});
