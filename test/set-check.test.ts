import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { checkIssuedSet, MIN_TEXT_PT } from "../src/document/set-check.ts";
import { pageTexts } from "../src/document/pdf-links.ts";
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
    expect(found.counts).toEqual({ onPlans: 0, counted: 0, countedNotOnPlan: [], onPlanNotCounted: [] });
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

  it("names a Device the job buys that no plan of the set shows", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-set-check-"));
    try {
      for (const argv of [["job", "new", "Counts", "--name", "Counts"], ["device", "add", "Counts", "--block", "C", "--sheet", "B01", "--at", "12,12"], ["device", "add", "Counts", "--block", "C", "--sheet", "B01", "--at", "20,12"]]) {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
      }
      const base = parsePlot(readFileSync(path.join(root, "Counts", "Counts.plt"), "utf8"));
      const agree = await checkIssuedSet(await renderIssuePdf(base, { kind: "range", from: 1, to: 1 }), base);
      expect(agree.counts).toEqual({ onPlans: 2, counted: 2, countedNotOnPlan: [], onPlanNotCounted: [] });
      // The second camera sits on a Sheet the set does not hold: bought, but on no plan a reader sees.
      const lost = { ...base, devices: base.devices.map((device, at) => (at === 1 && device.placement.kind === "placed" ? { ...device, placement: { ...device.placement, sheetId: "gone" } } : device)) };
      const found = await checkIssuedSet(await renderIssuePdf(base, { kind: "range", from: 1, to: 1 }), lost);
      expect(found.counts.countedNotOnPlan).toEqual(["C-1-02"]);
      // Its Location says the owner picks the spot: counted, on no plan, and not a fault (hub, job 35's desk station).
      const owners = { ...lost, devices: lost.devices.map((device, at) => (at === 1 ? { ...device, fields: { ...device.fields, location: "Location by owner" } } : device)) };
      expect((await checkIssuedSet(await renderIssuePdf(base, { kind: "range", from: 1, to: 1 }), owners)).counts.countedNotOnPlan).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("passes the starter job: a door's contact rides on its reader's row and bubble", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const document = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    expect(document.devices.some((device) => device.name.startsWith("DC-"))).toBe(true);
    const found = await checkIssuedSet(await renderIssuePdf(document, { kind: "all" }), document);
    expect(found.tags.notOnPlan).toEqual([]);
    expect(found.tags.onNoOtherPage).toEqual([]);
    expect(found.counts.onPlanNotCounted).toEqual([]);
    expect(found.smallText).toEqual([]);
  }, 60000);

  it("reads a pressed word at its full height, however narrow", () => {
    // 9 pt pressed to 70% with Tz, and the same through a text matrix narrower than tall: both are 9 pt tall.
    const [byTz, byMatrix] = pageTexts("BT /F1 9 Tf 70 Tz 1 0 0 1 100 100 Tm (SPK-1-01) Tj ET BT /F1 1 Tf 100 Tz 6.3 0 0 9 100 200 Tm (SPK-1-02) Tj ET");
    expect(byTz!.sizePt).toBeCloseTo(9, 5);
    expect(byTz!.stretch).toBeCloseTo(0.7, 5);
    expect(byMatrix!.sizePt).toBeCloseTo(9, 5);
    expect(byMatrix!.stretch).toBeCloseTo(0.7, 5);
  });
});
