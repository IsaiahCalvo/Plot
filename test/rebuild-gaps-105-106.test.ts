// ClickUp rebuild gaps, Nov 14: Clinton Twp clocks (hub job 105) and Northern Valley cellular (job 106).
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";

async function inJob(run: (ok: (...argv: string[]) => Promise<any>, root: string) => Promise<void>) {
  const root = mkdtempSync(path.join(tmpdir(), "plot-106-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    await ok("job", "new", "N", "--name", "N");
    await ok("closet", "add", "N", "--floor", "1");
    await run(ok, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const cellsOf = (result: unknown): Record<string, string>[] => {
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

describe("Clinton Twp and Northern Valley (hub jobs 105, 106)", () => {
  it("leaves an existing master clock out of the clock totals (job 105 gap 8)", async () => {
    await inJob(async (ok) => {
      await ok("device", "add", "N", "--block", "MC", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "CW", "--sheet", "B01", "--at", "9,5");
      await ok("device", "status", "N", "MC-1-01", "existing");
      const rows = cellsOf(await ok("schedule", "show", "N", "clocks"));
      expect(rows.some((row) => Object.values(row).includes("Master clocks"))).toBe(false);
    });
  });

  it("buys a cellular booster under Cellular, takes the wiring's subtitle, and pulls no optional by-others cable (job 106 gaps 3 to 5)", async () => {
    await inJob(async (ok, root) => {
      const spec = path.join(root, "m7.json");
      writeFileSync(spec, JSON.stringify({ ...CELLULAR_M7, subtitle: "WilsonPro 1300 Head End" }));
      const made = await ok("typical", "new", "N", "--kind", "misc", "--wiring", spec);
      const code = String(made.label).replace(/^Add Typical /, "");
      await ok("block", "add", "N", "--name", "BDA", "--figure", "equipment", "--category", "Cellular", "--typical", code);
      await ok("device", "add", "N", "--block", "BDA", "--sheet", "B01", "--at", "5,5");
      const shown = JSON.stringify(await ok("typical", "show", "N", code));
      expect(shown).toContain("WilsonPro 1300 Head End");
      const bom = cellsOf(await ok("schedule", "show", "N", "bom"));
      expect(bom.find((row) => row["Part Number"] === "460149")?.System).toBe("Cellular");
      expect(bom.some((row) => /patch panel/i.test(row.Description ?? ""))).toBe(false);
      await ok("typical", "edit", "N", code, "--title", `Miscellaneous Type ${code} Detail`);
      expect(JSON.stringify(await ok("typical", "show", "N", code))).not.toContain(`Type ${code} Miscellaneous`);
    });
  });

  it("runs a booster's coax as one trunk antenna to antenna, each leg landed on the one before (job 106 gaps 1-2)", async () => {
    await inJob(async (ok, root) => {
      const spec = path.join(root, "m7.json");
      writeFileSync(spec, JSON.stringify(CELLULAR_M7));
      const made = await ok("typical", "new", "N", "--kind", "misc", "--wiring", spec);
      const code = String(made.label).replace(/^Add Typical /, "");
      await ok("block", "add", "N", "--name", "BDA", "--figure", "equipment", "--category", "Cellular", "--typical", code);
      await ok("block", "add", "N", "--name", "ANT", "--figure", "equipment", "--category", "Cellular");
      await ok("device", "add", "N", "--block", "BDA", "--sheet", "B01", "--at", "5,5");
      await ok("device", "add", "N", "--block", "ANT", "--sheet", "B01", "--at", "8,5", "--at", "11,5", "--at", "14,5", "--cable", "J2");
      const rows = cellsOf(await ok("schedule", "show", "N", "cable")).filter((row) => row.Cable === "J2" && /^ANT/.test(row.From ?? ""));
      expect(rows.map((row) => row.To)).toEqual(expect.arrayContaining(["ANT-1-01", "ANT-1-02"]));
      const bom = cellsOf(await ok("schedule", "show", "N", "bom")).find((row) => row.Item === "J2");
      expect(bom?.Where).toMatch(/looped through \d+ Devices/);
      const check = JSON.stringify(await ok("check", "N"));
      expect(check).not.toMatch(/ANT-1-0\d's [^"]*has no far end/);
    });
  });
});
