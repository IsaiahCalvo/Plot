import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The test site's build: no drawing art in the first scripts (vite.site.config.ts swaps in art-now-site.ts).
vi.mock("../src/document/typical-gen/art-now.ts", () => ({ BUNDLED_ART: null }));

const { artReady, loadArt } = await import("../src/document/typical-gen/art.ts");
const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
const { pageSources, pageRecipe } = await import("../src/document/page-sources.ts");
const { wallClosetKeysOnSheet, wallColumnsOnSheet } = await import("../src/document/wall-fields/sheets.ts");
const { renderDetailSheetSvg } = await import("../src/sheet/detail-sheet-view.ts");

/**
 * On the built site a G Sheet's page card threw `No symbol "keyBubble"` when
 * the desk opened on a wall layout before the drawing art landed: the card
 * asked which closets the page shows by drawing every column.
 */
describe("a wall layout's page card before the drawing art lands", () => {
  const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  const walls = doc.sections.flatMap((section) => section.sheets).filter((sheet) => pageRecipe(doc, sheet) === "wallLayout");

  it("shows the closets each page draws, without the art", () => {
    expect(artReady()).toBe(false);
    expect(walls.length).toBeGreaterThan(1);
    for (const sheet of walls) {
      const page = pageSources(doc, sheet);
      expect(page.heading, sheet.id).toBe("Made by Plot");
      expect(page.from.length, sheet.id).toBeGreaterThan(0);
      expect(renderDetailSheetSvg({ document: doc, sheet })).toContain("<svg");
    }
  });

  it("names the same closets as the drawn columns once the art is here", async () => {
    const before = walls.map((sheet) => wallClosetKeysOnSheet(doc, sheet));
    await loadArt();
    expect(artReady()).toBe(true);
    const drawn = walls.map((sheet) => [...new Set(wallColumnsOnSheet(doc, sheet).map((column) => column.closetKey))]);
    expect(before).toEqual(drawn);
  }, 60_000);
});
