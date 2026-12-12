import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 67 (Hopatcong PD) gap 3: existing cameras kept on a Command Connector were only BOM rows. */
describe("rebuild gap 67-3: existing cameras on a Command Connector", () => {
  it("an existing camera on a CC still takes a camera license; a plain existing one does not", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { licenseLines } = await import("../src/document/set-schedules/bom-licenses.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-67-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const cams = () => {
      const doc = parsePlot(readFileSync(file, "utf8"));
      const work = doc.devices.filter((d) => d.status !== "existing");
      return licenseLines(doc as never, work).filter((l) => /^LIC-CAM-5Y/.test(l.part)).reduce((n, l) => n + l.qty, 0);
    };
    const list = (await runCommand(root, ["device", "list", "School"])) as unknown as { result: { device: string }[] };
    const tags = list.result.map((r) => r.device).filter((t) => /^C-/.test(t));
    // A Verkada camera: one whose license counts now.
    const before = cams();
    let tag = "";
    for (const t of tags) {
      await runCommand(root, ["device", "status", "School", t, "existing"]);
      if (cams() < before) { tag = t; break; }
      await runCommand(root, ["device", "status", "School", t, "new"]);
    }
    expect(tag).not.toBe("");
    expect(cams()).toBe(before - 1);
    expect((await runCommand(root, ["device", "set", "School", tag, "--model", "Existing analog camera on Command Connector CC500"])).ok).toBe(true);
    expect(cams()).toBe(before);
  }, 180_000);
});
