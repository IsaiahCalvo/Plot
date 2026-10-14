// Bughunt 31: bughunt 30's left list, then a fresh workflow (docs/ui/build-v4/BUGHUNT-31.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { applyPatchingExcelOn, parsePatchingTable } from "../src/document/patching.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

beforeAll(() => {
  sample();
}, 180000);

describe("bughunt 31: bughunt 30's left list", { timeout: 60000 }, () => {
  const HEAD = ["Tag", "Description", "Sheet", "Location", "Switch", "Switch port", "Patch-panel port", "VLAN", "IP", "Subnet mask", "Gateway", "MAC"];
  const blank = HEAD.map(() => "");
  const row = (cells: Record<string, string>): string[] => HEAD.map((head) => cells[head] ?? "");

  it("lists a row with no tag under Not imported, by what it holds", () => {
    const rows = parsePatchingTable([HEAD, row({ IP: "10.20.0.50" }), row({ Description: "Lobby cam" }), blank]);
    const { report } = applyPatchingExcelOn({ document: sample() as never, rows });
    const noTag = report.skipped.filter((s) => s.reason === "no-tag");
    expect(noTag.map((s) => [s.tag, s.why])).toEqual([
      ["No tag", "This row has no tag, so Plot can't tell which Device it is. Its IP is 10.20.0.50."],
      ["No tag", "This row has no tag, so Plot can't tell which Device it is. Its Description is Lobby cam."],
    ]);
  });

  it("says nothing about a blank row", () => {
    const rows = parsePatchingTable([HEAD, blank, row({ Tag: "  " })]);
    expect(applyPatchingExcelOn({ document: sample() as never, rows }).report.skipped).toEqual([]);
  });

  it("names the job's own file in the Issue dialog's hint", () => {
    const html = renderPrintDialogHtml({ ...printPromptFrom(sample()), fileStem: "Sample School" });
    expect(html).toContain('like "Sample School Rev <span data-print-rev-hint>');
    expect(html).not.toContain('"Job Rev');
  });
});
