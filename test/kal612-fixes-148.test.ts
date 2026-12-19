import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { CLOCK_TYPICALS } from "../src/document/typical-gen/presets/clock.ts";
import { DOOR_2N_GATE } from "../src/document/typical-gen/presets/door-2n-gate.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { leftoverWords } from "../src/agent/swap-leftovers.ts";

/**
 * KAL-612 fixes 148 (blind test set 9 round 2: job 01 Fox Lane MS, job 02 Baxter ES):
 * - item 2: a gym clock (CWG) typed Primex takes Primex's guarded Z14, and "one clock maker" names the other maker's Devices;
 * - item 3: a Primex Bluetooth clock prints its part number in the BOM, not "Bluetooth";
 * - item 4: Bluetooth and Wi-Fi clocks and the Bluetooth bridge take the clock install hours (Nightly);
 * - item 5: a gate pedestal's run to the barrier arm is measured at the gate, not as the home run;
 * - item 6: D5 draws a barrier arm, its tower cabinet and the station's pedestal, not two gate leaves;
 * - item 7: `typical swap-part --as` of another maker lists the old part's terminal names and the words that use them.
 * Item 1 (a zone's home run and its loop share one tag) is not built: merged tests pin the shared zone tag.
 */

type Row = { cells: Record<string, string> };
type Schedule = { groups: { heading?: string; rows: Row[] }[] };
const allRows = (s: Schedule): Row[] => s.groups.flatMap((g) => g.rows);
const words = (value: unknown): string => JSON.stringify(value);
type Listed = { device: string; typical: string };

const was = process.env.PLOT_NIGHTLY;
beforeAll(() => { process.env.PLOT_NIGHTLY = "1"; });
afterAll(() => {
  if (was === undefined) delete process.env.PLOT_NIGHTLY;
  else process.env.PLOT_NIGHTLY = was;
});

describe("item 2: a gym clock typed Primex", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--model", "Primex Bluetooth", "--location", "Classroom 101");
    await c.ok("device", "add", JOB, "--block", "bluetooth hub", "--sheet", "B01", "--at", "4,4");
    await c.ok("device", "add", JOB, "--block", "CWG", "--sheet", "B01", "--at", "14,8", "--location", "Gym 120");
  });

  it("puts the guarded Primex clocks on Z14 (Bluetooth) and Z15 (Wi-Fi), each with Primex's wire guard", () => {
    for (const code of ["Z14", "Z15"]) {
      const spec = CLOCK_TYPICALS.find((t) => t.code === code)!;
      expect(spec.parts.map((p) => p.productId)).toContain("Primex 100-000345");
      expect(checkCircuit(spec).problems.filter((p) => !p.excepted).map((p) => p.text), code).toEqual([]);
    }
  });

  it("moves a CWG typed Primex Bluetooth after it was placed from Sapling's Z3 to Z14, and check passes", async () => {
    const before = (await cli.ok("device", "list", JOB)) as unknown as Listed[];
    expect(before.find((d) => d.device === "CWG-1-01")?.typical).toBe("Z3");
    expect(words(await cli.ok("job", "check", JOB))).toMatch(/one clock maker/);
    await cli.ok("device", "set", JOB, "CWG-1-01", "--model", "Primex Bluetooth");
    const after = (await cli.ok("device", "list", JOB)) as unknown as Listed[];
    expect(after.find((d) => d.device === "CWG-1-01")?.typical).toBe("Z14");
    const check = words(await cli.ok("job", "check", JOB));
    expect(check).not.toMatch(/one clock maker/);
    expect(check).not.toMatch(/Put a wire guard on CWG/);
    expect(check).not.toMatch(/Add a master clock/);
    const clocks = allRows((await cli.ok("schedule", "show", JOB, "clocks")) as unknown as Schedule);
    expect(clocks.find((r) => r.cells.Tag === "CWG-1-01")?.cells.Guard).toBe("Y");
  });

  it("gives a CWG placed with a Primex Wi-Fi Model Z15", async () => {
    await cli.ok("device", "add", JOB, "--block", "CWG", "--sheet", "B01", "--at", "16,8", "--location", "Gym 120", "--model", "Primex Wi-Fi");
    const list = (await cli.ok("device", "list", JOB)) as unknown as Listed[];
    expect(list.find((d) => d.device === "CWG-1-02")?.typical).toBe("Z15");
  });

  it("names the other maker's Devices, and asks to delete a master clock a Bluetooth job does not need", async () => {
    await cli.ok("device", "add", JOB, "--block", "MC", "--sheet", "B01", "--at", "2,2", "--location", "Office 100");
    const check = words(await cli.ok("job", "check", JOB));
    expect(check).toMatch(/Use one clock maker: [^"]*CWG-1-01 and MC-1-01 are Sapling; the rest are Primex\. Primex Bluetooth and Wi-Fi clocks take no master clock: delete MC-1-01\./);
  });
});

describe("items 3 and 4: Primex clocks in the BOM and labor", () => {
  const cli = useJob(async (c) => {
    await c.ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "8,8", "--at", "10,8", "--model", "Primex Bluetooth", "--location", "Classroom 101");
    await c.ok("device", "add", JOB, "--block", "CW", "--sheet", "B01", "--at", "12,8", "--model", "Primex Wi-Fi", "--location", "Library 102");
    await c.ok("device", "add", JOB, "--block", "bluetooth hub", "--sheet", "B01", "--at", "4,4");
  });

  it("prints the Bluetooth clock's part number, 142-DC110W01, not Bluetooth (item 3)", async () => {
    const rows = allRows((await cli.ok("schedule", "show", JOB, "bom")) as unknown as Schedule).map((r) => r.cells);
    const clock = rows.find((cells) => /Bluetooth Clock/.test(cells.Description ?? ""))!;
    expect(clock["Part Number"]).toBe("142-DC110W01");
    expect(rows.some((cells) => cells["Part Number"] === "Bluetooth")).toBe(false);
  });

  it("gives Bluetooth and Wi-Fi clocks and the bridge the clock install hours (item 4)", async () => {
    const labor = (await cli.ok("labor", "show", JOB)) as unknown as { lines: { rate: string; qty: number; devices?: string[] }[] };
    const line = labor.lines.find((one) => one.rate === "lens.clock")!;
    expect(line.qty).toBe(4);
    expect(line.devices).toEqual(expect.arrayContaining(["CW-1-01", "CW-1-02", "CW-1-03", "CBH-1-01"]));
  });
});

describe("items 5 and 6: a barrier arm gate (D5)", () => {
  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await c.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,1");
    await c.ok("block", "add", JOB, "--name", "Gate", "--figure", "cardReader", "--category", "Doors", "--prefix", "GT", "--typical", "D5");
    await c.ok("device", "add", JOB, "--block", "Gate", "--sheet", "B01", "--at", "20,12", "--location", "Parking drive gate", "--closet", "IDF 1");
  });

  it("measures the station's run to the arm at the gate, and the CAT6 home to the closet (item 5)", async () => {
    const rows = allRows((await cli.ok("schedule", "show", JOB, "cable")) as unknown as Schedule).filter((r) => r.cells.From === "GT-1-01");
    const arm = rows.find((r) => r.cells.Cable === "E2")!;
    expect(arm.cells.Pathway).toBe("Estimate: at the gate, pedestal to arm");
    expect(arm.cells["Termination Location"]).toMatch(/^GT-1-01, Parking drive gate$/);
    expect(Number.parseInt(arm.cells.Length!, 10)).toBeLessThanOrEqual(25);
    const home = rows.find((r) => r.cells.Cable === "A7")!;
    expect(home.cells["Termination Location"]).toBe("IDF 1");
  });

  it("draws the arm, its tower cabinet on a pad and the station on its pedestal, and no gate leaves (item 6)", () => {
    const tags = generateTypical(DOOR_2N_GATE).drawing.prims.map((p) => p.tag);
    for (const tag of ["arm", "armOperator", "pad", "pedestalPost", "pedestalPlate", "station"]) expect(tags, tag).toContain(tag);
    expect(tags).not.toContain("mesh");
    expect(checkCircuit(DOOR_2N_GATE).problems.filter((p) => !p.excepted).map((p) => p.text)).toEqual([]);
  });
});

describe("item 7: swap-part --as on the barrier arm", () => {
  const cli = useJob(async (c) => {
    await c.ok("block", "add", JOB, "--name", "Gate", "--figure", "cardReader", "--category", "Doors", "--prefix", "GT", "--typical", "D5");
  });

  it("lists the old arm's OPEN 1 terminal and the ingress words that name it, and drops the LiftMaster note", async () => {
    const reply = (await cli.ok("typical", "swap-part", JOB, "D5", "OP", "--as", "DoorKing 1601")) as unknown as { leftover?: string };
    expect(reply.leftover).toMatch(/the ingress, egress or fire alarm words may still describe the old LiftMaster MegaArm Tower/i);
    expect(reply.leftover).toMatch(/The wiring still names the old part's terminal OPEN 1\. Rename it/);
    expect(reply.leftover).toContain(`"op":"renameTerminal","part":"OP","terminal":"OPEN 1"`);
    const shown = (await cli.ok("typical", "show", JOB, "D5")) as unknown as { notes: string[] };
    expect(shown.notes.join(" ")).not.toMatch(/LiftMaster/);
  });

  it("names no terminal when the new part is the same maker's, and never COM or NO", () => {
    const base = { code: "D5", job: JOB, oldLabel: "Arm", newLabel: "Arm", old: { maker: "LiftMaster", model: "MegaArm Tower" }, makerGone: false, kindChanged: false, heading: [], operation: [], notes: [] };
    expect(leftoverWords(base)).toBeNull();
    expect(leftoverWords({ ...base, partId: "OP", terminals: ["OPEN 1"], doorOperation: ["closes the arm's OPEN 1 input"] })).toMatch(/terminal OPEN 1/);
  });
});
