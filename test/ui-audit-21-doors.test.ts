import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { detailColumnsOf, detailLayout, typicalsOnDetailSheet } from "../src/document/detail-sheets.ts";
import { detailItems, SCHNEIDER_BODY_SCALE } from "../src/document/detail-layout.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";

/**
 * UI audit 21, round 20's Left 3: L01's door details printed their words at
 * 4.00 pt, because the tall A3 detail set the one scale for three columns. A
 * detail that would pull a Sheet printing at Schneider's 5.04 pt under it now
 * starts the next Sheet, and a tall detail takes the width it needs to stand
 * its halves side by side.
 */

let doc: PlotDocument;
beforeAll(() => {
  doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 60_000);

const host = () => doc as unknown as Parameters<typeof typicalsOnDetailSheet>[0];

describe("door details print at Schneider's size", () => {
  it("prints every door detail Sheet's words at 5.04 pt or more", () => {
    const sheets = allSheets(doc).filter((sheet) => sheet.kind === "detail" && typicalsOnDetailSheet(host(), sheet).some((t) => t.kind === "door"));
    expect(sheets.length).toBe(2);
    for (const sheet of sheets) {
      const view = viewportBoxInches(sheet);
      const typicals = typicalsOnDetailSheet(host(), sheet);
      const items = detailItems({ typicals, cableTypes: doc.cableTypes, heights: doc.mountingHeights, columns: detailColumnsOf(host(), sheet), w: view.w, h: view.h });
      const scales = items.flatMap((item) => (item.kind === "generated" ? [item.scale] : []));
      expect(Math.min(...scales)).toBeGreaterThanOrEqual(SCHNEIDER_BODY_SCALE * 0.999);
    }
  });

  it("puts A1 and A2 on L01 and the tall A3 alone on L02, cut in two side by side", () => {
    const door = detailLayout(host()).find((item) => item.kind === "door")!;
    expect(door.pages.map((page) => page.map((t) => `${t.family}${t.number}`))).toEqual([["A1", "A2"], ["A3"]]);
  });
});
