import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 101 (Schweid & Sons, cable and terminate five owner cameras) gap 2: the BOM bought their licenses. */
describe("rebuild gap 101-2", () => {
  it("an owner-furnished camera buys no license; the EDC ones still do", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { licenseLines } = await import("../src/document/set-schedules/bom-licenses.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-101-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const camLicenses = () => {
      const doc = parsePlot(readFileSync(file, "utf8"));
      return licenseLines(doc as never, doc.devices).filter((line) => /^LIC-CAM-3Y/.test(line.part)).reduce((sum, line) => sum + line.qty, 0);
    };
    const before = camLicenses();
    expect(before).toBeGreaterThan(0);
    const list = (await runCommand(root, ["device", "list", "School"])) as { result: { device: string }[] };
    const tags = list.result.map((row) => row.device).filter((tag) => /^C-/.test(tag));
    const reply = await runCommand(root, ["device", "status", "School", ...tags.slice(1), "owner"]);
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    const left = camLicenses();
    expect(left).toBeLessThan(before);
    expect(left).toBeLessThanOrEqual(1);
  }, 120_000);
});
