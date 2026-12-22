import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openJob } from "../src/agent/session.ts";
import { deviceField } from "../src/document/device.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** KAL-973: what the command line does with words it can't use. */

const cli = useJob(async ({ ok }) => {
  await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "4,6", "--at", "6,6");
});
const tags = async () => ((await cli.ok("device", "list", JOB)) as { device: string }[]).map((d) => d.device);

const locations = async () => ((await openJob(cli.root(), JOB)).document.devices).map((d) => deviceField(d, "location"));

describe("a flag with no value and an extra word are refused, and nothing is written", () => {
  it.each([
    [["device", "set", JOB, "C-1-01", "--location"], "Give --location a value"],
    [["schedule", "export", JOB, "cable", "--out"], "Give --out a value"],
    [["schedule", "export", JOB, "cable", "--out", ""], "Give --out a value"],
    [["sheet", "delete", JOB, "B01", "B02"], 'does not take "B02"'],
    [["sheet", "floor", JOB, "B01", "2"], 'does not take "2"'],
    [["sheet", "floor", JOB, "B02"], "--floor"],
    [["sheet", "building", JOB, "B02"], "--building"],
    [["sheet", "scale", JOB, "B01", "--nts", "0"], "--nts takes on or off"],
    [["sheet", "north", JOB, "B01", "--deg", ""], "--deg takes a number"],
    [["paging", "group", JOB, "--zones", "1,2"], "--name"],
    [["act", JOB, "--action", "5"], "An action is JSON with a type"],
  ])("%j", async (argv, words) => {
    const before = cli.revision();
    expect((await cli.fails(...argv)).error).toContain(words);
    expect(cli.revision()).toBe(before);
  });

  it("a flag that takes a value takes it, and a name of many Devices still works", async () => {
    await cli.ok("device", "set", JOB, "C-1-01", "C-1-02", "--location", "Gym");
    expect(await locations()).toEqual(["Gym", "Gym"]);
    await cli.ok("sheet", "floor", JOB, "B02", "--floor", "3");
  });

  it("sheet own-site takes the word off", async () => {
    await cli.ok("sheet", "own-site", JOB, "B02", "on");
    const on = readFileSync(path.join(cli.root(), JOB, "Maple Street School.plt"), "utf8");
    await cli.ok("sheet", "own-site", JOB, "B02", "off");
    expect(readFileSync(path.join(cli.root(), JOB, "Maple Street School.plt"), "utf8")).not.toBe(on);
  });

  it("a file that is not there is said in plain words", async () => {
    expect((await cli.fails("schedule", "import", JOB, "cable", "--file", "nope.xlsx")).error).toMatch(/^There is no file .*nope\.xlsx\.$/);
    expect((await cli.fails("schedule", "import", JOB, "cable", "--file", cli.root())).error).toMatch(/is a folder\. Name a file\.$/);
  });
});

describe("device add --at with no --sheet (issue 800)", () => {
  it("is refused, and with neither the Device goes on the Schedule only", async () => {
    expect((await cli.fails("device", "add", JOB, "--block", "C", "--at", "4,6")).error).toContain("Give --sheet with --at");
    expect(await tags()).toHaveLength(2);
    await cli.ok("device", "add", JOB, "--block", "C");
    expect(await tags()).toHaveLength(3);
  });
});
