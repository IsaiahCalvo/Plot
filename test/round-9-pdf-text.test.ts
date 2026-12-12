import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";

/**
 * Round 9, critique 8 leftover: every tag and Zone name was in the issued
 * PDF's text twice, because the white halo is its own text run. The halo now
 * prints in a face whose text reads as nothing, so pdf.js (and Find in a PDF
 * viewer) meets each word once.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

async function pageText(bytes: Uint8Array): Promise<string[]> {
  const spec = "pdfjs-dist/legacy/build/pdf.mjs";
  const pdfjs = (await import(/* @vite-ignore */ spec)) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false }).promise;
  try {
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    return content.items.flatMap((item) => ("str" in item && item.str.trim() ? [item.str] : []));
  } finally {
    await pdf.destroy();
  }
}

const count = (items: readonly string[], word: string) => items.join("\n").split(word).length - 1;

describe("tags and Zone names are in the issued PDF's text once", () => {
  it("a camera tag, a Zone name and its area each read once", async () => {
    const doc = apply(
      createProject({ name: "Text once" }),
      { type: "createSheet", section: "B", buildingFloor: 1 },
      { type: "drawWalls", sheetId: S, points: [P(2, 2), P(12, 2), P(12, 8), P(2, 8)], closed: true, thicknessIn: 0.2 },
      { type: "drawZone", sheetId: S, at: P(5, 5), name: "Library 103" },
      { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 },
      { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 9, yIn: 6 },
    );
    const items = await pageText(await renderIssuePdf(doc));
    expect(count(items, "C-1-01")).toBe(1);
    expect(count(items, "C-1-02")).toBe(1);
    expect(count(items, "Library 103")).toBe(1);
  });

  it("the halo still prints: a stroked run under the ink, marked an Artifact", async () => {
    const doc = apply(createProject({ name: "Halo" }), { type: "createSheet", section: "B", buildingFloor: 1 }, { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 });
    const raw = Buffer.from(await renderIssuePdf(doc)).toString("latin1");
    expect(raw).toMatch(/\/Artifact BMC[\s\S]*?1 Tr[\s\S]*?\/H2 [\d.]+ Tf[\s\S]*?EMC/);
    expect(raw).toContain("/ToUnicode");
  });
});
