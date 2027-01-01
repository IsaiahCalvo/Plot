import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 98 (blind test set 6 round 3, Plot Nightly labor).
 * 1. A 2N master station on a Block of Category Other (Plot's own `block find` hint, K2) had no rate (job 03).
 * 2. Camera and controller runs were still priced after `cable edit A1 --by others` (job 03, 180 h).
 * 3. Hand-added AMAG OC4/8 boards (job 04) and a KVM, LCD console and VMS workstation (job 01) had no hours.
 * 4. Indoor domes in "Valet Parking C-11" were priced as outdoor (job 04).
 */

const GARAGE = "Garage";

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  // Item 4: an indoor dome in a parking room, an outdoor bullet in a lot, and a plain corridor dome.
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--at", "6,5", "--at", "7,5");
  await cli.ok("device", "set", JOB, "C-1-01", "--model", "AXIS M3045-V", "--location", "Valet Parking C-11");
  await cli.ok("device", "set", JOB, "C-1-02", "--model", "AXIS P1445-LE", "--location", "Exterior parking lot");
  await cli.ok("device", "set", JOB, "C-1-03", "--location", "Corridor 101");
  // Item 1: the master station as `block find` hints it.
  await cli.ok("block", "add", JOB, "--name", "2N Indoor Touch", "--figure", "equipment", "--category", "Other", "--prefix", "EQ", "--typical", "K2");
  await cli.ok("device", "add", JOB, "--block", "2N Indoor Touch", "--sheet", "B01", "--at", "9,9", "--location", "Reception");
  // Item 3: two doors on an AMAG panel in the MDF.
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,10", "--at", "11,10", "--typical", "A1");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "16,10", "--location", "MDF");
  await cli.ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  // Item 4 on a parking garage: an outdoor-rated dome on a deck keeps the garage rule.
  await cli.ok("job", "new", GARAGE, "--name", "Main Street Parking Garage");
  await cli.ok("device", "add", GARAGE, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "set", GARAGE, "C-1-01", "--model", "WV-S25500-V3LN", "--location", "North parking row");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; devices: string[] };
type Result = { lines: Line[]; noRate: { item: string; devices: string[] }[] };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 1: a master station is priced by what it is", () => {
  it("prices the 2N master on a Block of Category Other at the master station rows", async () => {
    const result: Result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["ac.intercom.mount"]).toMatchObject({ qty: 1, hours: 2 });
    expect(by["ac.intercom.setup"]).toMatchObject({ qty: 1, hours: 2 });
    expect(by["ac.intercom.run"]).toMatchObject({ qty: 1, devices: ["EQ-1-01"] });
    expect(result.noRate.filter((item) => item.devices.includes("EQ-1-01"))).toEqual([]);
  });
});

describe("item 2: cable another trade pulls takes no pull hours", () => {
  it("drops the camera, controller and station runs once A1 is by others, and keeps the installs", async () => {
    const before = lines(await ok("labor", "show", JOB));
    expect(before["ipro.run"]).toMatchObject({ qty: 3 });
    expect(before["ac.board.run"]).toMatchObject({ qty: 1 });
    await ok("cable", "edit", JOB, "A1", "--by", "others");
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ipro.run"]).toBeUndefined();
    expect(by["ac.board.run"]).toBeUndefined();
    expect(by["ac.intercom.run"]).toBeUndefined();
    expect(by["ipro.indoor"]!.qty + by["ipro.outdoor"]!.qty).toBe(3);
    // The master station still has its cable, so it is no Wi-Fi tablet: it keeps its mount and set-up.
    expect(by["ac.intercom.mount"]).toMatchObject({ qty: 1 });
    // A door whose cable others pull is still a new door.
    expect(by["ac.door.new"]).toMatchObject({ qty: 2 });
  });
});

describe("item 3: hand-added boards and head-end boxes take hours", () => {
  it("prices an AMAG OC4/8 output board on the I/O board row", async () => {
    expect(lines(await ok("labor", "show", JOB))["ac.board.io"]).toBeUndefined();
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "OC4/8");
    expect(lines(await ok("labor", "show", JOB))["ac.board.io"]).toMatchObject({ qty: 1, hours: 2, devices: ["ACP-1-01"] });
  });

  it("prices a KVM, an LCD console and a VMS workstation at the head-end box row", async () => {
    for (const box of ["KVM8", "LCD19", "WSSV"]) await ok("gear", "add", JOB, "MDF", box);
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ipro.headend"]).toMatchObject({ qty: 3, hours: 6 });
    expect(by["ipro.headend"]!.devices).toHaveLength(3);
  });
});

describe("item 4: a parking word alone does not make an indoor camera outdoor", () => {
  it("keeps an indoor dome in a parking room indoor, and a camera in a lot outdoor", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ipro.indoor"]!.devices).toEqual(expect.arrayContaining(["C-1-01", "C-1-03"]));
    expect(by["ipro.outdoor"]!.devices).toEqual(["C-1-02"]);
  });

  it("keeps an outdoor-rated dome on a garage deck outdoor", async () => {
    expect(lines(await ok("labor", "show", GARAGE))["ipro.outdoor"]).toMatchObject({ qty: 1, devices: ["C-1-01"] });
  });
});
