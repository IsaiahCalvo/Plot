import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-691, from blind test round 2 (round-2-summary.md, "Bugs found"): a door read both ways bought two sets of hardware
 * (job 01, Lopatcong), the NVR's "no model yet" warning reached only gear list (job 03, Del Campo), and Orange's PA
 * tie-in printed LENS-2 on a LENS-3 head end (job 04, Amity).
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function job(name: string): Promise<(...argv: string[]) => Promise<any>> {
  root = mkdtempSync(path.join(tmpdir(), "plot-691-"));
  const ok = async (...argv: string[]) => {
    const reply = (await runCommand(root, argv)) as any;
    expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
    return reply.result;
  };
  await ok("job", "new", name, "--name", name);
  return ok;
}

type Row = { cells: Record<string, string> };
const rowsOf = (table: any): Row[] => (table.groups ?? []).flatMap((group: { rows: Row[] }) => group.rows);
const qty = (rows: Row[], part: string): number => rows.filter((row) => row.cells["Part Number"] === part).reduce((sum, row) => sum + Number(row.cells.Qty), 0);

describe("a door read both ways has one set of hardware", () => {
  async function inAndOut(ok: (...argv: string[]) => Promise<any>) {
    await ok("closet", "add", "L", "--floor", "1");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
    // The steps from round 2: a D, two readers with no --door, then the same Typical on both.
    await ok("device", "add", "L", "--block", "D", "--sheet", "B01", "--at", "17.90,9.99");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "18.08,9.75", "--at", "18.03,10.28");
    await ok("device", "set", "L", "CR-1-01", "CR-1-02", "--typical", "B5");
  }

  it("buys two readers and one lock, push button, REX, contact and door license", async () => {
    const ok = await job("L");
    await inAndOut(ok);
    const rows = rowsOf(await ok("schedule", "show", "L", "bom"));
    expect(qty(rows, "AD34")).toBe(2);
    for (const part of ["M62", "TS-14", "DS160", "4460A", "LIC-AC-5Y-CAP"]) expect(qty(rows, part), part).toBe(1);
    expect(rows.some((row) => /no Typical yet/.test(row.cells.Description ?? ""))).toBe(false);
  }, 120_000);

  it("lands the exit reader's reader cable alone, with no lock", async () => {
    const ok = await job("L");
    await inAndOut(ok);
    const rows = (await ok("schedule", "show", "L", "termination")).rows as Row[];
    const exit = rows.find((row) => row.cells.Door === "D-1-01 Exit")!;
    expect(exit.cells).toMatchObject({ Cables: "L1", "Lock Power": "No lock" });
    expect(rows.find((row) => row.cells.Door === "D-1-01")!.cells["Lock Power"]).toMatch(/relay/);
  }, 120_000);

  it("says nothing of a missing Typical on the Door Block its readers' Typical draws", async () => {
    const ok = await job("L");
    await inAndOut(ok);
    const issued = await ok("job", "issue", "L", "--out", path.join(root, "L.pdf"));
    expect((issued.warnings as string[]).filter((line) => /D-1-01/.test(line))).toEqual([]);
  }, 120_000);

  it("buys one door license for a Door Block with one reader", async () => {
    const ok = await job("L");
    await ok("closet", "add", "L", "--floor", "1");
    await ok("device", "add", "L", "--block", "ACP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "L", "--block", "D", "--sheet", "B01", "--at", "17.90,9.99");
    await ok("device", "add", "L", "--block", "CR", "--sheet", "B01", "--at", "18.08,9.75", "--typical", "B5");
    expect(qty(rowsOf(await ok("schedule", "show", "L", "bom")), "LIC-AC-5Y-CAP")).toBe(1);
  }, 120_000);
});

describe("an NVR with no model yet", () => {
  // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
  const WARNING = "NVR-1 in MDF records new cameras, so you supply it, but it has no model yet. Pick its model: the Storage and Bandwidth table gives the storage it needs.";

  it("is in job issue and fails job check, until it has a model", async () => {
    const ok = await job("N");
    await ok("closet", "add", "N", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "N", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5");
    expect((await ok("job", "issue", "N", "--out", path.join(root, "N.pdf"))).warnings).toContain(WARNING);
    const check = await ok("job", "check", "N");
    expect(check.checks.issue.failing).toContain(WARNING);
    await ok("gear", "set", "N", "MDF", "NVR-1", "--model", "NVR-RL-1-48TB-V8");
    expect((await ok("job", "check", "N")).checks.issue.failing ?? []).not.toContain(WARNING);
  }, 120_000);
});

describe("a PA tie-in on a LENS-3 head end", () => {
  it("buys LENSBASE3A, and a LENS-2 head end still buys LENS-2", async () => {
    const ok = await job("X");
    await ok("closet", "add", "X", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "X", "--block", "LENS-3", "--sheet", "B01", "--at", "5,5", "--typical", "X12");
    await ok("device", "add", "X", "--block", "LENS-2", "--sheet", "B01", "--at", "9,5", "--typical", "X12");
    const tieIns = rowsOf(await ok("schedule", "show", "X", "bom")).filter((row) => /PA Tie-In/.test(row.cells.Description ?? ""));
    expect(tieIns.map((row) => row.cells["Part Number"]).sort()).toEqual(["LENS-2", "LENSBASE3A"]);
  }, 120_000);
});
