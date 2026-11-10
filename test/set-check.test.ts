import { describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { checkIssuedSet, MIN_TEXT_PT } from "../src/document/set-check.ts";
import { allSheets } from "../src/document/sheet.ts";
import { cloudDelta, CLOUD_DELTA_TEXT_PT } from "../src/document/cloud-delta.ts";
import { halfSizeTransform } from "../src/document/print-paper.ts";

/** The machine's share of the "better than SE-011" checks (docs/reference/beat-schneider.md). */
describe("job check reads an issued set", () => {
  it("passes a new job: links, a bookmark per page, no small text, one project name", async () => {
    const document = newProjectDocument({ name: "Check Job" });
    const found = await checkIssuedSet(await renderIssuePdf(document, { kind: "all" }), document);
    expect(found.pages).toBeGreaterThan(1);
    expect(found.links).toBeGreaterThan(0);
    expect(found.pagesWithoutBookmark).toEqual([]);
    expect(found.smallText).toEqual([]);
    expect(found.templateWords).toEqual([]);
    expect(found.titleLines).toEqual([]);
    // No plan placed yet, so no scale to draw a bar from; nothing placed, so no cones or cables to miss.
    expect(found.plans.every((plan) => plan.missing.includes("bar scale"))).toBe(true);
    expect(found.camerasWithoutCone).toEqual([]);
    expect(found.cables).toEqual({ rows: 0, noLength: [], noEnd: [] });
    expect(found.notInLegend).toEqual([]);
    expect(found.tags).toEqual({ devices: 0, notOnPlan: [], onNoOtherPage: [] });
  });

  it("names a title block line that reads two ways", async () => {
    const base = newProjectDocument({ name: "Check Job" });
    // A job file from before the fix: the second Sheet kept another name (Davion, look pass 6).
    let seen = 0;
    const document = { ...base, sections: base.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => ((seen += 1) === 2 ? { ...sheet, titleBlock: { ...sheet.titleBlock, projectName: "Another Name" } } : sheet)) })) };
    const found = await checkIssuedSet(await renderIssuePdf(document, { kind: "all" }), document);
    expect(found.titleLines.map((line) => line.field)).toEqual(["projectName"]);
    expect(allSheets(document).length).toBeGreaterThan(1);
  });

  it("keeps a cloud's revision number at the floor on 11x17", () => {
    expect(CLOUD_DELTA_TEXT_PT * halfSizeTransform().scale).toBeGreaterThanOrEqual(MIN_TEXT_PT);
    expect(cloudDelta).toBeTypeOf("function");
  });
});
