import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-736, blind test 01 round 3 (Lopatcong MS, access control): the bugs the round found on the access retrofit.
 * Steps from plot-result-3/gaps.md.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-736-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));

/** Bug 2's job: one maglock door (Typical B5) read in and out by two readers. */
async function maglockDoor(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job, "--systems", "Access Control");
  await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "10,10");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "10.2,9.8", "--at", "10.2,10.2");
  await ok("device", "set", job, "CR-1-01", "CR-1-02", "--typical", "B5");
}

describe("bug 2: kept cable on a maglock door", () => {
  it("keeps the Cable Schedule in step, and a new push button and motion sensor get new wire from the box", async () => {
    await maglockDoor("R");
    expect((await ok("schedule", "show", "R", "cable")).sync.line).toBe("Matches the plan.");
    await ok("device", "status", "R", "all", "replace", "--keep", "lock,contact,rex,cable");
    let cable = await ok("schedule", "show", "R", "cable");
    expect(cable.sync.line).toBe("Matches the plan.");
    expect(rowsOf(cable).filter((row) => row.From === "CR-1-01").map((row) => row.Cable)).toEqual(["L1 (LX)", "L2 (LX)", "L3 (LX)", "L4 (LX)", "D1X", "E1X"]);
    // The door's lock and REX are new: only the contact and the home runs stay.
    await ok("device", "status", "R", "CR-1-01", "CR-1-02", "replace", "--keep", "contact,cable");
    cable = await ok("schedule", "show", "R", "cable");
    expect(cable.sync.line).toBe("Matches the plan.");
    const rows = rowsOf(cable).filter((row) => row.From === "CR-1-01");
    expect(rows.map((row) => row.Cable)).toEqual(["L1 (LX)", "L2 (LX)", "L3 (LX)", "L4 (LX)", "D1", "E1"]);
    for (const row of rows.filter((one) => /^[DE]1$/.test(one.Cable ?? ""))) expect(row["Cable Type"]).not.toMatch(/existing/i);
  }, 120_000);
});

describe("bug 3: the in/out maglock door on the riser", () => {
  it("draws no branch for the Door Block or a bare existing door, and the home run carries no box legs", async () => {
    await maglockDoor("Q");
    await ok("closet", "add", "Q", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "Q", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
    await ok("device", "add", "Q", "--block", "D", "--sheet", "B01", "--at", "20,10");
    await ok("device", "status", "Q", "D-1-02", "existing");
    const riser = await ok("riser", "show", "Q");
    const labels = riser.groups.map((group: any) => group.label).join("\n");
    expect(labels).not.toMatch(/D-1-0[12]/);
    expect(riser.groups.map((group: any) => group.cables).join(" ")).not.toMatch(/Cable not set|[DE]1/);
    expect(riser.closets.find((closet: any) => closet.closet === "MDF").right).toBe("(2)L");
    // The exit reader's tick names its reader cable alone; the door's own reader keeps Schneider's "L,D1,E1".
    expect(riser.groups.find((group: any) => group.devices.includes("CR-1-02")).cables).toBe("(1) L");
  }, 120_000);
});

describe("bug 4: the exit reader's Point Schedule row", () => {
  it("lists its reader and reader cable alone, and the door's row keeps the lock", async () => {
    const points = rowsOf(await ok("schedule", "show", "Q", "access"));
    const exit = points.find((row) => /Exit/.test(row["Point Name"] ?? ""))!;
    expect([exit["Block List"], exit.Cables, exit["Lock Type (Fail Safe/Secure)"], exit["Unlock on FA"]]).toEqual(["CR(T1)", "L", "", ""]);
    const door = points.find((row) => row["Point Name"] === "D-1-01")!;
    expect(door["Block List"]).toMatch(/LU\(T\d\)/);
  }, 120_000);
});

describe("bug 5: the door license line names the door's Typical", () => {
  it("gives a Door Block its reader's Typical code, never a blank one", async () => {
    const bom = rowsOf(await ok("schedule", "show", "Q", "bom"));
    const license = bom.find((row) => /^LIC-AC-/.test(row["Part Number"] ?? ""))!;
    expect(license.Item).toMatch(/^[A-Z]\d+(, [A-Z]\d+)*$/);
  }, 60_000);
});
