import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { lockRateOf } from "../src/document/labor/estimate.ts";
import { LABOR_CREWS, LABOR_RATES } from "../src/document/labor/rates.ts";

/**
 * KAL-612 fixes 37, item 17 (blind test 2 job 09, OWNCS doors): access labor used the V1.4 calculator. EDC's OWNCS
 * job uses V2.1.3 (09/16/2026), which adds a marked exit door, an electrified handle, a pair's second leaf, I/O
 * boards, a shielded trunk to a sub board closet, the intercom's mount and set-up, and the elevator rows, at $300,
 * $180 and $250 an hour. Mercury panels in an enclosure gave no controller hours at all.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("closet", "add", JOB, "--floor", "2", "--name", "IDF");
  // A pair with exit devices on both leaves, its locks bought by EDC (the Typical draws them by others).
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "set", JOB, "CR-1-01", "--typical", "library:A36", "--location", "100 Vestibule", "--lockModel", "Von Duprin 9927-EO QEL");
  // An elevator reader, and the intercom's master station in the office.
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "7,5");
  await cli.ok("device", "set", JOB, "CR-1-02", "--typical", "library:A13", "--location", "Elevator A");
  await cli.ok("device", "add", JOB, "--block", "DS", "--sheet", "B01", "--at", "9,5");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[] };
type Miss = { item: string; devices: string[] };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("the V2.1.3 rows", () => {
  it("prices the crews as V2.1.3 does, training still $900 a half day", () => {
    expect(Object.fromEntries(LABOR_CREWS.filter((crew) => crew.id.startsWith("ac-")).map((crew) => [crew.id, crew.dollarsPerHour]))).toEqual({ "ac-door": 300, "ac-wiring": 180, "ac-head": 250, "ac-training": 150 });
    const ids = LABOR_RATES.map((rate) => rate.id);
    for (const id of ["ac.side.marked", "ac.lock.handle", "ac.leaf.pair", "ac.board.ac43", "ac.board.io", "ac.wire.shielded", "ac.intercom.mount", "ac.intercom.setup", "ac.elevator.field", "ac.elevator.setup"]) expect(ids).toContain(id);
  });

  it("reads an electrified lever as the handle row, a mortise lock as the mortise row", () => {
    expect(lockRateOf({ kind: "lock", label: "Electrified Lever", productId: "Schlage ND80EU" })).toBe("ac.lock.handle");
    expect(lockRateOf({ kind: "lock", label: "Electrified Mortise Lock", productId: "" })).toBe("ac.lock.mortise");
  });

  it("counts a pair with exit devices as a marked exit door with a second leaf", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.side.marked"]).toMatchObject({ qty: 1, hours: 0.75, devices: ["CR-1-01"] });
    expect(by["ac.lock.exit"]).toMatchObject({ qty: 1, hours: 5 });
    expect(by["ac.leaf.pair"]).toMatchObject({ qty: 1, hours: 5, devices: ["CR-1-01"] });
    expect(by["ac.lock.exit"]!.dollars).toBe(1500);
  });

  it("gives an elevator reader the elevator rows, not a door's", async () => {
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["ac.elevator.field"]).toMatchObject({ qty: 1, hours: 5.5, devices: ["CR-1-02"] });
    expect(by["ac.elevator.setup"]).toMatchObject({ qty: 1, hours: 8 });
    expect(by["ac.door.new"]?.devices).not.toContain("CR-1-02");
  });

  it("gives the master station the intercom's mount and set-up, never No rate", async () => {
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["ac.intercom.mount"]).toMatchObject({ qty: 1, hours: 2 });
    expect(by["ac.intercom.setup"]).toMatchObject({ qty: 1, hours: 2 });
    expect(result.noRate.some((row: Miss) => row.devices.includes("DS-1-01"))).toBe(false);
  });
});

describe("a Mercury host with a sub board closet", () => {
  it("counts the host, the sub closet's tier and its shielded trunk", async () => {
    await ok("sheet", "floor", JOB, "B02", "--floor", "2");
    for (const at of ["4,4", "5,4"]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", at);
    for (const at of ["4,4", "5,4", "6,4", "7,4", "8,4"]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", at);
    await ok("device", "set", JOB, "CR-1-03", "CR-1-04", "CR-2-01", "CR-2-02", "CR-2-03", "CR-2-04", "CR-2-05", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "2,2");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B02", "--at", "2,2");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "MP1502");
    await ok("panel", "set", JOB, "ACP-2-01", "--controller", "ACP-1-01");
    await ok("panel", "assign", JOB, "CR-2-01", "CR-2-02", "CR-2-03", "CR-2-04", "CR-2-05", "--panel", "ACP-2-01");
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["ac.board.mercury3"]?.qty).toBe(1);
    expect(by["ac.wire.shielded"]).toMatchObject({ qty: 1, hours: 2 });
    expect(by["ac.setup.mercury.job"]?.qty).toBe(1);
    expect(result.noRate.some((row: Miss) => /Controller/.test(row.item))).toBe(false);
    // Thirteen CLI commands, each saving the job: under 2 s alone, past the 5 s default on a loaded shard (PR 912).
  }, 30_000);
});
