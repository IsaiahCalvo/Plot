import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Great Meadows job 163 gap 6 and Denville job 156 gap 2: tags ran on across three schools (ST-E-1-01 to -26).
 * Each own-site Sheet is its own school, so each numbers its tags from 01, even one saved with no building.
 */
describe("job 163 gap 6: each own-site school numbers its own tags", () => {
  it("restarts tags on each own-site Sheet, with or without a typed building", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-163-"));
    try {
      const ok = async (...argv: string[]) => { const r: any = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
      await ok("job", "new", "D", "--name", "D");
      await ok("sheet", "add", "D", "--section", "B", "--floor", "1");
      await ok("sheet", "add", "D", "--section", "B", "--floor", "1");
      const schools = [["B01", "Valleyview MS"], ["B02", "Riverview ES"], ["B03", "Lakeview ES"]];
      for (const [sheet, site] of schools) {
        await ok("sheet", "own-site", "D", sheet!);
        await ok("sheet", "title", "D", sheet!, "--field", "site", "--value", site!);
      }
      // A school saved before own-site Sheets named a building still counts as its own school.
      await ok("sheet", "building", "D", "B03", "--building", "");
      for (const sheet of ["B01", "B01", "B02", "B03", "B03"]) await ok("device", "add", "D", "--block", "C", "--sheet", sheet, "--at", "5,5");
      const rows = ((await ok("device", "list", "D")) as any[]).map((d) => `${d.sheet} ${d.device}`);
      expect(rows).toEqual(["B01 C-1-01", "B01 C-1-02", "B02 C-1-01", "B03 C-1-01", "B03 C-1-02"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
