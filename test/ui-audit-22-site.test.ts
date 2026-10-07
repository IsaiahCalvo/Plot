import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

/**
 * UI audit 22: the test site loads its drawing art after the first screen.
 * Opening the Sample School there laid the door details out before they
 * could be measured, so all three fit L01 and L02 was dropped: the site
 * showed 24 Sheets where the set prints 25. Until the art lands, a job keeps
 * the detail pages it was saved with.
 */

const art = vi.hoisted(() => ({ ready: true }));
vi.mock("../src/document/typical-gen/art.ts", async (original) => ({
  ...(await original<typeof import("../src/document/typical-gen/art.ts")>()),
  artReady: () => art.ready,
}));

const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
const { parsePlot, preparePlotForSave } = await import("../src/document/index.ts");
const { allSheets } = await import("../src/document/sheet.ts");

describe("the test site before its art lands", () => {
  it("opens the Sample School with all 25 Sheets, L02 among them", () => {
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const saved = JSON.stringify(preparePlotForSave(doc));
    const ids = allSheets(doc).map((s) => s.id);
    expect(ids).toContain("L2");
    art.ready = false;
    try {
      const opened = parsePlot(saved);
      expect(allSheets(opened).map((s) => s.id)).toEqual(ids);
    } finally {
      art.ready = true;
    }
  }, 60_000);
});
