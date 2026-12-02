// KAL-612 fixes 153: blind test set 9 round 3, item 153 (job 04 Anchorage support sites; job 02 Baxter ES item 8):
// alternates, sites and closets.
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { BID_NOTE } from "../src/document/alternate-note.ts";

type Cells = Record<string, string>;
type Group = { heading: string; rows: { devices?: string[]; cells: Cells }[] };
type Line = { rate: string; qty: number; dollars: number };
const rowsOf = (table: { groups: Group[] }) => table.groups.flatMap((group) => group.rows.map((row) => row.cells));
const groupOf = (table: { groups: Group[] }, heading: string) => table.groups.find((group) => group.heading === heading);
const CAMERA = ["block", "add", JOB, "--name", "Axis P3247-LVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N53"];
const tags = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `C-1-${String(from + i).padStart(2, "0")}`);

describe("an add alternate: lift, schedules, plans and loose items (job 04 round 3)", () => {
  /** TR1 and TR2 on floor 1; twelve Axis cameras on parking lot poles (each needs a lift), C-1-01 to C-1-03 homed to TR1. */
  const cli = useJob(async ({ ok }) => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR2");
    await ok(...CAMERA);
    const add = (closet: string, spots: string[]) => ok("device", "add", JOB, "--block", "Axis P3247-LVE", "--sheet", "B01", ...spots.flatMap((at) => ["--at", at]), "--closet", closet, "--location", "Parking lot pole");
    await add("TR1", ["2,2", "3,3", "4,4"]);
    await add("TR2", ["30,20", "31,20", "32,20", "5,10", "6,10", "7,10", "8,10", "9,10", "10,10"]);
  });
  beforeAll(() => void setNightlyForRun(true));
  afterAll(() => void setNightlyForRun(null));

  it("item 1: rents each bid's lift by its own cameras up high", async () => {
    // 9 base cameras up high take the day; the 3 on the alternate take a day of their own, never the week.
    await cli.ok("device", "set", JOB, ...tags(10, 12), "--alternate", "1");
    const labor = await cli.ok("labor", "show", JOB);
    const lifts = (lines: Line[]) => lines.filter((line) => line.rate.startsWith("cam.lift.")).map((line) => [line.rate, line.qty]);
    expect(lifts(labor.lines)).toEqual([["cam.lift.day", 1]]);
    expect(lifts(labor.alternates[0].lines)).toEqual([["cam.lift.day", 1]]);
  });

  it("item 1: keeps the base bid's week when its own cameras need it, and the alternate's day", async () => {
    await cli.ok("device", "set", JOB, ...tags(12, 12), "--alternate", "1");
    const labor = await cli.ok("labor", "show", JOB);
    expect(labor.lines.filter((line: Line) => line.rate.startsWith("cam.lift.")).map((line: Line) => line.rate)).toEqual(["cam.lift.week"]);
    expect(labor.alternates[0].lines.filter((line: Line) => line.rate.startsWith("cam.lift.")).map((line: Line) => line.rate)).toEqual(["cam.lift.day"]);
  });

  it("item 2: marks each Cable Schedule run with its bid", async () => {
    expect((await cli.ok("schedule", "show", JOB, "cable")).columns).not.toContain("Bid");
    await cli.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    const cable = await cli.ok("schedule", "show", JOB, "cable");
    expect(cable.columns).toContain("Bid");
    const bid = Object.fromEntries(rowsOf(cable).map((row) => [row.From, row.Bid]));
    expect(bid["C-1-04"]).toBe("Add Alternate 1");
    expect(bid["C-1-01"]).toBe("Base Bid");
  });

  it("item 2: puts a bid note on the plan that names the alternate's Devices, and takes it off again", async () => {
    await cli.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    const notes = (await cli.ok("sheet", "notes", JOB, "B01", "--list")).notes as { text: string; prints?: string }[];
    const bid = notes.find((note) => note.text === BID_NOTE)!;
    expect(bid.prints).toBe("Add Alternate 1: C-1-04, C-1-05. The rest of this plan is the base bid.");
    await cli.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "0");
    const after = (await cli.ok("sheet", "notes", JOB, "B01", "--list")).notes as { text: string }[];
    expect(after.some((note) => note.text === BID_NOTE)).toBe(false);
  });

  it("item 2: says the whole plan is the alternate's when every Device on it is", async () => {
    await cli.ok("device", "set", JOB, ...tags(1, 12), "--alternate", "1");
    const notes = (await cli.ok("sheet", "notes", JOB, "B01", "--list")).notes as { text: string; prints?: string }[];
    expect(notes.find((note) => note.text === BID_NOTE)!.prints).toBe("Base bid: no work on this plan. Add Alternate 1: all the work this plan shows.");
  });

  it("item 3: prices a loose item in the alternate with bom add --alternate, and back with bom set --alternate 0", async () => {
    await cli.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    await cli.ok("bom", "add", JOB, "--description", "CAT6 patch cord, 7 ft", "--part", "OR-MC607-05", "--qty", "2", "--alternate", "1");
    const bom = await cli.ok("schedule", "show", JOB, "bom");
    expect(groupOf(bom, "Add Alternate 1 Other Items")!.rows.map((row) => row.cells["Part Number"])).toEqual(["OR-MC607-05"]);
    expect(groupOf(bom, "Other Items")).toBeUndefined();
    expect((await cli.fails("bom", "add", JOB, "--description", "Cord", "--alternate", "one")).error).toContain("--alternate");
    await cli.ok("bom", "set", JOB, "--ref", "OR-MC607-05", "--alternate", "0");
    const back = await cli.ok("schedule", "show", JOB, "bom");
    expect(groupOf(back, "Other Items")!.rows.map((row) => row.cells["Part Number"])).toEqual(["OR-MC607-05"]);
    expect(groupOf(back, "Add Alternate 1 Other Items")).toBeUndefined();
  });

  it("item 4: homes the Devices inside an area of a Sheet with device set --within", async () => {
    await cli.ok("device", "set", JOB, "B01", "--within", "29,19 33,21", "--closet", "TR1");
    const homed = rowsOf(await cli.ok("schedule", "show", JOB, "cable")).filter((row) => row.From?.startsWith("C-") && row["Termination Location"]?.startsWith("TR1")).map((row) => row.From).sort();
    expect(homed).toEqual(["C-1-01", "C-1-02", "C-1-03", "C-1-04", "C-1-05", "C-1-06"]);
    expect((await cli.fails("device", "set", JOB, "C-1-01", "--within", "29,19 33,21", "--closet", "TR1")).error).toContain("Sheet");
    expect((await cli.fails("device", "set", JOB, "B01", "--within", "Gym", "--closet", "TR1")).error).toContain("no room or area");
  });

  it("item 4: adds a box to every closet with gear add all", async () => {
    const before = await cli.ok("gear", "list", JOB);
    await cli.ok("gear", "add", JOB, "all", "PP6", "--model", "OR-PHDHJU24", "--maker", "Ortronics");
    const after = await cli.ok("gear", "list", JOB);
    const panels = (list: { closets: { boxes: { model?: string }[] }[] }) => list.closets.map((closet) => closet.boxes.filter((box) => box.model === "OR-PHDHJU24").length);
    expect(panels(after)).toEqual(panels(before).map((n) => n + 1));
    expect((await cli.fails("gear", "add", JOB, "all", "PP6", "--tag", "PP-9")).error).toContain("--tag");
  });
});

describe("item 6: a far radio that cameras ride draws once on the riser (job 04 round 3)", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1", "--room", "101");
    await ok("closet", "spot", JOB, "TR1", "--sheet", "B01", "--at", "3,3");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "5,5", "--closet", "TR1");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "28,5", "--location", "Northeast gate");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "29,6", "--at", "29,8", "--typical", "N1");
    await ok("device", "range", JOB, "PTP-1-01", "--aim", "PTP-1-02");
    await ok("device", "set", JOB, "C-1-01", "C-1-02", "--switch", "PTP-1-02");
  });

  it("names the link on the cameras' branch and draws no second branch for the radio", async () => {
    const riser = await cli.ok("riser", "show", JOB);
    const withRadio = riser.groups.filter((group: { devices: string[] }) => group.devices.includes("PTP-1-02"));
    expect(withRadio).toHaveLength(1);
    expect(withRadio[0].devices).toEqual(expect.arrayContaining(["C-1-01", "C-1-02"]));
    expect(withRadio[0].label).toContain("over Wireless Link PTP-1-02 to PTP-1-01");
    expect(JSON.stringify(riser.groups)).not.toContain("To Point-to-point radio (Typ. of 1): PTP-1-02");
  });
});

describe("items 5 and 7: closets on the owner's network (job 04 round 3)", () => {
  /** TR1 and TR2 on the owner's network, in the owner's racks; an i-PRO multi-sensor (a PoE+ camera) in TR1, an Axis in TR2. */
  const cli = useJob(async ({ ok }) => {
    await ok("typical", "new", JOB, "--kind", "camera", "--from-library", "R2");
    await ok(...CAMERA);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR2");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "2,2", "--typical", "R2", "--closet", "TR1", "--model", "WV-S8544L");
    await ok("device", "add", JOB, "--block", "Axis P3247-LVE", "--sheet", "B01", "--at", "30,20", "--closet", "TR2");
    for (const closet of ["TR1", "TR2"]) await ok("closet", "wall", JOB, closet, "--wall", "existing", "--network", "others", "--rack", "existing");
    await ok("closet", "wall", JOB, "all", "--patch-panels", "edc");
  });
  const head = async () => groupOf(await cli.ok("schedule", "show", JOB, "bom"), "Head End")!.rows.map((row) => row.cells);

  it("item 5: counts the patch panels you added, as the Bill of Materials buys them", async () => {
    await cli.ok("gear", "add", JOB, "all", "PP6");
    const bought = (await head()).filter((row) => row.Item === "Patch Panel").reduce((sum, row) => sum + Number(row.Qty), 0);
    const check = await cli.ok("job", "check", JOB);
    expect(check.checks.ownersPatchPanels.patchPanels).toBe(bought);
    expect(check.checks.ownersPatchPanels.hint).toContain(`buys ${bought} patch panels`);
    expect(check.checks.ownersPatchPanels.hint).toContain("plot gear hide");
  });

  it("item 7: lists the owner's switches on one line, whichever closets hold PoE+ cameras", async () => {
    const switches = (await head()).filter((row) => /the owner.s existing PoE switch/.test(row.Description ?? ""));
    expect(switches).toHaveLength(1);
    expect(switches[0]!.Item).toBe("Network Switch");
    expect(switches[0]!.Qty).toBe("2");
  });
});
