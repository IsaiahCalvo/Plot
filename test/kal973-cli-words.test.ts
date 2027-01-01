import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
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

describe("act checks the action's own fields", () => {
  it("names a field that is left out or that it does not take, and writes nothing", async () => {
    const before = cli.revision();
    const act = async (action: object) => (await cli.fails("act", JOB, "--action", JSON.stringify(action))).error;
    expect(await act({ type: "renameProject" })).toContain("The action renameProject needs name.");
    expect(await act({ type: "setSeparateSites" })).toContain("needs on");
    expect(await act({ type: "addSheetRevision", sheet: "B01" })).toContain("does not take sheet");
    expect(cli.revision()).toBe(before);
    expect(await cli.ok("act", JOB, "--action", '{"type":"setSeparateSites","on":true}')).toMatchObject({ changed: true });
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

describe("help (issue 811) and a command Plot does not have (issue 779)", () => {
  it("--json is no topic, and every topic word counts", async () => {
    const all = await runCommand(cli.root(), ["help"]);
    expect(await runCommand(cli.root(), ["help", "--json"])).toEqual(all);
    const one = (await cli.ok("help", "job", "check")) as string;
    expect(one).toContain("plot job check <job>");
    expect(one).not.toContain("plot job new");
    expect(await runCommand(cli.root(), ["job", "check", "--help", "--json"])).toEqual(await runCommand(cli.root(), ["job", "check", "--help"]));
  });

  it("names the commands that hold the word", async () => {
    expect((await cli.fails("help", "zzz")).error).toBe('Plot has no command "zzz". Run plot help.');
    expect((await cli.fails("photo", "add", JOB)).error).toContain("device photo");
  });
});

describe("a check says what it found beside ok (issue 911)", () => {
  it("passed follows the check's own ok or pass; a write has none", async () => {
    const reply = await runCommand(cli.root(), ["job", "check", JOB]);
    expect(reply).toMatchObject({ ok: true, passed: false, result: { ok: false } });
    expect(await runCommand(cli.root(), ["check", JOB])).toMatchObject({ ok: true, passed: true, result: { pass: true } });
    expect(await runCommand(cli.root(), ["jobs"])).not.toHaveProperty("passed");
  });
});

describe("schedule camera is the camera grid for Excel and typing (issue 910)", () => {
  it("exports, sets and imports", async () => {
    const out = path.join(cli.root(), "cam.xlsx");
    expect(await cli.ok("schedule", "export", JOB, "camera", "--out", out)).toMatchObject({ rows: 2 });
    expect(existsSync(out)).toBe(true);
    await cli.ok("schedule", "set", JOB, "camera", "--row", "C-1-01", "--col", "Location", "--value", "Lobby");
    expect((await locations())[0]).toBe("Lobby");
  });
});
