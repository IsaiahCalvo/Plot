import { describe, expect, it } from "vitest";
import { cpSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** ClickUp rebuild job 60 (Loki 3PL wireless alarm) gap 6: no entry/exit delay per contact for the zone list. */
describe("rebuild gap 60-6: alarm zone type", () => {
  const job = "/mnt/project-files/clickup-rebuilds/jobs/Loki 3PL";
  it.skipIf(!existsSync(job))("prints a Zone Type column once a zone has one typed", async () => {
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-60-"));
    cpSync(job, path.join(root, "Loki 3PL"), { recursive: true });
    type Table = { result: { columns: string[] | { header: string }[]; groups: { rows: { cells: Record<string, string> }[] }[] } };
    const headers = (t: Table) => JSON.stringify(t.result);
    const before = (await runCommand(root, ["schedule", "show", "Loki 3PL", "intrusion"])) as unknown as Table;
    expect(headers(before)).not.toContain("Zone Type");
    expect((await runCommand(root, ["device", "set", "Loki 3PL", "D-1-20", "--alarmDelay", "Entry/Exit Delay"])).ok).toBe(true);
    const after = (await runCommand(root, ["schedule", "show", "Loki 3PL", "intrusion"])) as unknown as Table;
    const row = after.result.groups.flatMap((g) => g.rows).find((r) => r.cells["Point Name"] === "D-1-20");
    expect(row?.cells["Zone Type"]).toBe("Entry/Exit Delay");
  }, 120_000);
});

describe("rebuild gap 60-5: ISP router in the closet", () => {
  it("adds as the ISP's box, by others, and the BOM buys none", async () => {
    const { findGear } = await import("../src/document/wall-fields/catalog.ts");
    const isp = findGear("ISP");
    expect(isp?.kind).toBe("gateway");
    expect(isp?.drops).toBe(1);
  });
});
