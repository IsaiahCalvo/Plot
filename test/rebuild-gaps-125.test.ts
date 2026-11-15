import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/** ClickUp rebuild job 125 (Lodi Housing Authority: cameras at three sites, each priced on its own calculator). */

describe("rebuild gaps 125 (CLI)", () => {
  it("gap 2: schedule show bom --site counts one site's Devices and closet gear alone, and the sites add up to the job", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "g125-"));
    const run = async (...a: string[]): Promise<any> => {
      const reply = await runCommand(root, a);
      if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await run("job", "new", "L", "--name", "L");
    await run("sheet", "add", "L", "--section", "B");
    const sites = [["B01", "IDF A", "De Vries Park", 3], ["B02", "IDF B", "DiChiara", 2]] as const;
    for (const [sheet, closet, building, cameras] of sites) {
      await run("sheet", "own-site", "L", sheet);
      await run("sheet", "building", "L", sheet, "--building", building);
      await run("closet", "add", "L", "--floor", "1", "--name", closet);
      await run("closet", "spot", "L", closet, "--sheet", sheet, "--at", "2,2");
      await run("device", "add", "L", "--block", "Verkada CD53-E", "--sheet", sheet, ...Array.from({ length: cameras }, (_, k) => ["--at", `${10 + k},10`]).flat());
    }
    const qty = (table: { groups: { rows: { cells: Record<string, string> }[] }[] }, part: string) =>
      table.groups.flatMap((g) => g.rows).filter((row) => row.cells["Part Number"] === part).reduce((sum, row) => sum + Number(row.cells.Qty), 0);
    const all = await run("schedule", "show", "L", "bom");
    const a = await run("schedule", "show", "L", "bom", "--site", "De Vries Park");
    const b = await run("schedule", "show", "L", "bom", "--site", "dichiara");
    expect([qty(all, "CD53-E"), qty(a, "CD53-E"), qty(b, "CD53-E")]).toEqual([5, 3, 2]);
    expect(qty(a, "LIC-CAM-3Y-CAP") + qty(b, "LIC-CAM-3Y-CAP")).toBe(qty(all, "LIC-CAM-3Y-CAP"));
    // Hub job 111 gap 6: the whole job's Where names each site, not "Floor 1: 5".
    const where = all.groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows).find((row: { cells: Record<string, string> }) => row.cells["Part Number"] === "CD53-E")!.cells.Where;
    expect(where).toBe("De Vries Park: 3, DiChiara: 2");
    // A camera on no plan yet says so, after the sites (Beaufort, hub job 111 re-check: "No site: 6").
    await run("device", "add", "L", "--block", "Verkada CD53-E");
    const again = await run("schedule", "show", "L", "bom");
    expect(again.groups.flatMap((g: { rows: { cells: Record<string, string> }[] }) => g.rows).find((row: { cells: Record<string, string> }) => row.cells["Part Number"] === "CD53-E")!.cells.Where).toBe("De Vries Park: 3, DiChiara: 2, Not on a plan: 1");
    const reply = await runCommand(root, ["schedule", "show", "L", "bom", "--site", "Nowhere"]);
    expect(reply.ok ? "" : reply.error).toMatch(/There is no site "Nowhere"\. This job has: De Vries Park; DiChiara/);
  }, 90_000);
});
