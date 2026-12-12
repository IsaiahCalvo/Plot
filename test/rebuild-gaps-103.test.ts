import { describe, expect, it } from "vitest";
import { cpSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 103 (Woodbury West End, WilsonPro 1300) gap 4: parts that ship in the kit were bought again. */
describe("rebuild gap 103-4: kit credit", () => {
  const job = "/mnt/project-files/clickup-rebuilds/jobs/Woodbury West End";
  it.skipIf(!existsSync(job))("a row saying '1 in the kit' buys the rest, as the calculator does", async () => {
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-103-"));
    cpSync(job, path.join(root, "Woodbury West End"), { recursive: true });
    const bom = (await runCommand(root, ["schedule", "show", "Woodbury West End", "bom"])) as unknown as { result: { groups: { rows: { cells: Record<string, string> }[] }[] } };
    const rows = bom.result.groups.flatMap((g) => g.rows).filter((r) => /in the kit/.test(r.cells.Description ?? ""));
    const qty = (word: RegExp) => rows.find((r) => word.test(r.cells.Description ?? ""))?.cells.Qty;
    expect(qty(/Donor/)).toBe("2");
    expect(qty(/Dome/)).toBe("3");
    expect(qty(/Lightning/)).toBe("2");
  }, 120_000);
});
