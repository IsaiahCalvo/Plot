import { describe, expect, it } from "vitest";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { titleLinesThatDiffer } from "../src/document/issue-better.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { printedHtml } from "../src/sheet/print-ui.ts";

/** The "better than SE-011" checks in the Issue dialog (docs/reference/beat-schneider.md). */
describe("Issue names what keeps a set from beating SE-011", () => {
  it("says nothing on a new job", () => {
    const document = newProjectDocument({ name: "Clean" });
    expect(setWarnings(document).filter((item) => item.kind === "titleDiffers" || item.kind === "noView" || item.kind === "noFarEnd")).toEqual([]);
  });

  it("names a project name that reads two ways, and the Sheets that differ", () => {
    const base = newProjectDocument({ name: "Davion" });
    let seen = 0;
    const document = { ...base, sections: base.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => ((seen += 1) === 2 ? { ...sheet, titleBlock: { ...sheet.titleBlock, projectName: "Davion Inc." } } : sheet)) })) };
    const found = titleLinesThatDiffer(allSheets(document));
    expect(found).toHaveLength(1);
    const text = setWarningText(found[0]!);
    expect(text).toContain('Project name reads "Davion" on most Sheets and "Davion Inc." on');
    expect(setWarnings(document).some((item) => item.kind === "titleDiffers")).toBe(true);
  });

  it("leaves a Sheet with its own site out of the Address check", () => {
    const base = newProjectDocument({ name: "Two Schools" });
    let seen = 0;
    const document = { ...base, sections: base.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => ((seen += 1) === 2 ? { ...sheet, ownSite: true as const, titleBlock: { ...sheet.titleBlock, address: "2 Other Road" } } : sheet)) })) } as typeof base;
    expect(titleLinesThatDiffer(allSheets(document))).toEqual([]);
  });

  it("offers the printed check, then lists each Sheet with a way to it", () => {
    expect(printedHtml({})).toContain("data-print-check");
    expect(printedHtml({ printed: { state: "running" } })).toContain("Checking the printed set");
    const clean = printedHtml({ printed: { state: "done", small: [], noSchedule: null } });
    expect(clean).toContain("no text under 4.5 pt");
    const html = printedHtml({ printed: { state: "done", small: [{ sheetId: "B03", number: "B03", count: 12, pt: 4.1, sample: "SPK-1-01" }], noSchedule: { tags: ["WL-G-01", "WL-G-02"], deviceId: "d1" } } });
    expect(html).toContain("Printed set: 2 things to check");
    expect(html).toContain('data-print-sheet="B03"');
    expect(html).toContain("2 Devices are on a plan and in no schedule: WL-G-01, WL-G-02.");
    expect(html).toContain('data-print-device="d1"');
  });
});
