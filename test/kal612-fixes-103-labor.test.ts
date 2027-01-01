import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 103 (blind test set 6 round 4, Plot Nightly labor).
 * 1. AMAG's M2150-ELEV elevator controller took no hours (job 04): one I/O board row a cab, as V2.1.3 prices OWNCS's
 *    elevator relay board (C31, B31 = 1).
 * 2. A reader door whose Typical draws an intercom door station (A49) was priced as a plain reader (job 03).
 * 3. Mercury rows on a Lenel or AMAG job read "Mercury" (job 02): worded by the panel family, same hours.
 * 4. The video cabling minimum stays when all camera cable is by others: EDC's i-PRO calculator bills it whatever the
 *    runs (Labor Calculator C24 = IF(G22 < E24, E24, G22)). Owner's call, rule-evidence-audit.md.
 */

const LENEL = "Lenel";
const MERCURY = "Mercury";

const { ok } = useJob(async (cli) => {
  // Item 1: three G1 cabs and two doors on an AMAG panel in the MDF.
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,4", "--at", "4,4", "--typical", "A1");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,7", "--at", "4,7", "--at", "5,7", "--typical", "G1");
  await cli.ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  // Items 2 to 4: a Lenel job with a plain reader door, a reader door with a 2N IP Verso station (A49) and a camera.
  await cli.ok("job", "new", LENEL, "--name", "Lenel Test");
  await cli.ok("closet", "add", LENEL, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", LENEL, "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  await cli.ok("device", "add", LENEL, "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A1");
  await cli.ok("device", "add", LENEL, "--block", "CR", "--sheet", "B01", "--at", "11,10", "--typical", "A49");
  await cli.ok("device", "add", LENEL, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("panel", "set", LENEL, "ACP-1-01", "--model", "LNL-X4420");
  // Item 3 on a Mercury job: its words stay as they were.
  await cli.ok("job", "new", MERCURY, "--name", "Mercury Test");
  await cli.ok("device", "add", MERCURY, "--block", "CR", "--sheet", "B01", "--at", "10,10");
  await cli.ok("device", "add", MERCURY, "--block", "ACP", "--sheet", "B01", "--at", "12,12");
  await cli.ok("panel", "set", MERCURY, "ACP-1-01", "--model", "LP1502");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; task: string; qty: number; hours: number | null; devices: string[] };
type Result = { hours: number; lines: Line[]; notes: string[]; noRate: { item: string; devices: string[] }[] };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 1: the AMAG elevator controller takes hours", { timeout: 120_000 }, () => {
  it("prices one I/O board row a cab on the panel that buys the controller", async () => {
    const result: Result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["ac.board.io"]).toMatchObject({ qty: 3, hours: 6, devices: ["ACP-1-01"] });
    expect(result.notes).toContain("The elevator controller's floor relays take the I/O board row, one relay board a cab, as EDC's calculator prices an elevator's relay board: 3 boards.");
    // The cab readers keep their own elevator rows.
    expect(by["ac.elevator.field"]).toMatchObject({ qty: 3 });
    expect(result.noRate.filter((item) => /ELEV/.test(item.item))).toEqual([]);
  });
});

describe("item 2: a door station drawn on a reader door's Typical", { timeout: 120_000 }, () => {
  it("prices the door's reader as the intercom type, with the station's data run", async () => {
    const by = lines(await ok("labor", "show", LENEL));
    expect(by["ac.type.intercom"]).toMatchObject({ qty: 1, hours: 2, devices: ["CR-1-02"] });
    expect(by["ac.type.reader"]).toMatchObject({ qty: 1, devices: ["CR-1-01"] });
    expect(by["ac.intercom.run"]).toMatchObject({ qty: 1, devices: ["CR-1-02"] });
    // Still one door each: two new readers.
    expect(by["ac.reader.new"]).toMatchObject({ qty: 2 });
  });
});

describe("item 3: Mercury rows are worded by the panel family", { timeout: 120_000 }, () => {
  it("names Lenel on a Lenel job, at the Mercury hours", async () => {
    const by = lines(await ok("labor", "show", LENEL));
    expect(by["ac.board.mercury0"]).toMatchObject({ task: "Controller, Lenel, up to 2 doors", hours: 1.5 });
    expect(by["ac.setup.mercury.job"]).toMatchObject({ task: "System set-up, Lenel" });
    expect(by["ac.setup.mercury.door"]).toMatchObject({ task: "System set-up, Lenel", qty: 2 });
  });

  it("names AMAG on an AMAG job", async () => {
    const result: Result = await ok("labor", "show", JOB);
    const tasks = result.lines.filter((line) => /^ac\.(board\.mercury|setup\.mercury)/.test(line.rate)).map((line) => line.task);
    expect(tasks.length).toBeGreaterThan(1);
    for (const task of tasks) expect(task).toMatch(/AMAG/);
    expect(tasks.join(" ")).not.toMatch(/Mercury/);
  });

  it("keeps the Mercury words on a Mercury job", async () => {
    const by = lines(await ok("labor", "show", MERCURY));
    expect(by["ac.board.mercury0"]).toMatchObject({ task: "Controller, Mercury 1501 or 1502", hours: 1.5 });
    expect(by["ac.setup.mercury.job"]).toMatchObject({ task: "System set-up, Mercury" });
  });
});

describe("item 4: cable by others", { timeout: 120_000 }, () => {
  it("drops the station's run, keeps the intercom type, and keeps the calculator's cabling minimum", async () => {
    await ok("cable", "edit", LENEL, "A1", "--by", "others");
    const by = lines(await ok("labor", "show", LENEL));
    expect(by["ac.intercom.run"]).toBeUndefined();
    expect(by["ipro.run"]).toBeUndefined();
    expect(by["ac.type.intercom"]).toMatchObject({ qty: 1, devices: ["CR-1-02"] });
    expect(by["ipro.cabling.min"]).toMatchObject({ qty: 1 });
  });
});
