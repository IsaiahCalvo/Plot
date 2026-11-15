import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 92 (OCVTS MATES) gap 1: new doors on an existing panel warned "Not landed" for every conductor. */
describe("rebuild gap 92-1", () => {
  it("a new door on an existing panel lands there, field verify", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { modelFindings } = await import("../src/document/links/document.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-92-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const reply = await runCommand(root, ["device", "status", "School", "ACP-1-01", "existing"]);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    const notLanded = modelFindings(parsePlot(readFileSync(file, "utf8"))).filter((f) => /^CR-|^DC-/.test(f.text.replace(/^Not landed: /, "")) && /no far end/.test(f.text));
    expect(notLanded).toEqual([]);
  }, 60_000);
});
