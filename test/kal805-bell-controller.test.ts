import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Amity (blind test 04 round 5 gap 1, KAL-805 item 7): the sale's LENSBELLWM, "ASAPLING Wall Mount Bell Controller",
 * names no model, and EDC's answer lists it with the head end with no detail (PAGING Bethany p3). Plot printed Z01,
 * the Sapling SMA 3000 900 MHz master clock detail, and named the wall box SMA-3S0-1004-1. An MC typed LENSBELLWM now
 * takes no Typical and lists by EDC's number.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-805-bell-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const device = async (job: string, tag: string) => ((await ok("device", "list", job)) as any[]).find((one) => one.device === tag);

describe("EDC's bell controller (KAL-805 item 7)", () => {
  it("prints no master clock detail and lists as Sapling's Wall Mount Bell Controller, LENSBELLWM", async () => {
    await ok("job", "new", "B", "--name", "B", "--systems", "Paging");
    await ok("closet", "add", "B", "--floor", "1", "--room", "403", "--wall", "existing");
    await ok("device", "add", "B", "--block", "MC", "--sheet", "B01", "--at", "10,10", "--model", "LENSBELLWM");
    const mc = await device("B", "MC-1-01");
    expect(mc.typical).toBeNull();
    expect(mc.cable).toBe("A1");
    const pages = JSON.stringify(await ok("page", "list", "B"));
    expect(pages).not.toMatch(/Master Clock|"Z0\d"/);
    const bom = (await ok("schedule", "show", "B", "bom")) as { groups: { rows: { cells: Record<string, string> }[] }[] };
    const row = bom.groups.flatMap((group) => group.rows).find((one) => one.cells["Part Number"] === "LENSBELLWM")!;
    expect(row.cells.Description).toBe("Wall Mount Bell Controller");
    expect(row.cells.Manufacturer).toBe("Sapling");
    const gear = JSON.stringify(await ok("gear", "list", "B"));
    expect(gear).not.toContain("SMA-3S0-1004-1");
    expect(gear).toContain("Wall Mount Bell Controller");
    const check = JSON.stringify(await ok("job", "check", "B"));
    expect(check).not.toMatch(/MC-1-01[^"]*no Typical|no Typical[^"]*MC-1-01/);
  }, 90_000);

  it("keeps the master clock when you pick its Typical, and for any other model", async () => {
    await ok("job", "new", "C", "--name", "C", "--systems", "Paging");
    await ok("device", "add", "C", "--block", "MC", "--sheet", "B01", "--at", "10,10", "--model", "LENSBELLWM", "--typical", "Z1");
    await ok("device", "add", "C", "--block", "MC", "--sheet", "B01", "--at", "14,10");
    expect((await device("C", "MC-1-01")).typical).toBe("Z1");
    expect((await device("C", "MC-1-02")).typical).toBe("Z1");
  }, 90_000);
});
