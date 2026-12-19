// KAL-612 fixes 149: blind test set 9 round 2, item 149 (job 04 Anchorage support sites; job 02 Baxter ES item 6):
// sites, radios and alternates.
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { addedLines } from "../src/document/labor/alternates.ts";
import type { LaborLine } from "../src/document/labor/estimate.ts";

type Cells = Record<string, string>;
type Group = { heading: string; rows: { devices?: string[]; cells: Cells }[] };
const rowsOf = (table: { groups: Group[] }) => table.groups.flatMap((group) => group.rows.map((row) => row.cells));
const CAMERA = ["block", "add", JOB, "--name", "Axis P3247-LVE", "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", "N53"];

describe("item 1: a gate radio whose mate is sent to a closet by hand (job 04 round 2 bug 1)", () => {
  // TR1 and TR3 drawn on B01; the radios and the gate camera on a site plan (B03) where no closet is drawn, as job 04's B01.
  const cli = useJob(async ({ ok }) => {
    await ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1", "--room", "101");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR3", "--room", "103", "--backbone", "new");
    await ok("closet", "spot", JOB, "TR1", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "spot", JOB, "TR3", "--sheet", "B01", "--at", "20,3");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Site", "--floor", "1");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B03", "--at", "5,5", "--closet", "TR3", "--location", "East wall");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B03", "--at", "28,5", "--location", "Northeast gate");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "29,6", "--typical", "N1");
    await ok("device", "range", JOB, "PTP-1-01", "--aim", "PTP-1-02");
    await ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
  });
  const rowOf = async (tag: string): Promise<Cells> => rowsOf(await cli.ok("schedule", "show", JOB, "cable")).find((row) => row.From === tag)!;

  for (const closet of [undefined, "none", "floor"]) {
    it(`takes the gate radio as the far end${closet ? ` (--closet ${closet})` : ""}, on the riser and the Cable Schedule`, async () => {
      if (closet) await cli.ok("device", "set", JOB, "PTP-1-02", "--closet", closet);
      expect((await rowOf("PTP-1-02")).To).toBe("PoE Adapter at the Radio");
      expect((await rowOf("PTP-1-02")).Length).toMatch(/ft$/);
      expect((await rowOf("PTP-1-01"))["Termination Location"]).toContain("TR3");
      expect((await rowOf("C-1-01")).To).toContain("PTP-1-02");
      const riser = await cli.ok("riser", "show", JOB);
      const camera = riser.groups.find((group: { devices: string[] }) => group.devices.includes("C-1-01"));
      expect(camera.closet).toBe("TR3");
      expect(camera.label).toContain("Wireless Link PTP-1-02 to PTP-1-01");
      await cli.ok("closet", "land-all", JOB);
      const check = JSON.stringify(await cli.ok("job", "check", JOB));
      expect(check).not.toContain("Wrong closet");
      expect(check).not.toContain("PTP-1-02's cable");
    });
  }

  it("raises no Wrong closet for the gate camera after the gate radio was tried in the closet and taken out", async () => {
    await cli.ok("device", "set", JOB, "PTP-1-02", "--closet", "TR3");
    await cli.ok("device", "set", JOB, "C-1-01", "--switch", "PTP-1-02");
    await cli.ok("device", "set", JOB, "PTP-1-02", "--closet", "none");
    expect(JSON.stringify(await cli.ok("job", "check", JOB))).not.toContain("Wrong closet");
  });

  it("leaves both radios near ends when both are sent to closets by hand", async () => {
    await cli.ok("device", "set", JOB, "PTP-1-02", "--closet", "TR1");
    expect((await rowOf("PTP-1-02"))["Termination Location"]).toContain("TR1");
  });
});

describe("item 1: a radio aimed at one in an outdoor box stays a near end", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1", "--room", "101");
    await ok("closet", "spot", JOB, "TR1", "--sheet", "B01", "--at", "3,3");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "GATE", "--kind", "outdoor", "--backbone", "none");
    await ok("closet", "spot", JOB, "GATE", "--sheet", "B01", "--at", "31,17");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "30,16", "--closet", "GATE");
    await ok("device", "add", JOB, "--block", "PTP", "--sheet", "B01", "--at", "5,5");
    await ok("device", "range", JOB, "PTP-1-02", "--aim", "PTP-1-01");
  });

  it("runs the building radio home to its closet", async () => {
    const row = rowsOf(await cli.ok("schedule", "show", JOB, "cable")).find((one) => one.From === "PTP-1-02")!;
    expect(row["Termination Location"]).toContain("TR1");
  });
});

describe("items 2 and 3: an add alternate (job 04 round 2 bugs 2 and 3)", () => {
  /** TR1 and TR2 (a new backbone) on floor 1, five Axis cameras; C-1-04 and C-1-05 go in Add Alternate 1. */
  const altJob = useJob(async ({ ok }) => {
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR1");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "TR2", "--backbone", "new");
    await ok(...CAMERA);
    for (const at of ["2,2", "3,3", "30,20", "31,20", "32,20"]) await ok("device", "add", JOB, "--block", "Axis P3247-LVE", "--sheet", "B01", "--at", at);
    await ok("device", "set", JOB, "C-1-01", "C-1-02", "--closet", "TR1");
    await ok("device", "set", JOB, "C-1-03", "C-1-04", "C-1-05", "--closet", "TR2");
    await ok("riser", "backbone", "edit", JOB, "--from", "TR2", "--cables", "N3");
  });
  beforeAll(() => void setNightlyForRun(true));
  afterAll(() => void setNightlyForRun(null));
  const groupOf = (bom: { groups: Group[] }, heading: string) => bom.groups.find((group) => group.heading === heading);

  it("item 2: lists only the alternate's own runs under its Cable, never the backbone", async () => {
    await altJob.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    const bom = await altJob.ok("schedule", "show", JOB, "bom");
    const items = (heading: string) => (groupOf(bom, heading)?.rows ?? []).map((row) => row.cells.Item);
    expect(items("Cables")).toContain("N3");
    expect(items("Add Alternate 1 Cable")).not.toContain("N3");
    expect(groupOf(bom, "Add Alternate 1 Cable")!.rows.find((row) => row.cells.Qty === "2")).toBeTruthy();
  });

  it("item 3: marks each Device schedule row with its bid, only on a job with an alternate", async () => {
    expect((await altJob.ok("schedule", "show", JOB, "camera")).columns).not.toContain("Bid");
    await altJob.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    const camera = await altJob.ok("schedule", "show", JOB, "camera");
    expect(camera.columns.at(-1)).toBe("Bid");
    const bid = Object.fromEntries(rowsOf(camera).map((row) => [row["Block Name"], row.Bid]));
    expect(bid["C-1-04"]).toBe("Add Alternate 1");
    expect(bid["C-1-01"]).toBe("Base Bid");
  });

  it("item 3: prices the alternate's labor on its own lines, apart from the base bid", async () => {
    const before = await altJob.ok("labor", "show", JOB);
    expect(before.alternates).toBeUndefined();
    await altJob.ok("device", "set", JOB, "C-1-04", "C-1-05", "--alternate", "1");
    const after = await altJob.ok("labor", "show", JOB);
    expect(after.alternates).toHaveLength(1);
    const alternate = after.alternates[0];
    expect(alternate.name).toBe("Add Alternate 1");
    expect(alternate.hours).toBeGreaterThan(0);
    expect(after.hours + alternate.hours).toBeCloseTo(before.hours, 1);
    for (const line of alternate.lines) for (const device of line.devices) expect(["C-1-04", "C-1-05"]).toContain(device);
    expect(after.notes.join(" ")).toContain("base bid");
  });

  it("item 3: counts what an alternate adds over the base, line by line", () => {
    const line = (rate: string, qty: number, devices: string[]): LaborLine => ({ system: "Video", task: rate, per: "each", qty, hoursEach: 1, hours: qty, dollarsPerHour: 100, dollarsEach: null, dollars: qty * 100, devices, rate, source: "", calculator: "video", crew: null });
    const added = addedLines([line("cam", 3, ["C-1-01", "C-1-02", "C-1-03"]), line("setup", 1, [])], [line("cam", 5, ["C-1-01", "C-1-02", "C-1-03", "C-1-04", "C-1-05"]), line("setup", 1, []), line("lift", 1, [])]);
    expect(added.map((one) => [one.rate, one.qty, one.hours, one.dollars, one.devices])).toEqual([["cam", 2, 2, 200, ["C-1-04", "C-1-05"]], ["lift", 1, 1, 100, []]]);
  });
});

describe("items 4, 5 and 6: sites, removed cameras and old head-end gear", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("sheet", "building", JOB, "B01", "--building", "North");
    await ok("sheet", "building", JOB, "B02", "--building", "North");
    await ok("sheet", "add", JOB, "--section", "B", "--name", "South", "--floor", "1");
    await ok("sheet", "building", JOB, "B03", "--building", "South");
    await ok("sheet", "own-site", JOB, "B01");
    await ok("sheet", "own-site", JOB, "B03");
  });
  const titles = () =>
    Object.fromEntries(readPlot(path.join(cli.root(), FILE)).document.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan").map((sheet) => [sheet.id, sheet.titleBlock]));

  it("item 4: a site typed on one own-site plan reaches its building's other plans, not another building's", async () => {
    await cli.ok("sheet", "title", JOB, "B01", "--field", "site", "--value", "North School");
    await cli.ok("sheet", "title", JOB, "B01", "--field", "address", "--value", "1 North St");
    const by = titles();
    expect(by["B2"]!.site).toBe("North School");
    expect(by["B2"]!.address).toBe("1 North St");
    expect(by["B3"]!.site).not.toBe("North School");
    // Typed on the building's other plan, it comes back the same way.
    await cli.ok("sheet", "title", JOB, "B02", "--field", "address", "--value", "2 North St");
    expect(titles()["B1"]!.address).toBe("2 North St");
    expect(titles()["B3"]!.address).not.toBe("2 North St");
  });

  it("item 5: a camera marked Remove goes back to its old tag, and one with none keeps its tag", async () => {
    for (const at of ["2,2", "3,3", "4,4"]) await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", at);
    await cli.ok("device", "set", JOB, "C-1-02", "--oldTag", "CAM-7");
    await cli.ok("device", "status", JOB, "C-1-02", "C-1-03", "remove");
    const names = readPlot(path.join(cli.root(), FILE)).document.devices.map((device) => device.name);
    expect(names).toContain("CAM-7");
    expect(names).toContain("C-1-03");
    expect(names).not.toContain("C-1-02");
  });

  it("item 6: puts old gear that stands in a room, not a closet, on the Demolition List at that room", async () => {
    await cli.ok("demo", "add", JOB, "--room", "Main Office 101", "--sheet", "B01", "--description", "Intercom program rack");
    const row = rowsOf(await cli.ok("schedule", "show", JOB, "demo")).find((one) => one["Block Description"] === "Intercom program rack")!;
    expect(row.Location).toBe("Main Office 101");
    expect(row.Page).toBe("B01");
    expect(row.Work).toContain("from Main Office 101");
    expect((await cli.ok("demo", "list", JOB)).items[0].room).toBe("Main Office 101");
    expect((await cli.fails("demo", "add", JOB, "--description", "Old recorder")).error).toContain("--room");
  });
});
