// KAL-612 fixes 159, item 2: `gear set --by` asked again succeeds with nothing changed (Amity round 5's command list).
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

describe("gear set --by when the box already reads that way (fixes 159)", () => {
  it("succeeds with changed false and a note; a mixed request that changes nothing still fails", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-f159-by-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: path.join(root, "School", "School.plt") });
      const file = path.join(root, "School", "School.plt");
      const first = await runCommand(root, ["gear", "set", "School", "MDF", "PDU-1", "--by", "others"]);
      expect(first.ok).toBe(true);
      const saved = readFileSync(file, "utf8");
      const again = await runCommand(root, ["gear", "set", "School", "MDF", "PDU-1", "--by", "others"]);
      expect(again).toMatchObject({ ok: true, result: { changed: false, note: "PDU-1 is already furnished by others. Nothing changed." } });
      expect(readFileSync(file, "utf8")).toBe(saved);
      // Back to Plot's pick, then plot again: same.
      expect((await runCommand(root, ["gear", "set", "School", "MDF", "PDU-1", "--by", "plot"])).ok).toBe(true);
      expect(await runCommand(root, ["gear", "set", "School", "MDF", "PDU-1", "--by", "plot"])).toMatchObject({ ok: true, result: { changed: false, note: "PDU-1 is already on Plot's pick. Nothing changed." } });
      // --by with another flag that changes nothing is still refused, as before.
      const ports = await runCommand(root, ["gear", "set", "School", "MDF", "SW-1-01", "--by", "plot", "--open-ports", "plot"]);
      expect(ports.ok).toBe(false);
      expect(!ports.ok && ports.error).toMatch(/already reads that way/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
