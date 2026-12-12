import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuilds (Davion): a second IDF across a warehouse kept Plot's CAT6 backbone, 410 ft, with no word. */

describe("a copper backbone past a copper run", () => {
  it("warns on Issue, and fiber clears it", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-backbone-"));
    try {
      mkdirSync(path.join(root, "Shop"));
      const plot = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      await plot("job", "new", "Shop", "--name", "Shop");
      await plot("sheet", "plan", "Shop", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--printed", "1/16\" = 1'-0\"");
      await plot("closet", "add", "Shop", "--floor", "1", "--name", "IDF 1");
      await plot("closet", "add", "Shop", "--floor", "1", "--name", "IDF 2");
      await plot("closet", "spot", "Shop", "IDF 1", "--sheet", "B01", "--at", "1,1");
      await plot("closet", "spot", "Shop", "IDF 2", "--sheet", "B01", "--at", "30,20");
      const warned = ((await plot("job", "issue", "Shop")).warnings ?? []) as string[];
      expect(warned.some((line) => /backbone from IDF 2 to IDF 1 is A1, copper, and about \d+ ft/.test(line))).toBe(true);
      await plot("riser", "backbone", "edit", "Shop", "--from", "IDF 2", "--to", "IDF 1", "--cables", "N1");
      const after = ((await plot("job", "issue", "Shop")).warnings ?? []) as string[];
      expect(after.some((line) => /backbone from IDF 2/.test(line))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
