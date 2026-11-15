import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 96 (Ringwood Ryerson) gap 2: a 24 VDC QEL (1.0 A inrush) at about 300 ft of lock pair. */
describe("rebuild gap 96-2: lock voltage drop", () => {
  it("warns on a QEL door's long lock run and names the PS914; a short run passes", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const { saveNewPlot } = await import("../src/document/files.ts");
    const { runCommand } = await import("../src/agent/commands.ts");
    const { parsePlot } = await import("../src/document/model.ts");
    const { lockDropChecks } = await import("../src/document/systems/lock-drop-check.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-96d-"));
    mkdirSync(path.join(root, "School"));
    const file = path.join(root, "School", "School.plt");
    saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: file });
    const ok = async (...args: string[]) => {
      const reply = await runCommand(root, args);
      expect(reply.ok, JSON.stringify(reply)).toBe(true);
      return (reply as { result: { device?: string; devices?: string[] } }).result;
    };
    const name = "CR-1-01";
    await ok("device", "set", "School", name, "--typical", "A28", "--cableLength", "300");
    const far = lockDropChecks(parsePlot(readFileSync(file, "utf8")) as never);
    expect(far.map((f) => f.text).join("\n")).toMatch(/300 ft of 18 AWG to a 1000 mA .*PS914/);
    await ok("device", "set", "School", name, "--cableLength", "40");
    expect(lockDropChecks(parsePlot(readFileSync(file, "utf8")) as never)).toEqual([]);
  }, 60_000);
});
