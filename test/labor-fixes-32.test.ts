import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * Labor gaps from blind test set 2 round 2 (KAL-612 fixes 32): Beaufort's intercom doors with no panel lost every row
 * but the reader's; a strike typed with --lockModel counted as by others; the export went to the shell's folder; two
 * schools' IC-1-01 summed into one row; an indoor S4556L took the outdoor rate; amplifiers counted as controllers.
 */

const { ok, root } = useJob(async (cli) => {
  // Two schools, each its own Building with one IDF and one TD53 door on A39, as Beaufort is.
  await cli.ok("sheet", "floor", JOB, "B02", "--floor", "1");
  await cli.ok("sheet", "building", JOB, "B01", "--building", "North School");
  await cli.ok("sheet", "building", JOB, "B02", "--building", "South School");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "North School");
  await cli.ok("closet", "add", JOB, "--floor", "1", "--building", "South School");
  await cli.ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", JOB, "--block", "IC", "--sheet", "B02", "--at", "5,5");
  await cli.ok("device", "set", JOB, "North School/IC-1-01", "South School/IC-1-01", "--typical", "library:A39", "--location", "Exterior door");
  await cli.ok("device", "set", JOB, "North School/IC-1-01", "--lockModel", "HES 9500-630");
  // An outdoor-rated i-PRO dome hung in a store's room, and a Nyquist head end with an amplifier standing beside it.
  await cli.ok("device", "add", JOB, "--block", "i-PRO WV-S4556L", "--sheet", "B01", "--at", "10,10", "--location", "Retail Area");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3", "--at", "4,4");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; devices: string[] };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));
const NORTH = "North School/IC-1-01";
const SOUTH = "South School/IC-1-01";

describe("labor on intercom doors with no panel in the job", () => {
  it("counts every row of each door, and the closet it homes to, as Beaufort's calculators do", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.door.new"]).toMatchObject({ qty: 2, devices: [NORTH, SOUTH] });
    expect(by["ac.side.exterior"]?.qty).toBe(2);
    expect(by["ac.wire.new"]?.qty).toBe(2);
    expect(by["ac.system.existing"]).toMatchObject({ qty: 2, hours: 0.5 });
    // Beaufort's C25 counts one AC closet a school though neither holds a controller.
    expect(by["ac.closet"]).toMatchObject({ qty: 2, hours: 3.5 });
    expect(by["ac.setup.verkada.door"]?.qty).toBe(2);
  });

  it("gives a strike bought with --lockModel its rim strike hours; the door with the Typical's strike by others gets none", async () => {
    const result = await ok("labor", "show", JOB);
    expect(lines(result)["ac.lock.rim"]).toMatchObject({ qty: 1, hours: 2, devices: [NORTH] });
    expect(result.notes.join(" ")).toMatch(/lock is by others, so it adds no hours: South School\/IC-1-01\./);
  });

  it("names a tag two Buildings share with its Building in By Device, one row each", async () => {
    const { byDevice } = await ok("labor", "show", JOB, "--devices");
    const rows = byDevice.filter((row: { device: string }) => /IC-1-01/.test(row.device));
    expect(rows.map((row: { device: string }) => row.device)).toEqual([NORTH, SOUTH]);
    // North's door takes its strike's 2 hours on top of South's.
    expect(rows[0].hours - rows[1].hours).toBeCloseTo(2, 2);
  });
});

describe("labor on cameras and paging", () => {
  it("charges an outdoor-rated camera in a room at the indoor rate, as the Camera Schedule prints it", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ipro.indoor"]).toMatchObject({ qty: 1, hours: 1, devices: ["C-1-01"] });
    expect(by["ipro.outdoor"]).toBeUndefined();
  });

  it("counts an amplifier as a Nyquist device, and only the PA head end as the system controller", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["nq.controller"]).toMatchObject({ qty: 1, devices: ["PA-1-01"] });
    expect(by["nq.training"]).toMatchObject({ qty: 1, devices: ["PA-1-01"] });
    expect(by["nq.device"]?.devices).toEqual(expect.arrayContaining(["AMP-1-01", "AMP-1-02"]));
  });
});

describe("labor export", () => {
  it("writes beside the job's PLT when no --out is given", async () => {
    const reply = await ok("labor", "export", JOB);
    const folder = path.dirname(path.join(root(), FILE));
    expect(path.dirname(reply.file)).toBe(folder);
    expect(path.basename(reply.file)).toBe("Maple Street School Labor Estimate.xlsx");
    expect(existsSync(reply.file)).toBe(true);
  });
});
