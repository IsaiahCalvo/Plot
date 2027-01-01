import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { packed } from "../src/document/set-schedules/bom.ts";

/** ClickUp rebuild job 61 (Herno) gap 4: Verkada's BR13 contacts come five to a pack. */
describe("rebuild gap 61-4: pack quantity", () => {
  it("rounds up to whole packs and says so; other parts count one each", () => {
    expect(packed("Verkada", "BR13", 7)).toEqual({ qty: 2, words: " (5-pack, 7 used)" });
    expect(packed("Verkada", "BR12-HW", 5).qty).toBe(1);
    expect(packed("Verkada", "AD34", 7)).toEqual({ qty: 7, words: "" });
  });

  it("six BR13 contacts on the BOM buy two packs", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-61p-"));
    mkdirSync(path.join(root, "School"));
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: path.join(root, "School", "School.plt") });
    const set = await runCommand(root, ["device", "set", "School", "DC-1-01", "DC-1-02", "DC-1-03", "DC-1-04", "DC-1-05", "DC-1-06", "--typical", "I16"]);
    expect(set.ok, JSON.stringify(set)).toBe(true);
    const bom = await runCommand(root, ["schedule", "show", "School", "bom"]);
    const text = JSON.stringify(bom);
    expect(text).toMatch(/5-pack, 6 used/);
  }, 60_000);
});
