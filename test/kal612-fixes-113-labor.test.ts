import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { lockRateOf } from "../src/document/labor/estimate.ts";

/**
 * KAL-612 fixes 113 (blind test set 7, Plot Nightly labor). Job 02: intrusion devices had no rate, and owner-furnished
 * Devices kept their set-up hours. Job 03: wall and corner multi-sensors priced as pipe pendants, kept lock doors as
 * monitor only, every camera run worded "Indoor". Job 04: a no-reader strike door priced as a mortise lock, and a
 * lock-only door beside a reader door merged into it. Job 01: VMS set-up with every recorder by others.
 */

const VIDEO = "Video";
const DOORS = "Doors";

const { ok } = useJob(async (cli) => {
  // An intrusion alarm: panel, expander, keypad, siren, two motion sensors and a contact.
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  for (const block of ["BP", "BE", "KP", "SS", "MS", "MS", "DPC"]) await cli.ok("device", "add", JOB, "--block", block, "--sheet", "B01", "--at", "5,5");
  // Cameras: a wall-arm and a corner multi-sensor (library Q22, Q23) outside, a Q22 hung from a light grid.
  await cli.ok("job", "new", VIDEO, "--name", "Video School");
  await cli.ok("closet", "add", VIDEO, "--floor", "1", "--name", "MDF");
  for (const x of ["3", "5", "7", "9"]) await cli.ok("device", "add", VIDEO, "--block", "C", "--sheet", "B01", "--at", `${x},5`);
  await cli.ok("device", "set", VIDEO, "C-1-01", "--typical", "library:Q22", "--location", "Exterior, north wall");
  await cli.ok("device", "set", VIDEO, "C-1-02", "--typical", "library:Q23", "--location", "Exterior, northeast corner");
  await cli.ok("device", "set", VIDEO, "C-1-03", "--typical", "library:Q22", "--location", "Gym light grid");
  await cli.ok("device", "set", VIDEO, "C-1-04", "--model", "WV-S22500-V3L", "--location", "Corridor 101");
  // Doors: a reader door and a lock-only door (library A46) beside it, a second A46 door kept whole.
  await cli.ok("job", "new", DOORS, "--name", "Door School");
  await cli.ok("closet", "add", DOORS, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", "5,5");
  await cli.ok("device", "add", DOORS, "--block", "D", "--sheet", "B01", "--typical", "library:A46", "--at", "5.4,5");
  await cli.ok("device", "add", DOORS, "--block", "D", "--sheet", "B01", "--typical", "library:A46", "--at", "12,5");
  await cli.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--typical", "A5", "--at", "16,5");
  await cli.ok("device", "add", DOORS, "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--location", "MDF");
  await cli.ok("device", "status", DOORS, "D-1-02", "new", "--keep", "all");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[]; task: string };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 1: intrusion devices take the access calculator's rows", () => {
  it("prices sensors as monitor-only points, the expander, bus runs, keypad and panel, none under No rate", async () => {
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(result.noRate.filter((item: { system: string }) => /intrusion/i.test(item.system))).toEqual([]);
    expect(by["ac.alarm.point"]).toMatchObject({ qty: 3, hours: 0.75, devices: ["MS-1-01", "MS-1-02", "DPC-1-01"] });
    expect(by["ac.alarm.wire"]).toMatchObject({ qty: 3, hours: 6 });
    expect(by["ac.alarm.expander"]).toMatchObject({ qty: 1, hours: 2.5, devices: ["BE-1-01"] });
    expect(by["ac.alarm.bus"]!.devices).toEqual(["BE-1-01", "KP-1-01", "SS-1-01"]);
    expect(by["ac.alarm.panel"]).toMatchObject({ qty: 1, hours: 1.75, devices: ["BP-1-01"] });
    expect(by["ac.reader.new"]!.devices).toEqual(["KP-1-01"]);
    expect(by["ac.alarm.setup"]).toMatchObject({ qty: 3, dollars: 225 });
  });

  it("gives an owner-furnished sensor its install hours and no set-up (item 5)", async () => {
    await ok("device", "status", JOB, "MS-1-02", "owner");
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.alarm.point"]!.qty).toBe(3);
    expect(by["ac.alarm.wire"]!.qty).toBe(3);
    expect(by["ac.alarm.setup"]).toMatchObject({ qty: 2, dollars: 150 });
  });
});

describe("item 2: cameras by how they hang, and every run on the one cabling row", () => {
  it("prices wall-arm and corner multi-sensors as outdoor cameras, a light grid as a pendant", async () => {
    const by = lines(await ok("labor", "show", VIDEO));
    expect(by["ipro.outdoor"]!.devices).toEqual(["C-1-01", "C-1-02"]);
    expect(by["ipro.pendant"]!.devices).toEqual(["C-1-03"]);
    expect(by["ipro.run"]!.task).toBe("Camera cable run, indoor or outdoor");
    expect(by["ipro.vms"]).toMatchObject({ qty: 1, hours: 8 });
  });

  it("drops the VMS set-up for owner-furnished cameras, and keeps their install hours (item 5)", async () => {
    const runs = lines(await ok("labor", "show", VIDEO))["ipro.run"]!.qty;
    await ok("device", "status", VIDEO, "C-1-01", "C-1-02", "C-1-03", "C-1-04", "owner");
    const result = await ok("labor", "show", VIDEO);
    const by = lines(result);
    expect(by["ipro.vms"]).toBeUndefined();
    expect(by["ipro.outdoor"]!.qty).toBe(2);
    expect(by["ipro.run"]!.qty).toBe(runs);
    expect(result.notes).toContain("The owner furnishes 4 cameras. They take install hours only: their set-up is the owner's.");
    await ok("device", "status", VIDEO, "C-1-01", "C-1-02", "C-1-03", "C-1-04", "new");
  });

  it("drops the VMS set-up when every recorder is by others (item 4)", async () => {
    expect(lines(await ok("labor", "show", VIDEO))["ipro.vms"]).toBeDefined();
    await ok("gear", "set", VIDEO, "MDF", "NVR-1", "--by", "others");
    const result = await ok("labor", "show", VIDEO);
    expect(lines(result)["ipro.vms"]).toBeUndefined();
    expect(result.notes).toContain("Every recorder is by others, so the VMS set-up is theirs and adds no hours.");
  });
});

describe("item 3: lock-only doors", () => {
  it("reads a generic lock's Typical row: a strike is a strike", () => {
    const lock = { kind: "lock" as const, label: "Electric Lock w/ Built-in REX Switch", productId: "Von Duprin 6000 Series" };
    expect(lockRateOf(lock)).toBe("ac.lock.mortise");
    expect(lockRateOf({ ...lock, keyText: "Von Duprin, Electric Strike or Electric Retractor, 6000 Series, 24 VDC" })).toBe("ac.lock.recessed");
    expect(lockRateOf({ ...lock, productId: "Schlage L9080EU mortise lock", keyText: "Mortise lock, strike plate" })).toBe("ac.lock.mortise");
  });

  it("keeps a lock-only door apart from the reader door beside it, and prices it as a locked door", async () => {
    const by = lines(await ok("labor", "show", DOORS));
    expect(by["ac.reader.new"]!.devices).toEqual(["CR-1-01", "CR-1-02"]);
    expect(by["ac.door.new"]!.devices).toEqual(["CR-1-01", "D-1-01", "CR-1-02"]);
    expect(by["ac.side.interior"]!.devices).toEqual(["CR-1-01", "D-1-01", "D-1-02", "CR-1-02"]);
    expect(by["ac.side.monitor"]).toBeUndefined();
    expect(by["ac.setup.mercury.door"]).toMatchObject({ qty: 4 });
  });

  it("sets up no owner-furnished door (item 5)", async () => {
    await ok("device", "status", DOORS, "CR-1-02", "owner");
    const by = lines(await ok("labor", "show", DOORS));
    expect(by["ac.setup.mercury.door"]).toMatchObject({ qty: 3 });
    expect(by["ac.reader.new"]!.devices).toContain("CR-1-02");
  });
});
