import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The test site's build: no drawing art in the first scripts (vite.site.config.ts swaps in art-now-site.ts).
vi.mock("../src/document/typical-gen/art-now.ts", () => ({ BUNDLED_ART: null }));

const { artReady, loadArt } = await import("../src/document/typical-gen/art.ts");
const { sampleSchool, sampleTwoStory } = await import("../scripts/demo/make-site-jobs.ts");
const { pageSources } = await import("../src/document/page-sources.ts");
const { renderDetailSheetSvg } = await import("../src/sheet/detail-sheet-view.ts");
const { renderHandLayoutSheetSvg } = await import("../src/sheet/hand-gear-view.ts");
const { drawnRows } = await import("../src/sheet/schedule-drawn.ts");
const { setPrintedWords } = await import("../src/document/set-printed-words.ts");
const { generatedColumn, typicalHasForm } = await import("../src/document/typical-drawing.ts");

/**
 * The hosted site no longer holds every click and key while the drawing art
 * downloads (src/demo/art-gate.ts): he can open any page of a job straight
 * away. So every page of both sample jobs, and every Typical's drawing, has to
 * work, without throwing, before the art lands, and draw once it does.
 */
describe("both sample jobs before the drawing art lands", () => {
  const plan = readFileSync("scripts/demo/demo-floor-plan.pdf");
  const jobs = [
    ["Sample School", sampleSchool(plan, readFileSync("scripts/demo/demo-aerial.png"))],
    ["Sample Two-Story School", sampleTwoStory(plan, plan)],
  ] as const;

  it("opens every page and asks every Typical for its drawing without throwing", () => {
    expect(artReady()).toBe(false);
    for (const [name, doc] of jobs) {
      const sheets = doc.sections.flatMap((section) => section.sheets);
      expect(sheets.length, name).toBeGreaterThan(5);
      for (const sheet of sheets) {
        const where = `${name} ${sheet.id}`;
        expect(() => pageSources(doc, sheet), where).not.toThrow();
        expect(() => renderDetailSheetSvg({ document: doc, sheet }), where).not.toThrow();
        expect(() => renderHandLayoutSheetSvg({ document: doc, sheet }), where).not.toThrow();
        expect(() => drawnRows(doc, sheet), where).not.toThrow();
      }
      expect(() => setPrintedWords(doc), name).not.toThrow();
      for (const typical of doc.typicals) {
        expect(typicalHasForm(typical), `${name} ${typical.id}`).toBe(true);
        const drawn = generatedColumn(typical);
        if (drawn) expect(drawn.ok, `${name} ${typical.id}`).toBe(false);
      }
    }
  });

  it("draws the generated Typicals once the art is here", async () => {
    await loadArt();
    expect(artReady()).toBe(true);
    const [, doc] = jobs[0];
    const generated = doc.typicals.filter((typical) => typical.drawing.kind === "generated");
    expect(generated.length).toBeGreaterThan(0);
    expect(generated.some((typical) => generatedColumn(typical)?.ok === true)).toBe(true);
  }, 60_000);
});
