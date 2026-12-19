import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { readHardwareWords } from "../src/document/door-hardware-words.ts";

/**
 * Blind test set 5 job 04, Avon ES (KAL-612 fixes 72): five Verkada reader doors on two AC43s in the first floor MDF.
 * /mnt/project-files/blind-test-5/04-avon-school-doors/plot-result/gaps.md. EDC's design (REV A 2-20-2025): Doors 1, 2
 * and 4 reuse their electric hardware, Doors 3 and 5 take an HES 9600 rim strike for the exit device's latch, Door 1's
 * reader is brick mounted, no REX on any door, composite cable to every door.
 */

const PLAN = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "demo", "demo-floor-plan.pdf");
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f72-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 600)).toBe(true); return r.result; };
const device = (job: string, tag: string) => openJob(root, job).document.devices.find((one) => one.name === tag)!;
const typicalOf = (job: string, tag: string) => {
  const doc = openJob(root, job).document;
  const d = device(job, tag);
  return d.typical?.kind === "ref" ? doc.typicals.find((t) => t.id === (d.typical as { typicalId: string }).typicalId) : undefined;
};
const bom = async (job: string): Promise<Record<string, string>[]> => (await ok("schedule", "show", job, "bom")).groups.flatMap((g: any) => g.rows.map((r: any) => r.cells));
const cableOf = (job: string, tag: string): string => JSON.stringify(device(job, tag).cable ?? "");

const EXIT = "Exit device, no electric hardware";
const KEPT = "Existing electric locking hardware from the old system, field verify";

describe("item 4: plot labor --help prints the group's usage", () => {
  it("lists the labor commands, as plot help labor does", async () => {
    const reply = await run("labor", "--help", "--nightly");
    expect(reply.ok).toBe(true);
    expect(reply.result).toContain("plot labor show <job>");
    expect(reply.result).toContain("plot labor export <job>");
  });

  it("still refuses a word that is no command", async () => {
    expect((await run("lobor", "--help")).ok).toBe(false);
  });
});

describe("items 1 and 3: the door's hardware words", () => {
  beforeAll(async () => {
    await ok("job", "new", "Doors", "--name", "Doors");
  });

  it("reads exit device, no electric hardware, kept hardware and latch retraction", () => {
    expect(readHardwareWords(EXIT)).toMatchObject({ exitDevice: true, noElectric: true, keepsElectric: false });
    expect(readHardwareWords(KEPT)).toMatchObject({ keepsElectric: true, noElectric: false });
    expect(readHardwareWords("New exit device with electric latch retraction")).toMatchObject({ exitDevice: true, latchRetraction: true });
  });

  it("an exit-device door with no electric hardware takes A8, no REX, on the composite cable, and offers the rim strike", async () => {
    const added = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "4,4", "--location", "Kindergarten Exterior Door", "--hardware", EXIT);
    const typical = typicalOf("Doors", "CR-1-01")!;
    expect(typical.library?.id).toBe("lib-door-a8");
    expect(cableOf("Doors", "CR-1-01")).toContain('"cable-l"');
    expect(added.doorHardware.join(" ")).toContain('--lockModel "HES 9600-630"');
    expect(added.doorHardware.join(" ")).not.toContain("REX");
  });

  it("a door that keeps its lock (--kept lock) takes A8 too", async () => {
    await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "6,4", "--location", "Stair Door", "--kept", "lock");
    expect(typicalOf("Doors", "CR-1-02")!.library?.id).toBe("lib-door-a8");
  });

  it("a door with no hardware words keeps the Block's A6, with its REX", async () => {
    const added = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "8,4", "--location", "Office Door");
    expect(typicalOf("Doors", "CR-1-03")!.library?.id).toBe("lib-door-a6");
    expect(added.doorHardware).toBeUndefined();
  });

  it("a pair with crash bars still takes the strike pair, A44", async () => {
    await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "10,4", "--description", "Pair of doors, crash bars both leaves");
    expect(typicalOf("Doors", "CR-1-04")!.library?.id).toBe("lib-door-a44");
  });

  it("a typed A6 stays A6 and says the REX may not be needed; kept hardware offers --kept lock", async () => {
    const added = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "12,4", "--typical", "A6", "--hardware", KEPT);
    expect(typicalOf("Doors", "CR-1-05")!.library?.id).toBe("lib-door-a6");
    const words = added.doorHardware.join(" ");
    expect(words).toContain("CR-1-05 --kept lock");
    expect(words).toContain("CR-1-05 --typical library:A8 --cable L");
  });

  it("an exit device with latch retraction keeps A6 and offers A28", async () => {
    const added = await ok("device", "add", "Doors", "--block", "CR", "--sheet", "B01", "--at", "14,4", "--hardware", "New exit device with electric latch retraction");
    expect(typicalOf("Doors", "CR-1-06")!.library?.id).toBe("lib-door-a6");
    expect(added.doorHardware.join(" ")).toContain("--typical library:A28");
  });

  it("job check lists the same hints, never as a fault", async () => {
    const check = await ok("job", "check", "Doors");
    expect(check.checks.doorHardware.ok).toBe(true);
    expect(check.checks.doorHardware.hints.join(" ")).toContain("CR-1-05 --kept lock");
  }, 120_000);

  it("the typed hint clears once the change is made", async () => {
    await ok("device", "set", "Doors", "CR-1-01", "--lockModel", "HES 9600-630");
    const check = await ok("job", "check", "Doors");
    expect(JSON.stringify(check.checks.doorHardware ?? {})).not.toContain("CR-1-01");
  }, 120_000);
});

describe("item 2 and 5: reader mounts and the ACP's boards", () => {
  beforeAll(async () => {
    await ok("job", "new", "Mounts", "--name", "Mounts");
    await ok("closet", "add", "Mounts", "--floor", "1", "--name", "MDF");
    await ok("closet", "spot", "Mounts", "MDF", "--sheet", "B01", "--at", "20,10");
    await ok("device", "add", "Mounts", "--block", "CR", "--sheet", "B01", "--at", "4,4", "--typical", "A6", "--wallType", "Brick");
    await ok("device", "add", "Mounts", "--block", "CR", "--sheet", "B01", "--at", "6,4", "--typical", "A6", "--wallType", "Mullion");
    for (const x of ["8", "10", "12"]) await ok("device", "add", "Mounts", "--block", "CR", "--sheet", "B01", "--at", `${x},4`, "--typical", "A6");
    await ok("device", "add", "Mounts", "--block", "ACP", "--sheet", "B01", "--at", "20.5,10", "--location", "MDF");
  }, 120_000);

  it("a brick-mounted reader says so on the Access schedule, on its backplate", async () => {
    const rows = (await ok("schedule", "show", "Mounts", "access")).groups.flatMap((g: any) => g.rows.map((r: any) => r.cells));
    expect(rows.find((cells: any) => cells["Plan Tag"] === "CR-1-01").Notes).toContain("Reader brick mounted, on its backplate.");
    expect(rows.find((cells: any) => cells["Plan Tag"] === "CR-1-02").Notes).toContain("Reader mullion mounted.");
    expect(rows.find((cells: any) => cells["Plan Tag"] === "CR-1-03").Notes).toBe("");
  });

  it("--wallType Mullion buys no backplate; brick keeps it", async () => {
    const plate = (await bom("Mounts")).find((cells) => cells["Part Number"] === "ACC-AD-BP");
    expect(plate?.Qty).toBe("4");
  });

  it("the ACP row says it is one panel of two boards", async () => {
    const rows = await bom("Mounts");
    expect(rows.find((cells) => cells.Item === "ACP")?.Description).toBe("ACP (one panel, 2 boards), see Head End and the Panel Layouts");
    expect(rows.filter((cells) => cells.Item === "Board").map((cells) => cells.Qty)).toEqual(["2"]);
  });
});

describe("item 6: a measured scale", () => {
  beforeAll(async () => {
    await ok("job", "new", "Scale", "--name", "Scale");
  });

  it("rounds to a standard scale within 2% on an empty plan, and says what it measured", async () => {
    await ok("sheet", "plan", "Scale", "B01", "--file", PLAN, "--fit");
    // 1" = 20'-0" on 11x17 is 20 x 11/24 ft per Viewport inch: 93 ft over 10 in is 1.5% off it.
    const result = await ok("sheet", "scale", "Scale", "B01", "--from", "5,3", "--to", "15,3", "--length", "93'");
    expect(result.plan.drawingScale).toBe(`1" = 20'-0"`);
    expect(result.roundedFrom).toMatch(/^1" = 20'-/);
    expect(result.note).toContain("within 2% of 1\" = 20'-0\"");
  });

  it("--snap off keeps the measured scale", async () => {
    await ok("sheet", "plan", "Scale", "B01", "--file", PLAN, "--fit");
    const result = await ok("sheet", "scale", "Scale", "B01", "--from", "5,3", "--to", "15,3", "--length", "93'", "--snap", "off");
    expect(result.plan.drawingScale).not.toBe(`1" = 20'-0"`);
    expect(result.roundedFrom).toBeUndefined();
  });

  it("a scale far from any standard one prints as measured, and the reply says so", async () => {
    await ok("sheet", "plan", "Scale", "B01", "--file", PLAN, "--fit");
    const result = await ok("sheet", "scale", "Scale", "B01", "--from", "5,3", "--to", "15,3", "--length", "102'");
    expect(result.roundedFrom).toBeUndefined();
    expect(result.note).toContain("measured from two points, not a standard one");
    expect(result.note).toContain("--snap");
  });
});
