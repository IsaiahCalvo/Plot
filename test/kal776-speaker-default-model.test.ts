import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * NWR7 (blind test 05 round 4 gap 2, KAL-776 item 8): a speaker added with no --model bought the library's
 * S86T725PG8WBR. EDC sells LENSSPKR2, the Bogen S86T725PG8WVR, on every paging job we hold (NWR7's Elements list, all
 * 24 rows; Amity's paging quote). A new SPK on its Block's Typical now takes it; a typed Model wins.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-776-spk-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const models = async (job: string) => Object.fromEntries(((await ok("device", "list", job)) as any[]).map((one) => [one.device, one.fields?.model ?? ""]));
const bomParts = async (job: string) => ((await ok("schedule", "show", job, "bom")).groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells["Part Number"]));

describe("the SPK Block's default model (KAL-776 item 8)", () => {
  it("a speaker with no --model buys EDC's LENSSPKR2", async () => {
    await ok("job", "new", "P", "--name", "P", "--systems", "Paging");
    await ok("device", "add", "P", "--block", "SPK", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "P", "--block", "SPK");
    expect(Object.values(await models("P"))).toEqual(["LENSSPKR2", "LENSSPKR2"]);
    const parts = await bomParts("P");
    expect(parts).toContain("S86T725PG8WVR");
    expect(parts).not.toContain("S86T725PG8WBR");
  }, 60_000);

  it("a typed model wins, and a speaker on a Typical of its own gets none", async () => {
    await ok("job", "new", "Q", "--name", "Q", "--systems", "Paging");
    await ok("device", "add", "Q", "--block", "SPK", "--sheet", "B01", "--at", "5,5", "--model", "S86T725PG8WBR");
    await ok("device", "add", "Q", "--block", "SPK", "--sheet", "B01", "--at", "8,5", "--typical", "V14");
    expect(Object.values(await models("Q"))).toEqual(["S86T725PG8WBR", ""]);
  }, 60_000);
});
