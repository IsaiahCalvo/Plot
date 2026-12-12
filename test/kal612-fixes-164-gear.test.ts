import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 set 10 fixes 164, item 7: closet gear the owner furnishes and you install. Job 03's head end (E504) has a
 * "PoE switch (ASD furnished, contractor installs)", and `gear set --by` took only others or edc, so the switch could be
 * neither shown nor labored that way.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} was taken`);
  return reply.error;
}

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f164-gear-"));
});

afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

const box = async (job: string, kind: string) => (await ok("gear", "list", job, "MDF")).closets[0].boxes.find((one: any) => one.kind === kind);
const bomWords = async (job: string) => JSON.stringify((await ok("schedule", "show", job, "bom")).groups);
const switchLine = async (job: string) => (await ok("labor", "show", job)).lines.find((line: any) => line.rate === "ipro.switch");

describe("closet gear the owner furnishes and you install", () => {
  it("lists the switch unbought, in words that name no company, and still counts its install", async () => {
    await ok("job", "new", "Ofci", "--name", "Ofci");
    for (const x of [4, 8, 12]) await ok("device", "add", "Ofci", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", `${x},5`);
    await ok("closet", "add", "Ofci", "--floor", "1", "--room", "101");
    await ok("closet", "spot", "Ofci", "MDF", "--sheet", "B01", "--at", "20,8");
    const sw = await box("Ofci", "networkSwitch");
    // The closet's switch is the owner's network until the recorder has a model; make it yours first, as a camera job's is.
    await ok("gear", "set", "Ofci", "MDF", sw.tag, "--by", "edc");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect((await box("Ofci", "networkSwitch")).by).toBe("contractor");
    const before = await switchLine("Ofci");
    expect(before?.qty).toBe(1);

    await ok("gear", "set", "Ofci", "MDF", sw.tag, "--by", "owner");
    expect((await box("Ofci", "networkSwitch")).by).toBe("owner");
    const words = await bomWords("Ofci");
    expect(words).toMatch(/\(owner furnished, contractor installs\)/);
    expect(words).not.toMatch(/EDC installs/);
    expect((await switchLine("Ofci"))?.qty).toBe(1);
    expect((await ok("labor", "show", "Ofci")).notes.join(" ")).toMatch(new RegExp(`The owner furnishes ${sw.tag} and you install it`));
    expect(JSON.stringify(await ok("override", "list", "Ofci"))).toMatch(new RegExp(`Owner furnished, you install: ${sw.tag} in MDF`));

    // Asked again, it says so and changes nothing.
    const again = await ok("gear", "set", "Ofci", "MDF", sw.tag, "--by", "owner");
    expect(again.changed).toBe(false);
    expect(again.note).toMatch(/already furnished by the owner, for you to install/);
  });

  it("by others drops the install; edc buys it again; a wrong word is refused", async () => {
    const sw = await box("Ofci", "networkSwitch");
    await ok("gear", "set", "Ofci", "MDF", sw.tag, "--by", "others");
    expect((await box("Ofci", "networkSwitch")).by).toBe("others");
    expect(await switchLine("Ofci")).toBeUndefined();
    expect(await bomWords("Ofci")).not.toMatch(/owner furnished/);

    await ok("gear", "set", "Ofci", "MDF", sw.tag, "--by", "edc");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect((await box("Ofci", "networkSwitch")).by).toBe("contractor");
    expect((await switchLine("Ofci"))?.qty).toBe(1);
    expect(await refused("gear", "set", "Ofci", "MDF", sw.tag, "--by", "nobody")).toMatch(/--by is others, owner, contractor or plot/); // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
  });
});
