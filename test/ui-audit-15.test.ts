import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { validateJobFolderName, validatePlotName } from "../src/document/names.ts";
import { isPatchingSheet, patchingRowsOf } from "../src/document/patching.ts";
import { patchingPrintCell } from "../src/document/patching-print.ts";
import { pageSources } from "../src/document/page-sources.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { allSheets } from "../src/document/sheet.ts";

/** UI audit 15: round 14's Left list (docs/ui/audit-ui/ROUND-15.md). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

beforeAll(() => {
  sample();
}, 180000);

const column = (doc: PlotDocument, kind: "camera" | "av", header: string): string[] => {
  const table = tableRows(setScheduleOf(doc, kind as never));
  const at = table[0]!.indexOf(header);
  return table.slice(1).map((row) => row[at] ?? "");
};

describe("UI audit 15", { timeout: 60000 }, () => {
  it("prints the Block's name for a blank Description on paper, and keeps the row blank", () => {
    const rows = patchingRowsOf(sample());
    const blank = rows.find((row) => !row.description.trim())!;
    expect(blank.description).toBe("");
    expect(patchingPrintCell(blank, "description")).toBe(blank.blockName);
    expect(blank.blockName).toMatch(/\w/);
    // A Block named by a code prints the code's meaning, as the Legend does: "C" is "Camera".
    // C-1-01 is a plain camera Block (C); the site's C-1-17 is a Verkada CB53 since UI audit 19.
    const camera = rows.find((row) => row.tag === "C-1-01")!;
    expect(patchingPrintCell(camera, "description")).toBe("Camera");
    const typed = { ...blank, description: "Gym camera" };
    expect(patchingPrintCell(typed, "description")).toBe("Gym camera");
  });

  it("says this page's rows and the total on a schedule that runs to two pages", () => {
    const pages = allSheets(sample()).filter(isPatchingSheet);
    const total = patchingRowsOf(sample()).length;
    const words = pages.map((sheet) => pageSources(sample(), sheet).from.find((link) => link.label === "Rows")!.words);
    if (pages.length < 2) {
      expect(words).toEqual([`${total} Devices`]);
      return;
    }
    const counts = words.map((w) => Number(/^(\d+) of /.exec(w)![1]));
    expect(words.every((w) => w.endsWith(` of ${total} Devices`))).toBe(true);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(total);
  });

  it("spaces several cable codes in a schedule's Cable column", () => {
    const cables = column(sample(), "av", "Cable").filter((c) => c.includes(","));
    expect(cables.length).toBeGreaterThan(0);
    for (const cable of cables) expect(cable).toMatch(/^[^,]+(, [^, ]+)+$/);
  });

  it("reads Acoustical for a camera on a recessed mount made for a ceiling tile", () => {
    expect(column(sample(), "camera", "Ceiling Type")).toContain("Acoustical");
  });

  it("names every character Windows refuses, once", () => {
    expect(() => validateJobFolderName('Oak/Ridge: "MS"?')).toThrow('Job folder can\'t use these characters: / : " ?. Windows refuses them in a name.');
    expect(() => validatePlotName("Oak*Ridge", "Project name")).toThrow("Project name can't use *. Windows refuses it in a name.");
    expect(() => validatePlotName("Oak\u0001Ridge", "Project name")).toThrow("Project name can't use a hidden character. Windows refuses it in a name.");
  });
});
