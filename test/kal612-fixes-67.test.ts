import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/**
 * Blind test set 4 job 02 round 3, EDC's Norwood modular building (KAL-612 fixes 67):
 * /mnt/project-files/blind-test-4/02-norwood-trailer-doors/plot-result-3/gaps.md, bugs 1 to 4. The front door's TD53 is
 * its own controller on A45, its strikes on the AC43's lock supply; the side doors are A44 readers on the AC43.
 */

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f67-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 600)).toBe(true); return r.result; };
const doc = (job: string) => openJob(root, job).document;
const PAIR = "Pair of doors, crash bars both leaves, removable center mullion";

async function doors(job: string, intercom: boolean): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "30,16");
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "30.5,16", "--model", "AC43");
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "2,13", "--location", "South Entrance", "--door", "South Entrance", "--description", PAIR);
  await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", "31,13", "--location", "North Entrance", "--door", "North Entrance", "--description", PAIR);
  if (intercom) await ok("device", "add", job, "--block", "IC", "--sheet", "B01", "--at", "16,20", "--location", "Front Entrance", "--door", "Front Entrance", "--description", PAIR, "--model", "TD53");
}

beforeAll(async () => {
  await doors("Norwood", true);
  await doors("Readers", false);
});

const cableRows = async (job: string) => (await ok("schedule", "show", job, "cable")).groups.flatMap((g: any) => g.rows).map((r: any) => r.cells);

describe("bug 1: the intercom's supply rows name the lock supply output", () => {
  it("prints LU and RLY on the output H01 gives the intercom door", async () => {
    const rows = await cableRows("Norwood");
    const lock = rows.find((c: any) => /^LU-01-/.test(c["Cable Tag"]));
    const relay = rows.find((c: any) => /^RLY-01-/.test(c["Cable Tag"]));
    const out = /^Red: (LPS\S+) Output (\d+) NO, Black: \1 Output \2 COM$/.exec(lock.Terminations);
    expect(out, lock.Terminations).not.toBeNull();
    const [, supply, n] = out!;
    expect(relay.Terminations).toBe(`White: ${supply} Output ${n} IN, Green: ${supply} Output ${n} GND, Red: ${supply} AUX +, Black: ${supply} AUX −`);
    // A reader door's lock row keeps its own output, and the intercom's is not one of them.
    const readers = rows.filter((c: any) => /^LU-D-/.test(c["Cable Tag"])).map((c: any) => /Output (\d+)/.exec(c.Terminations)?.[1]);
    expect(readers).toHaveLength(2);
    expect(readers).not.toContain(n);
  });
});

describe("bug 2: the TD53's relay leg is typed by what it carries", () => {
  it("prints the relay trigger and sensor power, with the leg's wire sizes", async () => {
    const a45 = builtinTypicalsLibrary().typicals.find((x) => x.id === "lib-door-a45")!;
    expect(a45.wiring!.cables.find((c) => c.code === "L1")!.carries).toBe("Lock Trigger and REX Power");
    const rows = await cableRows("Norwood");
    expect(rows.find((c: any) => /^RLY-01-/.test(c["Cable Tag"]))["Cable Type"]).toBe("Lock Trigger and REX Power, 22AWG – 1P, 18AWG – 2C");
    // A reader's own L1 leg still reads as the reader cable.
    expect(rows.filter((c: any) => /^CR-D-/.test(c["Cable Tag"])).every((c: any) => c["Cable Type"].startsWith("Card Reader (OSDP, RS-485)"))).toBe(true);
  });
});

describe("bug 3: two controllers on one door say so when the clash is made", () => {
  const CLASH = /^CR-1-\d+ and IC-1-01 both control door Front Entrance/;

  it("hints on device set --typical", async () => {
    await doors("SetClash", false);
    await ok("device", "add", "SetClash", "--block", "CR", "--sheet", "B01", "--at", "15,20", "--door", "Front Entrance", "--description", PAIR);
    const added = await ok("device", "add", "SetClash", "--block", "IC", "--sheet", "B01", "--at", "16,20", "--door", "Front Entrance", "--model", "TD53", "--typical", "none");
    expect(added.hints ?? []).toEqual([]);
    const set = await ok("device", "set", "SetClash", "IC-1-01", "--typical", "A45");
    expect(set.hints.some((h: string) => CLASH.test(h))).toBe(true);
  });

  it("hints on device add, from either side of the pair", async () => {
    const reader = await ok("device", "add", "Norwood", "--block", "CR", "--sheet", "B01", "--at", "15,20", "--door", "Front Entrance", "--description", PAIR, "--dry-run");
    expect(reader.hints.some((h: string) => CLASH.test(h))).toBe(true);
    await doors("AddClash", false);
    await ok("device", "add", "AddClash", "--block", "CR", "--sheet", "B01", "--at", "15,20", "--door", "Front Entrance", "--description", PAIR);
    const intercom = await ok("device", "add", "AddClash", "--block", "IC", "--sheet", "B01", "--at", "16,20", "--door", "Front Entrance", "--description", PAIR, "--model", "TD53");
    expect(intercom.hints.some((h: string) => CLASH.test(h))).toBe(true);
  });

  it("says nothing when the door has one controller", async () => {
    const one = await ok("device", "add", "Readers", "--block", "CR", "--sheet", "B01", "--at", "20,13", "--door", "East Entrance", "--description", PAIR, "--dry-run");
    expect(one.hints).toBeUndefined();
    const set = await ok("device", "set", "Norwood", "IC-1-01", "--typical", "A45");
    expect((set.hints ?? []).some((h: string) => /both control door/.test(h))).toBe(false);
  });
});

describe("bug 4: the riser draws the readers' lock legs into the lock supply", () => {
  it("lands the readers' L4 on the supply the intercom's L reaches", () => {
    const model = buildRiserModel(doc("Norwood") as never);
    const run = model.closets.flatMap((c) => c.direct ?? []).find((one) => one.lines.join(" ") === "Lock Power Supply")!;
    expect(run.code).toBe("(1) L");
    expect(run.fromRight).toBe("(2) L4");
    const sheet = doc("Norwood").sections.flatMap((section) => section.sheets).find((one) => one.kind === "riser")!;
    const words = riserItemsForSheet(doc("Norwood") as never, sheet as never).flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("(2) L4");
  });

  it("draws no supply where no intercom brings one in", () => {
    const model = buildRiserModel(doc("Readers") as never);
    expect(model.closets.flatMap((c) => c.direct ?? []).some((one) => one.fromRight || /Lock Power/.test(one.lines.join(" ")))).toBe(false);
  });
});
