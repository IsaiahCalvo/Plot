import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { LABOR_RATES } from "../src/document/labor/rates.ts";

/**
 * KAL-612 fixes 165, labor (blind test set 10, Plot Nightly). Job 02 (Anchorage, three schools): intercom mount and
 * set-up counted once for the job, `labor line` could not go in an add alternate, and Add Alternate 1 printed a negative
 * controller line. Job 01 (Worcester fire station): doors opening outside counted interior unless their words said
 * "exterior". Job 03 (Ravenwood ES): 36 old classroom phones on the Demolition List took an hour each as head-end boxes,
 * and speakers kept on new amplifiers took no hours. Job 02 also furnishes operators and sequencers no calculator prices.
 */

const SITES = "Sites";
const ALT = "Alt";
const DOORS = "Doors";
const DEMO = "Demo";
const PAGING = "Paging";
const OPERATOR = "Operator";

const { ok } = useJob(async (cli) => {
  // Two schools on separate sites, each with a master station and one intercom door.
  await cli.ok("job", "new", SITES, "--name", "Two Schools");
  await cli.ok("sheet", "add", SITES, "--section", "B", "--floor", "1");
  await cli.ok("sheet", "building", SITES, "B01", "--building", "North School");
  await cli.ok("sheet", "building", SITES, "B02", "--building", "South School");
  await cli.ok("riser", "sites", SITES, "separate");
  for (const [sheet, building] of [["B01", "North School"], ["B02", "South School"]]) {
    await cli.ok("closet", "add", SITES, "--floor", "1", "--name", "MDF", "--building", building!);
    await cli.ok("device", "add", SITES, "--block", "CR", "--sheet", sheet!, "--typical", "library:A41", "--at", "5,5");
    await cli.ok("device", "add", SITES, "--block", "ACP", "--sheet", sheet!, "--at", "2,2", "--location", "MDF");
    await cli.ok("device", "add", SITES, "--block", "DS", "--sheet", sheet!, "--at", "8,5", "--model", "IX-MV7-HB-L");
  }
  // Ten base doors on one LP1502, then two alternate doors that need an MR52.
  await cli.ok("job", "new", ALT, "--name", "Alternate School");
  await cli.ok("closet", "add", ALT, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", ALT, "--block", "ACP", "--sheet", "B01", "--at", "1,1", "--location", "MDF");
  await cli.ok("panel", "set", ALT, "ACP-1-01", "--model", "LP1502");
  for (let i = 0; i < 2; i += 1) await cli.ok("device", "add", ALT, "--block", "CR", "--sheet", "B01", "--typical", "A1", "--at", `${2 + i},4`);
  for (let i = 0; i < 2; i += 1) await cli.ok("device", "add", ALT, "--block", "CR", "--sheet", "B01", "--typical", "A1", "--at", `${2 + i},8`);
  await cli.ok("device", "set", ALT, "CR-1-03", "CR-1-04", "--alternate", "1");
  // Doors named by where they open, as the fire station's were typed.
  await cli.ok("job", "new", DOORS, "--name", "Fire Station");
  await cli.ok("closet", "add", DOORS, "--floor", "1", "--name", "MDF");
  const places = [
    "Vestibule 121A, outer pair (public entry)",
    "Vestibule 121A, inner pair to Corridor 121",
    "Apparatus Bay 100, west side door (crew entry)",
    "Training Tower T-1, roof door",
    "Storage Room 105",
  ];
  for (const [i, place] of places.entries()) await cli.ok("device", "add", DOORS, "--block", "CR", "--sheet", "B01", "--typical", "A1", "--at", `${2 + i},5`, "--location", place);
  await cli.ok("device", "add", DOORS, "--block", "ACP", "--sheet", "B01", "--at", "1,1", "--location", "MDF");
  // Room items and a room rack on the Demolition List.
  await cli.ok("job", "new", DEMO, "--name", "Demo School");
  await cli.ok("closet", "add", DEMO, "--floor", "1", "--name", "MDF");
  await cli.ok("demo", "add", DEMO, "--room", "Classrooms", "--sheet", "B01", "--description", "Intercom telephone", "--qty", "36");
  await cli.ok("demo", "add", DEMO, "--room", "Main Office 101", "--sheet", "B01", "--description", "Intercom program rack");
  await cli.ok("demo", "add", DEMO, "MDF", "--description", "Analog video recorder");
  // Two corridor speakers stay on their wire; a new Nyquist amplifier takes their zone. One new classroom speaker.
  await cli.ok("job", "new", PAGING, "--name", "Paging School");
  await cli.ok("closet", "add", PAGING, "--floor", "1", "--name", "MDF");
  for (const at of ["3,3", "5,3"]) await cli.ok("device", "add", PAGING, "--block", "SPK", "--zone", "Corridors", "--sheet", "B01", "--at", at, "--location", "Corridor 100");
  await cli.ok("device", "status", PAGING, "SPK-1-01,SPK-1-02", "existing");
  await cli.ok("device", "add", PAGING, "--block", "SPK", "--zone", "Classrooms", "--sheet", "B01", "--at", "7,3", "--location", "Classroom 101");
  await cli.ok("device", "add", PAGING, "--block", "AMP", "--model", "NQ-A4060-G2", "--zone", "Corridors, Classrooms", "--closet", "MDF", "--sheet", "B01", "--at", "1,1", "--location", "MDF");
  // A door whose operator the job furnishes (A48's operator row taken off "by others").
  await cli.ok("job", "new", OPERATOR, "--name", "Operator School");
  await cli.ok("closet", "add", OPERATOR, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", OPERATOR, "--block", "CR", "--sheet", "B01", "--typical", "library:A48", "--at", "5,5");
  await cli.ok("typical", "edit", OPERATOR, "A48", "--patch", '{"parts":[{"key":6,"byOthers":false}]}');
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[]; task: string };
type Alternate = { alternate: number; name: string; hours: number; lines: Line[] };
type Result = { lines: Line[]; noRate: { item: string; qty: number; devices: string[]; why: string }[]; notes: string[]; alternates?: Alternate[] };
const lines = (result: Result) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("item 165: labor (Plot Nightly)", { timeout: 300_000 }, () => {
  it("mounts and sets up the intercom once a site, not once a job", async () => {
    const by = lines(await ok("labor", "show", SITES));
    expect(by["ac.intercom.mount"]).toMatchObject({ qty: 2, hours: 4 });
    expect(by["ac.intercom.setup"]).toMatchObject({ qty: 2, hours: 4 });
    // Each site's master and one door station are in its own M29 hours.
    expect(by["ac.intercom.station"]).toBeUndefined();
  });

  it("folds a controller tier change into one line in the add alternate", async () => {
    const result: Result = await ok("labor", "show", ALT);
    const alt = result.alternates!.find((one) => one.alternate === 1)!;
    expect(alt.lines.every((line) => line.qty >= 0 && (line.hours ?? 0) >= 0)).toBe(true);
    const boards = alt.lines.filter((line) => line.rate.startsWith("ac.board.mercury"));
    // Two doors on the LP1502 alone, then four with an MR52: the alternate adds the step between the tiers (3 h less 1.5 h).
    expect(boards).toHaveLength(1);
    expect(boards[0]).toMatchObject({ rate: "ac.board.mercury1", qty: 1, hours: 1.5, task: "Controller, Mercury 1502 with 1 sub board, in place of Mercury 1501 or 1502" });
  });

  it("prices your own line in an add alternate", async () => {
    await ok("labor", "line", ALT, "--task", "New pair of gym doors, prep and hang", "--hours", "6", "--alternate", "1");
    await ok("labor", "line", ALT, "--task", "Mobilize", "--hours", "8");
    const result: Result = await ok("labor", "show", ALT);
    expect(result.lines.map((line) => line.task)).toContain("Mobilize");
    expect(result.lines.map((line) => line.task)).not.toContain("New pair of gym doors, prep and hang");
    const alt = result.alternates!.find((one) => one.alternate === 1)!;
    expect(alt.lines.find((line) => line.task === "New pair of gym doors, prep and hang")).toMatchObject({ hours: 6 });
    // --alternate 0 puts it back in the base bid.
    const listed = (await ok("labor", "line", ALT)) as { lines: { id: string; task: string; alternate?: number }[] };
    const gym = listed.lines.find((line) => line.task.startsWith("New pair"))!;
    expect(gym.alternate).toBe(1);
    await ok("labor", "line", ALT, "--id", gym.id, "--alternate", "0");
    const back: Result = await ok("labor", "show", ALT);
    expect(back.lines.map((line) => line.task)).toContain("New pair of gym doors, prep and hang");
  });

  it("prices a line in an alternate no Device uses", async () => {
    await ok("labor", "line", ALT, "--task", "Gym doors and frame", "--hours", "4", "--alternate", "2");
    const result: Result = await ok("labor", "show", ALT);
    const alt = result.alternates!.find((one) => one.alternate === 2)!;
    expect(alt).toMatchObject({ name: "Add Alternate 2", hours: 4 });
  });

  it("counts a door exterior from where it opens", async () => {
    const result: Result = await ok("labor", "show", DOORS);
    const by = lines(result);
    expect(by["ac.side.exterior"]!.devices.sort()).toEqual(["CR-1-01", "CR-1-03", "CR-1-04"]);
    expect(by["ac.side.interior"]!.devices.sort()).toEqual(["CR-1-02", "CR-1-05"]);
  });

  it("gives room items on the Demolition List a device's half hour", async () => {
    const by = lines(await ok("labor", "show", DEMO));
    expect(by["demo.device"]).toMatchObject({ qty: 36, hours: 18 });
    // A rack in a room and a recorder in a closet stay head-end boxes.
    expect(by["demo.headend"]).toMatchObject({ qty: 2, hours: 2 });
  });

  it("gives each kept speaker on a new amplifier its reconnect and test", async () => {
    const by = lines(await ok("labor", "show", PAGING));
    expect(by["lens.keep"]).toMatchObject({ qty: 2, hours: 0.5, devices: ["SPK-1-01", "SPK-1-02"] });
    expect(LABOR_RATES.find((rate) => rate.id === "lens.keep")).toMatchObject({ hours: 0.25, crew: "lens-install" });
  });

  it("lists a door operator the job furnishes under No rate, not as a lock", async () => {
    const result: Result = await ok("labor", "show", OPERATOR);
    const rows = result.noRate.filter((row) => row.devices.includes("CR-1-01"));
    expect(rows.map((row) => row.item)).toEqual(["Door operator"]);
    expect(rows[0]!.why).toContain("labor line");
  });
});
