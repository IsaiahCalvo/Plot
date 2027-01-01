import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * South Amboy gap 5 (shared S28-5): door-ajar points. Library E1 is a door contact home run to an
 * MR16IN input; Plot adds an MR16IN for each sixteen points and lands each on its own input.
 */

let root = "";
const JOB = "Points";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (table: string) => {
  const shown = (await ok("schedule", "show", JOB, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};
const bom = async () => (await cells("bom")).map((c) => Object.values(c).filter(Boolean).join(" | "));

async function points(n: number): Promise<void> {
  for (let i = 1; i <= n; i += 1) {
    await ok("device", "add", JOB, "--block", "DC", "--sheet", "B01", "--at", `${2 + i * 0.5},9`, "--door", String(200 + i));
    await ok("device", "set", JOB, `DC-1-${String(i).padStart(2, "0")}`, "--typical", "E1");
  }
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-e1-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "Storage");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("door monitor points (E1)", () => {
  it("lands seventeen points on two MR16INs' inputs, beside a card reader door on the controller", async () => {
    await ok("device", "set", JOB, "ACP-1-01", "--model", "Mercury MP1502");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,6", "--door", "101");
    await ok("device", "set", JOB, "CR-1-01", "--typical", "A1");
    await points(17);
    expect((await bom()).find((l) => l.startsWith("Board") && l.includes("MR16IN"))).toMatch(/\| 2 \|/);
    const rows = await cells("access");
    const at = (door: string) => rows.find((r) => r["Point Name"] === door)!;
    expect(at("101")["Access Control Board"]).toBe("A (MP1502)");
    expect(at("201")["Access Control Board"]).toBe("B (MR16IN)");
    expect(at("201")["Access Control Board Terminations"]).toBe("DC(L3)-Input 1");
    expect(at("216")["Access Control Board Terminations"]).toBe("DC(L3)-Input 16");
    expect(at("217")["Access Control Board"]).toBe("C (MR16IN)");
    expect(at("217")["Access Control Board Terminations"]).toBe("DC(L3)-Input 1");
    // No lock: nothing to release on a fire alarm, and no lock type.
    expect(at("201")["Unlock on FA"]).toBe("");
    expect(at("201")["Lock Type (Fail Safe/Secure)"]).toBe("");
    const issued = await ok("job", "issue", JOB, "--out", "points.pdf");
    expect((issued.warnings as string[]).filter((w) => /Wrong Typical|Wrong landing|No free|intrusion/i.test(w))).toEqual([]);
  }, 120_000);

  it("puts points alone in a Trove1 kit with an LP1501 and an MR16IN, as EDC's calculator buys South Amboy Elementary", async () => {
    await ok("device", "set", JOB, "ACP-1-01", "--model", "Mercury LP1501");
    await points(7);
    const lines = await bom();
    expect(lines.some((l) => l.includes("T1MK1F4"))).toBe(true);
    expect(lines.some((l) => l.includes("LP1501"))).toBe(true);
    expect(lines.find((l) => l.startsWith("Board") && l.includes("MR16IN"))).toMatch(/\| 1 \|/);
    expect(lines.some((l) => /AL600ULACM|AL400ULPD8|Trove2M2/.test(l))).toBe(false);
  });
});
