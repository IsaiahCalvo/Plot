import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_RATES, laborTable } from "../src/document/labor/rates.ts";

/**
 * KAL-612 fixes 134 (blind test set 8 round 2, Plot Nightly labor). Job 01: HID VertX V100 boards had no hours.
 * Jobs 02 and 04: Lenel and Mercury set-up and project management were dollars only, out of the hour total. Job 04: the
 * Lenel LNL-CK command keypad (I25) had no hours. Job 03: one intercom set-up for 4 door stations and a master. Job 02:
 * the VMS dropped out with the owner's existing NVR, though the new cameras still join that VMS.
 */

const VERTX = "VertX";
const KEYPAD = "Keypad";
const INTERCOM = "Intercom";
const VIDEO = "Video";
const OTHERS = "Others";

const { ok } = useJob(async (cli) => {
  await cli.ok("job", "new", VERTX, "--name", "VertX School");
  await cli.ok("closet", "add", VERTX, "--floor", "1", "--name", "MDF");
  for (const x of ["3", "6", "9"]) await cli.ok("device", "add", VERTX, "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", `${x},5`);
  await cli.ok("device", "add", VERTX, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  await cli.ok("panel", "set", VERTX, "ACP-1-01", "--model", "V100");
  // A Lenel door job with a command keypad, as Waterfowl adds it.
  await cli.ok("job", "new", KEYPAD, "--name", "Keypad Building");
  await cli.ok("closet", "add", KEYPAD, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", KEYPAD, "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", "5,5");
  await cli.ok("device", "add", KEYPAD, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  await cli.ok("panel", "set", KEYPAD, "ACP-1-01", "--model", "LNL-X4420");
  await cli.ok("block", "add", KEYPAD, "--name", "CK", "--figure", "keypad", "--prefix", "CK", "--category", "Intrusion", "--typical", "I25");
  await cli.ok("device", "add", KEYPAD, "--block", "CK", "--sheet", "B01", "--at", "7,5", "--location", "100 Entry");
  // Four Aiphone door stations on Mercury doors and an IX-MV7 master, as Harrison has them.
  await cli.ok("job", "new", INTERCOM, "--name", "Intercom Center");
  await cli.ok("closet", "add", INTERCOM, "--floor", "1", "--name", "MDF");
  for (const x of ["3", "6", "9", "12"]) await cli.ok("device", "add", INTERCOM, "--block", "CR", "--sheet", "B01", "--typical", "library:A41", "--at", `${x},5`);
  await cli.ok("device", "add", INTERCOM, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  await cli.ok("panel", "set", INTERCOM, "ACP-1-01", "--model", "MP1502");
  await cli.ok("device", "add", INTERCOM, "--block", "DS", "--sheet", "B01", "--at", "14,5", "--model", "IX-MV7-HB-L");
  // Cameras on a recorder by others: the owner's existing one, and one another trade buys new.
  for (const job of [VIDEO, OTHERS]) {
    await cli.ok("job", "new", job, "--name", `${job} School`);
    await cli.ok("closet", "add", job, "--floor", "1", "--name", "MDF");
    for (const x of ["3", "5", "7"]) await cli.ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", `${x},5`, "--model", "WV-S22500-V3L", "--location", "Corridor 101");
  }
  await cli.ok("gear", "set", VIDEO, "MDF", "NVR-1", "--by", "others", "--description", "Existing NVR at the high school");
  await cli.ok("gear", "set", OTHERS, "MDF", "NVR-1", "--by", "others");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[]; task: string };
type Result = { lines: Line[]; noRate: { item: string; devices: string[] }[]; notes: string[] };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 1: HID VertX boards and the Lenel command keypad take hours", () => {
  it("prices V100 boards at the Trove row their doors fill, tied into the owner's V1000", async () => {
    const result: Result = await ok("labor", "show", VERTX);
    const by = lines(result);
    expect(by["ac.board.mercury1"]).toMatchObject({ qty: 1, hours: 3, task: "Controller, HID VertX, up to 4 doors", devices: ["ACP-1-01"] });
    expect(by["ac.system.existing"]).toMatchObject({ qty: 3 });
    expect(by["ac.system.new"]).toBeUndefined();
    expect(by["ac.setup.mercury.door"]).toMatchObject({ qty: 3, task: "System set-up, HID VertX" });
    expect(result.noRate).toEqual([]);
  });

  it("prices the LNL-CK at the reader rows as a keypad, with its RS-485 run", async () => {
    const result: Result = await ok("labor", "show", KEYPAD);
    const by = lines(result);
    expect(by["ac.reader.new"]!.devices).toContain("CK-1-01");
    expect(by["ac.type.reader"]!.devices).toContain("CK-1-01");
    expect(by["ac.alarm.bus"]).toMatchObject({ qty: 1, hours: 2, devices: ["CK-1-01"] });
    expect(result.noRate.filter((row) => row.devices.includes("CK-1-01"))).toEqual([]);
  });
});

describe("item 2: Mercury and Lenel set-up and project management count hours", () => {
  it("gives the rows hours of the head-end tech at the same dollars", () => {
    const rate = (id: string) => LABOR_RATES.find((one) => one.id === id);
    expect(rate("ac.setup.mercury.door")).toMatchObject({ hours: 1.2, crew: "ac-head" });
    expect(rate("ac.setup.mercury.sensor")).toMatchObject({ hours: 0.4, crew: "ac-head" });
    expect(rate("ac.setup.mercury.job")).toMatchObject({ hours: 4.8, crew: "ac-head" });
    expect(rate("ac.pm.mercury")).toMatchObject({ hours: 0.2, crew: "ac-head" });
    expect(laborTable({ rates: { "ac.pm.mercury": { hours: 0.5 } } }).problems).toEqual([]);
  });

  it("counts them in a Lenel job's hours", async () => {
    const by = lines(await ok("labor", "show", KEYPAD));
    expect(by["ac.setup.mercury.door"]).toMatchObject({ qty: 1, hours: 1.2, dollars: 300, task: "System set-up, Lenel" });
    expect(by["ac.setup.mercury.job"]).toMatchObject({ qty: 1, hours: 4.8, dollars: 1200 });
    expect(by["ac.pm.mercury"]).toMatchObject({ qty: 1, hours: 0.2, dollars: 50 });
  });
});

describe("item 3: intercom set-up grows with the stations", () => {
  it("adds an hour for each station past a master and one door station", async () => {
    const by = lines(await ok("labor", "show", INTERCOM));
    expect(by["ac.intercom.setup"]).toMatchObject({ qty: 1, hours: 2 });
    expect(by["ac.intercom.station"]).toMatchObject({ qty: 3, hours: 3 });
  });
});

describe("item 4: new cameras on the owner's existing recorder", () => {
  it("adds the cameras to the existing VMS, with no VMS set-up", async () => {
    const result: Result = await ok("labor", "show", VIDEO);
    const by = lines(result);
    expect(by["ipro.vms"]).toBeUndefined();
    expect(by["ipro.vms.add"]).toMatchObject({ qty: 1, hours: 8 });
    expect(result.notes.some((note) => /owner's existing recorder/.test(note))).toBe(true);
  });

  it("keeps no VMS hours on a new recorder another trade buys", async () => {
    const by = lines(await ok("labor", "show", OTHERS));
    expect(by["ipro.vms"]).toBeUndefined();
    expect(by["ipro.vms.add"]).toBeUndefined();
  });
});
