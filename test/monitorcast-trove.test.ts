import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * South Amboy gap 4 (shared S28-4): EDC's calculator buys Altronix Trove kits for i-PRO MonitorCast
 * panels, not LifeSafety Power; the catalog takes the one-door LP1501 and the 16-input MR16IN.
 */

let root = "";
const JOB = "Amboy";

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

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-mc-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--room", "Storage");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6");
  await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,6", "--door", "101");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("MonitorCast panels and Mercury parts", () => {
  it("puts a MonitorCast panel in i-PRO's Trove2 kit with its own power, not LifeSafety Power", async () => {
    await ok("device", "set", JOB, "ACP-1-01", "--model", "MonitorCast");
    const lines = await bom();
    expect(lines.some((l) => l.includes("MC-T2MK7F8MC"))).toBe(true);
    expect(lines.some((l) => /E8M2|FPO/.test(l))).toBe(false);
    // The kit's eFlow104NB and VR6 come with it: never bought again.
    expect(lines.some((l) => /eFlow104NB|VR6/.test(l))).toBe(false);
    expect(lines.find((l) => l.includes("12 V 12 Ah"))).toMatch(/\| 2 \|/);
    expect((await cells("enclosure"))[0]!["Enclosure Part Number"]).toBe("MC-T2MK7F8MC");
  });

  it("keeps LifeSafety Power when the Model names it", async () => {
    await ok("device", "set", JOB, "ACP-1-01", "--model", "MonitorCast LSP");
    expect((await bom()).some((l) => l.includes("E8M2"))).toBe(true);
  });

  it("builds a one-door LP1501 panel when the Model names it, and takes an MR16IN by hand", async () => {
    await ok("device", "set", JOB, "ACP-1-01", "--model", "Mercury LP1501");
    expect((await bom()).some((l) => l.includes("LP1501"))).toBe(true);
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "MR16IN");
    expect((await bom()).some((l) => l.includes("MR16IN"))).toBe(true);
  });

  it("builds an i-PRO MC-MP1501 head with MR52s for the doors past its one (Manchester Phase 3 gap 1)", async () => {
    for (const [x, door] of [["11", "102"], ["12", "103"]]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},6`, "--door", door!);
    await ok("device", "set", JOB, "ACP-1-01", "--model", "MC-MP1501");
    const lines = await bom();
    expect(lines.some((l) => l.includes("MC-MP1501"))).toBe(true);
    expect(lines.some((l) => /LP1501|[LM]P1502/.test(l))).toBe(false);
    // Three doors: one on the head, two on one MR52.
    expect(lines.find((l) => l.includes("MR52"))).toMatch(/\| 1 \|/);
  });

  it("leaves licenses off the Bill of Materials when the job says none, and lists them again", async () => {
    await ok("device", "set", JOB, "ACP-1-01", "--model", "MonitorCast");
    for (const [x, door] of [["11", "102"], ["12", "103"], ["13", "104"]]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},6`, "--door", door!);
    expect((await bom()).some((l) => /LIC-|IPMC-UL/.test(l))).toBe(true);
    await ok("schedule", "licenses", JOB, "none");
    expect((await bom()).some((l) => /LIC-|IPMC-UL/.test(l))).toBe(false);
    expect(await ok("schedule", "licenses", JOB)).toEqual({ years: 5, listed: false });
    await ok("schedule", "licenses", JOB, "on");
    expect((await bom()).some((l) => /LIC-|IPMC-UL/.test(l))).toBe(true);
  });

  it("takes a typed count and part for a license line, and gives Plot's line back", async () => {
    const line = (await bom()).find((l) => /LIC-|IPMC-UL/.test(l))!;
    const part = /(LIC-[\w-]+|IPMC-UL[\w-]*)/.exec(line)![1]!;
    await ok("schedule", "licenses", JOB, "--count", `${part}=17`, "--part", `${part}=TYPED-LICENSE`);
    const typed = (await bom()).find((l) => l.includes("TYPED-LICENSE"))!;
    expect(typed).toMatch(/\| 17 \|/);
    expect((await bom()).some((l) => l.includes(part))).toBe(false);
    expect((await runCommand(root, ["schedule", "licenses", JOB, "--count", "LIC-NOPE=2"])).ok).toBe(false);
    await ok("schedule", "licenses", JOB, "--plot", part);
    expect((await bom()).find((l) => /LIC-|IPMC-UL/.test(l))).toBe(line);
  });
});
