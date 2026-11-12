import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** `plot device cable-port`: the second jack of a two-jack outlet takes a port of its own (Rahway Franklin, DO-1-09). */

const { ok, fails } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--cable", "2xA1");
  await cli.ok("device", "set", JOB, "C-1-01", "--switch", "SW-MDF", "--switchPort", "13");
});

const tos = async (): Promise<string[]> => {
  const table = await ok("schedule", "show", JOB, "cable");
  return JSON.stringify(table).match(/SW-MDF port \d+|"To":"[^"]*"/g) ?? [];
};

describe("plot device cable-port", () => {
  it("--switchPort moved the first cable only; cable-port lands the second", async () => {
    expect((await fails("device", "cable-port", JOB, "C-1-01", "14")).error).toMatch(/has 2 such cables.*--n 1 or --n 2/);
    await ok("device", "cable-port", JOB, "C-1-01", "14", "--n", "2");
    const text = (await tos()).join(" ");
    expect(text).toContain("SW-MDF port 13");
    expect(text).toContain("SW-MDF port 14");
  });

  it("refuses words that are no port, and a switch the job does not have", async () => {
    expect((await fails("device", "cable-port", JOB, "C-1-01", "soon", "--n", "2")).error).toMatch(/is not a switch port/);
    expect((await fails("device", "cable-port", JOB, "C-1-01", "15", "--n", "2", "--switch", "SW-9")).error).toMatch(/No switch is named "SW-9"/);
  });

  it("none takes the cable off its port", async () => {
    await ok("device", "cable-port", JOB, "C-1-01", "none", "--n", "2");
    expect((await tos()).join(" ")).not.toContain("SW-MDF port 14");
  });

  it("clearing the Device's switch frees every jack, not the first alone", async () => {
    await ok("device", "cable-port", JOB, "C-1-01", "14", "--n", "2");
    await ok("device", "set", JOB, "C-1-01", "--switch", "", "--switchPort", "");
    expect((await tos()).join(" ")).not.toMatch(/SW-MDF port 1[34]/);
  });
});
