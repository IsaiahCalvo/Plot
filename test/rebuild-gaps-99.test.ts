// ClickUp rebuild gaps, Nov 14: Schroth School paging (hub job 99), a Nyquist head end with an AMP Device.
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

async function schroth(run: (ok: (...argv: string[]) => Promise<any>) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-99-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "S", "--name", "S");
    await ok("closet", "add", "S", "--floor", "1");
    await ok("device", "add", "S", "--block", "PA");
    await ok("device", "add", "S", "--block", "AMP", "--sheet", "B01", "--at", "6,5");
    await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", "20,20");
    await ok("device", "add", "S", "--block", "SPK", "--sheet", "B01", "--at", "22,20");
    await run(ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const rowsOf = (result: unknown): Record<string, string>[] => {
  const out: Record<string, string>[] = [];
  const walk = (o: unknown) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") {
      const cells = (o as { cells?: unknown }).cells;
      if (cells && typeof cells === "object" && !Array.isArray(cells)) out.push(cells as Record<string, string>);
      Object.values(o).forEach(walk);
    }
  };
  walk(result);
  return out;
};

describe("Schroth School paging (hub job 99)", () => {
  it("buys one amplifier and one cabinet when an AMP feeds the zones, not the head end's too (gap 1)", async () => {
    await schroth(async (ok) => {
      await ok("device", "set", "S", "AMP-1-01", "--zone", "1, 2");
      const parts = rowsOf(await ok("schedule", "show", "S", "bom"));
      const qty = (part: string) => parts.filter((row) => row["Part Number"] === part).reduce((sum, row) => sum + Number(row.Qty), 0);
      expect(qty("NQ-A4060-G2")).toBe(1);
      expect(qty("MA-EWR-10-17SD")).toBe(1);
    });
  });

  it("feeds a zone whose name holds a comma when the AMP's Zone list quotes it, and runs a zone at 25 V (gaps 2, 3)", async () => {
    await schroth(async (ok) => {
      await ok("device", "set", "S", "AMP-1-01", "--zone", '"Classrooms, Offices and Hallways" @ 25 V, Gym');
      await ok("device", "set", "S", "SPK-1-01", "--zone", "Classrooms, Offices and Hallways");
      await ok("device", "set", "S", "SPK-1-02", "--zone", "Gym");
      const zones = rowsOf(await ok("schedule", "show", "S", "zones"));
      expect(zones.map((row) => [row.Name, row["Fed By (Amp, Channel)"], row["Line V"]])).toEqual([
        ["Classrooms, Offices and Hallways", "AMP-1-01, Ch 1", "25 V"],
        ["Gym", "AMP-1-01, Ch 2", "70 V"],
      ]);
      const taps = JSON.stringify(await ok("schedule", "show", "S", "av"));
      expect(taps).toContain("1 W @ 25 V");
      expect(taps).toContain("1 W @ 70 V");
    });
  });
});
