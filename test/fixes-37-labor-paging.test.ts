import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 37, item 16 (blind test 2 job 08, OWNCS): analog speakers on Nyquist amplifiers were charged the
 * Nyquist device rate (C4000!E51 counts station bridges, mixers, I/O and amps, not speakers), their wire runs sat
 * under No rate, and turning on only the LENS calculator gave 0 hours. EDC priced OWNCS's analog speakers in its
 * LENS PAGING 1.6 tool, so they take its speaker rows by mount, under whichever paging calculator is on.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "9,8", "--at", "10,8");
  await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "12,8");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; devices: string[]; calculator: string };
type Miss = { item: string; devices: string[] };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("analog speakers in a Nyquist job", () => {
  it("take the LENS speaker rows, not the Nyquist device rate", async () => {
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["lens.ceiling"]).toMatchObject({ qty: 3, hours: 3 });
    expect(by["lens.horn"]?.qty).toBe(1);
    expect(by["nq.device"]?.devices ?? []).not.toEqual(expect.arrayContaining(["SPK-1-01"]));
    expect(by["nq.device"]?.devices).toEqual(expect.arrayContaining(["AMP-1-01"]));
    expect(by["nq.controller"]?.devices).toEqual(expect.arrayContaining(["PA-1-01"]));
    // Speaker wire runs are in the speakers' hours, never a hole under No rate.
    expect(result.noRate.some((row: Miss) => /speaker wire/i.test(row.item))).toBe(false);
  });

  it("still counts the speakers with only the LENS calculator on", async () => {
    await ok("labor", "calculators", JOB, "--use", "lens");
    const result = await ok("labor", "show", JOB);
    const by = lines(result);
    expect(by["lens.ceiling"]).toMatchObject({ qty: 3, calculator: "lens" });
    expect(result.hours).toBeGreaterThan(0);
    // The Nyquist head end waits for its own calculator.
    expect(result.noRate.some((row: Miss) => row.devices.includes("PA-1-01"))).toBe(true);
  });

  it("counts the speakers under the Nyquist calculator when LENS is off", async () => {
    await ok("labor", "calculators", JOB, "--use", "nyquist");
    const by = lines(await ok("labor", "show", JOB));
    expect(by["lens.ceiling"]).toMatchObject({ qty: 3, calculator: "nyquist" });
    expect(by["nq.controller"]?.devices).toEqual(expect.arrayContaining(["PA-1-01"]));
  });
});
