import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 128 (Bethlehem Township, Brivo) gap 2: no Brivo cloud subscription rule; typed by hand. */
describe("rebuild gap 128-2: Brivo door subscription", () => {
  it("buys one per reader door on a Brivo panel", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { licenseLines } = await import("../src/document/set-schedules/bom-licenses.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-128-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const reply = await runCommand(root, ["panel", "set", "School", "ACP-1-01", "--model", "Brivo ACS6100"]);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    const doc = parsePlot(readFileSync(file, "utf8"));
    const line = licenseLines(doc as never, doc.devices).find((l) => l.part === "Brivo Access Door");
    expect(line?.qty).toBeGreaterThan(0);
    expect(line?.maker).toBe("Brivo");
  }, 120_000);
});
