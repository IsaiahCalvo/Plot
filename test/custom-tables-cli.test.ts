import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { createProject, parsePlot } from "../src/document/model.ts";
import { inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { customTablesOf } from "../src/document/tables/custom.ts";

/** Slice 17: `plot table add|columns|rows|import` builds a table an agent can print. */

describe("plot table", () => {
  it("adds a table from a file, changes its columns and rows, imports, and prints it on two Sheets", { timeout: 180_000 }, async () => {
    const root = mkdtempSync(path.join(process.cwd(), ".plot-jobs-custom-table-"));
    try {
      mkdirSync(path.join(root, "School"));
      const plt = path.join(root, "School", "School.plt");
      saveNewPlot({ document: createProject({ name: "Test School" }), path: plt });
      const cli = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      const csv = path.join(root, "owner.csv");
      writeFileSync(csv, ["Tag,Description,Room", ...Array.from({ length: 120 }, (_, i) => `OE-${i + 1},Owner TV ${i + 1},${100 + i}`)].join("\n"));
      const added = await cli("table", "add", "School", "--title", "Owner Equipment", "--file", csv);
      expect(added.table).toBe("t1");
      expect(added.columns).toEqual(["Tag", "Description", "Room"]);
      expect(added.rows).toBe(120);
      expect((added.sheets as string[]).length).toBeGreaterThan(1);
      await cli("table", "columns", "School", "Owner Equipment", "--add", "Qty", "--rename", "Room=Location", "--move", "Qty", "--before", "Description");
      expect((await cli("table", "columns", "School", "t1")).columns).toEqual(["Tag", "Qty", "Description", "Location"]);
      await expect(cli("table", "columns", "School", "t1", "--rename", "Qty=Tag")).rejects.toThrow(/already a column called Tag/);
      await cli("table", "rows", "School", "t1", "--row", "2", "--col", "Qty", "--value", "3");
      await cli("table", "rows", "School", "t1", "--add", '[{"Tag":"OE-999","Description":"Piano"}]');
      const rows = (await cli("table", "rows", "School", "t1")).rows as { row: number; cells: Record<string, string> }[];
      expect(rows).toHaveLength(121);
      expect(rows[1]!.cells.Qty).toBe("3");
      expect(rows.at(-1)!.cells.Description).toBe("Piano");
      // Export, change one cell in "Excel", import it back.
      const out = path.join(root, "owner.tsv");
      await cli("table", "export", "School", "t1", "--out", out);
      const lines = readFileSync(out, "utf8").split(/\r?\n/);
      lines[3] = lines[3]!.replace("Owner TV 3", "Owner projector 3");
      writeFileSync(out, lines.join("\n"));
      const imported = await cli("table", "import", "School", "t1", "--file", out);
      expect(imported.message).toMatch(/Changed 1 cell on 1 row/);
      await cli("schedule", "columns", "School", "custom:t1", "--print", "Tag,Description");
      const list = (await cli("schedule", "list", "School")) as unknown as { schedule: string }[];
      expect(list.at(-1)!.schedule).toBe("custom:t1");
      // The issued set prints the table across its Sheets, title band and header on each.
      const doc = parsePlot(readFileSync(plt, "utf8"));
      const table = customTablesOf(doc)[0]!.table;
      expect(table.rows[2]![2]).toBe("Owner projector 3");
      const text = inspectIssuePdf(await renderIssuePdf(doc)).text.join("\n");
      expect(text).toContain("Owner Equipment (continued)");
      // The title block names the run as every run in the set: "Owner Equipment 1 of 2" (UI audit 9).
      expect(text).toMatch(/Owner Equipment 1 of \d/);
      expect(text).not.toMatch(/Owner Equipment \(\d+ of \d+\)/);
      expect(text).toContain("Owner projector 3");
      expect(text).not.toContain("Location");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
