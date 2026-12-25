import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { sameTradeSize, tradeSizeInches } from "../src/document/conduit-size.ts";

/**
 * KAL-612 fixes 93 (blind test set 6 round 2, Plot Nightly labor). Item 1: Lenel boards (Mercury boards under LenelS2
 * numbers) had no hours and no set-up (jobs 02 and 03); an LP1502 with eight MR52s had none (job 04); AMAG had none.
 * Item 2: 3/4" conduit read as 3 in. and took no hours (job 01, 4,919 ft). Item 3: an elevator cab on G1 was priced as
 * a door and a turnstile lane on T1 as one reader (job 04).
 */

const LENEL = "Lenel Job";
const BIG = "Big Panel";
const AMAG = "Amag Job";
const PIPE = "Conduit Job";

const { ok } = useJob(async (cli) => {
  // Item 3 on the shared job: a G1 cab and a T1 turnstile lane.
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "set", JOB, "CR-1-01", "--typical", "library:G1", "--location", "Elevator Cab W3");
  await cli.ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
  await cli.ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", "--at", "5,3");
  await cli.ok("device", "set", JOB, "TS-1-01", "--location", "Turnstile Lane 1");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "8,8");
  // Item 1: a Lenel panel with one door (blind test set 6 job 02, gap 4 steps).
  await cli.ok("job", "new", LENEL, "--name", "Lenel Test");
  await cli.ok("device", "add", LENEL, "--block", "CR", "--sheet", "B01", "--at", "10,10");
  await cli.ok("device", "add", LENEL, "--block", "ACP", "--sheet", "B01", "--at", "12,12");
  await cli.ok("panel", "set", LENEL, "ACP-1-01", "--model", "LNL-X4420");
  // Item 1: 18 doors on one LP1502: eight MR52s, past the calculator's 16-door Trove.
  await cli.ok("job", "new", BIG, "--name", "Big Panel Test");
  const spots = Array.from({ length: 18 }, (_, i) => ["--at", `${2 + (i % 9)},${2 + Math.floor(i / 9)}`]).flat();
  await cli.ok("device", "add", BIG, "--block", "CR", "--sheet", "B01", ...spots);
  await cli.ok("device", "add", BIG, "--block", "ACP", "--sheet", "B01", "--at", "12,12");
  await cli.ok("panel", "set", BIG, "ACP-1-01", "--model", "LP1502");
  // Item 1: an AMAG panel.
  await cli.ok("job", "new", AMAG, "--name", "Amag Test");
  await cli.ok("device", "add", AMAG, "--block", "CR", "--sheet", "B01", "--at", "10,10");
  await cli.ok("device", "add", AMAG, "--block", "ACP", "--sheet", "B01", "--at", "12,12");
  await cli.ok("panel", "set", AMAG, "ACP-1-01", "--model", "AMAG");
  // Item 2: conduit written as a plain fraction and as a mixed size, on a scaled plan.
  await cli.ok("job", "new", PIPE, "--name", "Conduit Test");
  await cli.ok("sheet", "scale", PIPE, "B01", "--scale", '1" = 20\'-0"');
  await cli.ok("pathway", "add", PIPE, "--sheet", "B01", "--kind", "conduit", "--size", "3/4", "--points", "10,12 30,12");
  await cli.ok("pathway", "add", PIPE, "--sheet", "B01", "--kind", "conduit", "--size", '1 1/4"', "--points", "10,14 30,14");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; devices: string[] };
type Result = { lines: Line[]; noRate: { item: string; why: string }[]; notes: string[] };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));
const controllerMisses = (result: Result) => result.noRate.filter((item) => /^Controller /.test(item.item));

describe("item 1: Lenel, big Mercury and AMAG panels take the controller and set-up rows", () => {
  it("prices an LNL-X4420 as the Mercury controller it is, with Mercury set-up", async () => {
    const result: Result = await ok("labor", "show", LENEL);
    const by = lines(result);
    expect(controllerMisses(result)).toEqual([]);
    expect(by["ac.board.mercury0"]).toMatchObject({ qty: 1, devices: ["ACP-1-01"] });
    expect(by["ac.setup.mercury.job"]).toMatchObject({ qty: 1 });
    expect(by["ac.pm.mercury"]).toMatchObject({ qty: 1 });
    expect(result.notes).toContain("Lenel LNL boards are Mercury boards under Lenel part numbers, so they take the Mercury rows.");
    expect(result.notes.join(" ")).not.toMatch(/finds no Verkada or Mercury controller/);
  });

  it("prices 18 doors on one LP1502 as two Troves: 16 doors and 2", async () => {
    const result: Result = await ok("labor", "show", BIG);
    const by = lines(result);
    expect(controllerMisses(result)).toEqual([]);
    expect(by["ac.board.mercury7"]).toMatchObject({ qty: 1, hours: 6.5, devices: ["ACP-1-01"] });
    expect(by["ac.board.mercury0"]).toMatchObject({ qty: 1, hours: 1.5, devices: ["ACP-1-01"] });
  });

  it("prices AMAG boards on the Trove rows by their doors, with a note that says so", async () => {
    const result: Result = await ok("labor", "show", AMAG);
    const by = lines(result);
    expect(controllerMisses(result)).toEqual([]);
    const troves = ["ac.board.mercury0", "ac.board.mercury1", "ac.board.mercury3", "ac.board.mercury7"].filter((rate) => by[rate]);
    expect(troves).toHaveLength(1);
    expect(by[troves[0]!]!.devices).toEqual(["ACP-1-01"]);
    expect(by["ac.setup.mercury.job"]).toMatchObject({ qty: 1 });
    expect(by["ac.board.ac24"]).toBeUndefined();
    expect(result.notes.join(" ")).toMatch(/No calculator prices AMAG/);
  });
});

describe("item 2: fractional and mixed conduit sizes", () => {
  it("reads every way a trade size is written", () => {
    expect(tradeSizeInches('3/4"')).toBe(0.75);
    expect(tradeSizeInches("3/4")).toBe(0.75);
    expect(tradeSizeInches("3/4 in.")).toBe(0.75);
    expect(tradeSizeInches('1/2"')).toBe(0.5);
    expect(tradeSizeInches('1-1/4"')).toBe(1.25);
    expect(tradeSizeInches('1 1/4"')).toBe(1.25);
    expect(tradeSizeInches("1-1/2 in")).toBe(1.5);
    expect(tradeSizeInches("1.25")).toBe(1.25);
    expect(tradeSizeInches('2"')).toBe(2);
    expect(tradeSizeInches("¾″")).toBe(0.75);
    expect(tradeSizeInches("21 mm")).toBe(0.75);
    expect(tradeSizeInches("No size")).toBeNull();
    expect(tradeSizeInches("")).toBeNull();
    expect(sameTradeSize('3/4"', "3/4 in.")).toBe(true);
    expect(sameTradeSize('1-1/4"', '1 1/4"')).toBe(true);
    expect(sameTradeSize('1-1/4"', '1-1/2"')).toBe(false);
  });

  it("gives 3/4 in. and 1 1/4 in. conduit their hours, none under No rate", async () => {
    const result: Result = await ok("labor", "show", PIPE);
    const by = lines(result);
    expect(result.noRate.filter((item) => /^Conduit/.test(item.item))).toEqual([]);
    expect(by["cabling.conduit.075"]!.qty).toBeGreaterThan(100);
    expect(by["cabling.conduit.125"]!.qty).toBeGreaterThan(100);
  });
});

describe("item 3: an elevator cab and a turnstile lane", () => {
  it("prices the G1 cab on the elevator rows, out of the door count", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.elevator.field"]).toMatchObject({ qty: 1, devices: ["CR-1-01"] });
    expect(by["ac.elevator.setup"]).toMatchObject({ qty: 1, devices: ["CR-1-01"] });
    expect(by["ac.door.new"]!.devices).not.toContain("CR-1-01");
  });

  it("gives a T1 lane two readers and keeps it one door", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.door.new"]).toMatchObject({ qty: 1, devices: ["TS-1-01"] });
    expect(by["ac.reader.new"]).toMatchObject({ qty: 2, devices: ["TS-1-01"] });
    expect(by["ac.type.reader"]).toMatchObject({ qty: 2, devices: ["TS-1-01"] });
  });
});
