import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_RATES } from "../src/document/labor/rates.ts";
import { applyLaborAction, parseJobLabor } from "../src/document/labor/job.ts";

/**
 * KAL-612 fixes 144 (blind test set 9 round 1, Plot Nightly labor). Jobs 01 and 04: no way to add your own line (a PA rack
 * move, a gate trench, a lift) and no demolition. Job 03: no rate to reconnect and test kept contacts, no programming or
 * training on an alarm-only job. Job 02: kept sensors priced as new. Job 01: 2N desk masters priced as door stations, and
 * the owner's recorder dropped the new cameras' VMS hours.
 */

const VIDEO = "Video";
const DOORS = "Doors";
const MASTER = "Master";

const { ok, fails } = useJob(async (cli) => {
  // An alarm-only job: a panel, two motion sensors and two contacts, one contact kept on the new panel.
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  for (const block of ["BP", "MS", "MS", "DPC", "DPC"]) await cli.ok("device", "add", JOB, "--block", block, "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "status", JOB, "DPC-1-02", "existing");
  // Cameras on the owner's recorder in the owner's rack, and one old camera taken out.
  await cli.ok("job", "new", VIDEO, "--name", "Video School");
  await cli.ok("closet", "add", VIDEO, "--floor", "1", "--name", "MDF");
  for (const x of ["3", "5", "7", "9"]) await cli.ok("device", "add", VIDEO, "--block", "C", "--sheet", "B01", "--at", `${x},5`, "--model", "WV-S22500-V3L", "--location", "Corridor 101");
  await cli.ok("device", "status", VIDEO, "C-1-04", "remove");
  // Reader doors: one replaced (its old reader is on the upgrade row), and an old controller taken out.
  await cli.ok("job", "new", DOORS, "--name", "Door School");
  await cli.ok("closet", "add", DOORS, "--floor", "1", "--name", "MDF");
  for (const x of ["3", "6"]) await cli.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", `${x},5`);
  await cli.ok("device", "add", DOORS, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  await cli.ok("device", "add", DOORS, "--block", "ACP", "--sheet", "B01", "--at", "2,4", "--location", "MDF");
  await cli.ok("device", "status", DOORS, "CR-1-02", "replace");
  await cli.ok("device", "status", DOORS, "ACP-1-02", "remove");
  // A 2N desk master on a Block of Category Intercoms with K2, as Fox Lane placed it.
  await cli.ok("job", "new", MASTER, "--name", "Master School");
  await cli.ok("closet", "add", MASTER, "--floor", "1", "--name", "MDF");
  await cli.ok("block", "add", MASTER, "--name", "2N Master", "--figure", "equipment", "--category", "Intercoms", "--prefix", "IM", "--typical", "K2");
  for (const x of ["3", "6"]) await cli.ok("device", "add", MASTER, "--block", "2N Master", "--sheet", "B01", "--at", `${x},5`, "--location", "Main Office");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[]; task: string; system: string; source: string; dollarsPerHour: number | null };
type Result = { lines: Line[]; noRate: { item: string }[]; notes: string[]; hours: number };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 1: your own labor lines", () => {
  it("adds, changes and removes a line with hours, a crew and a note, and a flat dollars line", async () => {
    const before: Result = await ok("labor", "show", VIDEO);
    await ok("labor", "line", VIDEO, "--task", "Move the PA rack and reconnect it", "--hours", "8", "--system", "Paging", "--crew", "lens-install", "--note", "Key note 3");
    await ok("labor", "line", VIDEO, "--task", "Lift rental, 1 week", "--dollars", "950");
    let result: Result = await ok("labor", "show", VIDEO);
    let by = lines(result);
    expect(by["own:1"]).toMatchObject({ system: "Paging", task: "Move the PA rack and reconnect it", qty: 1, hours: 8, dollarsPerHour: 300, dollars: 2400, source: "Your own line: Key note 3" });
    expect(by["own:2"]).toMatchObject({ system: "Other work", hours: null, dollars: 950 });
    expect(result.hours).toBeCloseTo(before.hours + 8, 2);
    await ok("labor", "line", VIDEO, "--id", "1", "--hours", "12", "--qty", "2");
    by = lines(await ok("labor", "show", VIDEO));
    expect(by["own:1"]).toMatchObject({ qty: 2, hours: 24, task: "Move the PA rack and reconnect it" });
    expect((await ok("labor", "line", VIDEO)).lines).toHaveLength(2);
    await ok("labor", "line", VIDEO, "--id", "2", "--remove");
    result = await ok("labor", "show", VIDEO);
    expect(lines(result)["own:2"]).toBeUndefined();
    const out = path.join(os.tmpdir(), `f144-labor-${process.pid}.csv`);
    await ok("labor", "export", VIDEO, "--out", out);
    expect(readFileSync(out, "utf8")).toContain("Move the PA rack and reconnect it,2,job,12,24,300");
    await ok("labor", "line", VIDEO, "--id", "1", "--remove");
  });

  it("refuses a line with no task, both hours and dollars, or a crew Plot has no such thing as", async () => {
    expect((await fails("labor", "line", VIDEO, "--task", " ", "--hours", "2")).error).toMatch(/--task in words/);
    expect((await fails("labor", "line", VIDEO, "--task", "Trench", "--hours", "2", "--dollars", "5")).error).toMatch(/not both/);
    expect((await fails("labor", "line", VIDEO, "--task", "Trench", "--hours", "2", "--crew", "nobody")).error).toMatch(/No crew is "nobody"/);
    expect((await fails("labor", "line", VIDEO, "--id", "7", "--remove")).error).toMatch(/No labor line is "7"/);
  });

  it("keeps a saved line through a save and reopen, and drops one Plot can't use", () => {
    const labor = applyLaborAction(undefined, { type: "setLabor", lines: { "1": { id: "1", task: "Gate trench", system: "", qty: 1, per: "", hours: 16 } } });
    expect(parseJobLabor(JSON.parse(JSON.stringify(labor)))).toEqual({ lines: [{ id: "1", task: "Gate trench", system: "Other work", qty: 1, per: "job", hours: 16 }] });
    expect(parseJobLabor({ lines: [{ id: "2", task: "", hours: 1 }, { id: "3", task: "Lift", hours: 1, dollars: 2 }] })).toBeUndefined();
  });
});

describe("item 2: demolition", () => {
  it("takes out each removed Device, and a removed controller as a head-end box", async () => {
    const by = lines(await ok("labor", "show", VIDEO));
    expect(by["demo.device"]).toMatchObject({ system: "Demolition", qty: 1, hours: 0.5, devices: ["C-1-04"] });
    expect(LABOR_RATES.find((rate) => rate.id === "demo.headend")).toMatchObject({ hours: 1, crew: "cabling" });
    const doors = lines(await ok("labor", "show", DOORS));
    expect(doors["demo.headend"]).toMatchObject({ qty: 1, devices: ["ACP-1-02"] });
  });

  it("leaves out a replaced reader, whose upgrade row already takes the old one off", async () => {
    const by = lines(await ok("labor", "show", DOORS));
    expect(by["ac.reader.upgrade"]!.devices).toEqual(["CR-1-02"]);
    expect(by["demo.device"]).toBeUndefined();
  });

  it("can be turned off with the job's calculators", async () => {
    await ok("labor", "calculators", VIDEO, "--use", "ipro,video");
    const result: Result = await ok("labor", "show", VIDEO);
    expect(lines(result)["demo.device"]).toBeUndefined();
    expect(result.noRate.map((item) => item.item)).toContain("Take out an old device and make its cable safe");
  });
});

describe("items 3 and 4: kept sensors, programming and training on an alarm job", () => {
  it("reconnects and tests a kept contact on the new panel, with no mount or new wiring", async () => {
    const result: Result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["ac.alarm.keep"]).toMatchObject({ qty: 1, hours: 0.25, devices: ["DPC-1-02"] });
    expect(by["ac.alarm.point"]!.devices).not.toContain("DPC-1-02");
    expect(by["ac.alarm.wire"]!.devices).not.toContain("DPC-1-02");
    expect(by["ac.alarm.setup"]!.qty).toBe(4);
    expect(result.notes.some((note) => /1 kept alarm sensor is reconnected/.test(note))).toBe(true);
  });

  it("sets the panel up and trains a half day on an alarm-only job", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.alarm.setup.job"]).toMatchObject({ qty: 1, hours: 1.5 });
    expect(by["ac.alarm.training"]).toMatchObject({ system: "Intrusion", qty: 1, hours: 6 });
  });

  it("gives a kept sensor on an existing panel no hours", async () => {
    await ok("device", "status", JOB, "BP-1-01", "existing");
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.alarm.keep"]).toBeUndefined();
    expect(by["ac.alarm.training"]).toBeUndefined();
  });

  it("takes the designer's training half days, and none at 0", async () => {
    await ok("labor", "set", DOORS, "--training", "2");
    expect(lines(await ok("labor", "show", DOORS))["ac.training"]).toMatchObject({ qty: 2, hours: 12 });
    await ok("labor", "set", DOORS, "--training", "0");
    expect(lines(await ok("labor", "show", DOORS))["ac.training"]).toBeUndefined();
    await ok("labor", "set", DOORS, "--training", "1", "--clear");
    expect(lines(await ok("labor", "show", DOORS))["ac.training"]).toMatchObject({ qty: 1 });
  });
});

describe("item 5: a desk master on Category Intercoms", () => {
  it("prices the 2N Indoor Touch as a master station, not a door station", async () => {
    const by = lines(await ok("labor", "show", MASTER));
    expect(by["ac.type.intercom"]).toBeUndefined();
    expect(by["ac.reader.new"]).toBeUndefined();
    expect(by["ac.intercom.run"]).toMatchObject({ qty: 2, devices: ["IM-1-01", "IM-1-02"] });
    expect(by["ac.intercom.mount"]).toMatchObject({ qty: 1 });
    expect(by["ac.intercom.setup"]).toMatchObject({ qty: 1 });
  });
});

describe("item 6: the owner's recorder in the owner's rack", () => {
  it("adds the new cameras to the owner's VMS when the recorder is by others in his existing rack on his network", async () => {
    await ok("closet", "wall", VIDEO, "MDF", "--rack", "existing", "--network", "others");
    await ok("gear", "set", VIDEO, "MDF", "NVR-1", "--by", "others");
    const result: Result = await ok("labor", "show", VIDEO);
    const by = lines(result);
    expect(by["ipro.vms"]).toBeUndefined();
    expect(by["ipro.vms.add"]).toMatchObject({ qty: 1, hours: 8 });
  });

  it("keeps no VMS hours for a recorder by others in a rack Plot sizes", async () => {
    await ok("gear", "set", VIDEO, "MDF", "NVR-1", "--by", "others");
    const by = lines(await ok("labor", "show", VIDEO));
    expect(by["ipro.vms"]).toBeUndefined();
    expect(by["ipro.vms.add"]).toBeUndefined();
  });
});
