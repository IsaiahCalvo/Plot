import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { boardRows } from "../src/document/panel-layout/schedules.ts";
import { landsWords } from "../src/agent/commands-gear.ts";

/**
 * Blind test set 5 job 02 round 8, South River ES wireless locks (KAL-612 fixes 87):
 * /mnt/project-files/blind-test-5/02-south-river-school-locks/plot-result-8/gaps.md, the no-point bugs. `panel list`
 * names the empty AC12s already in the closet and gives the panel assign lines; the empty-controller finding names its
 * panel; G01 counts hubs as hubs; a hub chain never runs back past its closet when a split without that exists (EDC's
 * design p.1 closet boxes: "AC12 (1) GWE-13 -> 12 -> 11 -> 10", one corridor a chain); `gear list` says hubs.
 */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f87-"));
  setNightlyForRun(true);
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const reply = (...a: string[]): Promise<any> => runCommand(root, a) as Promise<any>;
const run = async (...a: string[]): Promise<any> => {
  const r = await reply(...a);
  if (!r.ok) throw new Error(`${a.join(" ")}: ${r.error}`);
  return r.result;
};

/** A plan at `scale` with closet IDF at (cx, 5), M18 hubs, and one AC12 beside it. */
async function closetJob(job: string, cx: number, scale = '1" = 40\'-0"'): Promise<void> {
  await run("job", "new", job, "--name", job);
  await run("sheet", "scale", job, "B01", "--scale", scale);
  await run("block", "typical", job, "GW", "--typical", "M18");
  await run("closet", "add", job, "--floor", "1", "--name", "IDF");
  await run("closet", "spot", job, "IDF", "--sheet", "B01", "--at", `${cx},5`);
  await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", `${cx + 0.2},5`, "--model", "AC12", "--location", "IDF");
}
const hub = (job: string, x: number, y = 5) => run("device", "add", job, "--block", "GW", "--sheet", "B01", "--at", `${x},${y}`, "--location", `Corridor by Rm ${x}`);
const moreAc12 = async (job: string, cx: number, n: number) => {
  for (let i = 1; i <= n; i += 1) await run("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", `${cx + 0.2},${5 + 0.4 * i}`, "--model", "AC12", "--location", "IDF");
};
const tags = (n: number) => Array.from({ length: n }, (_, i) => `GW-1-${String(i + 1).padStart(2, "0")}`);
const split = (findings: string[]) => findings.find((one) => /^Too many gateways/.test(one))!;

describe("panel list puts the split on the closet's empty controllers, with the lines to paste (items 1 and 2)", () => {
  it("names ACP-1-02 for the second group and gives its panel assign line; the empty one left says which it is", async () => {
    await closetJob("P", 17);
    for (const x of [4, 27, 5, 28, 6, 29, 7, 30]) await hub("P", x);
    await run("panel", "assign", "P", ...tags(8), "--panel", "ACP-1-01");
    await moreAc12("P", 17, 2);
    const { findings } = await run("panel", "list", "P");
    const text = split(findings);
    expect(text).not.toMatch(/a second controller|Add each controller/);
    const moved = /; put (.+?) on ACP-1-02\. Run plot panel assign "P" (.+?) --panel ACP-1-02\.$/.exec(text)!;
    expect(moved).not.toBeNull();
    expect(moved[2]!.split(" ").sort()).toEqual(moved[1]!.split(/, | and /).sort());
    // ACP-1-02 and ACP-1-03 have nothing yet: each finding names its own panel.
    const idle = (findings as string[]).filter((one) => /^Nothing lands on this AC12/.test(one));
    expect(idle.map((one) => /^Nothing lands on this AC12 \((ACP-1-0\d)\): /.exec(one)?.[1])).toEqual(["ACP-1-02", "ACP-1-03"]);
    await run("panel", "assign", "P", ...moved[2]!.split(" "), "--panel", "ACP-1-02");
    const after: string[] = (await run("panel", "list", "P")).findings;
    expect(after.some((one) => /^Too many gateways/.test(one))).toBe(false);
    expect(after.filter((one) => /^Nothing lands on this AC12/.test(one))).toEqual([expect.stringMatching(/^Nothing lands on this AC12 \(ACP-1-03\): /)]);
  }, 180_000);

  it("names the empty controller it has and asks for a new one for the group left over", async () => {
    await closetJob("Q", 17);
    for (const x of [3, 4, 5, 6, 26, 27, 28, 29, 15, 15.5, 16, 16.5]) await hub("Q", x);
    await run("panel", "assign", "Q", ...tags(12), "--panel", "ACP-1-01");
    await moreAc12("Q", 17, 1);
    const text = split((await run("panel", "list", "Q")).findings);
    expect(text).toMatch(/ on ACP-1-02; .+ on a new controller\. Run plot panel assign "Q" [^,]+ --panel ACP-1-02\. Add that controller in the same closet, then move its hubs with panel assign\.$/);
  }, 180_000);

  it("panel show gives the same lines for the job named", async () => {
    const { findings } = await run("panel", "show", "Q", "ACP-1-01");
    expect(split(findings)).toMatch(/Run plot panel assign "Q" /);
  }, 120_000);
});

/**
 * South River's MDF in small: a closet at x 17 on a corridor (y 5.2), three hubs east, one hub west before a fork at
 * x 12, four down the branch south from the fork, three on west past it. At 1" = 10'-0" every chain is in reach.
 */
async function forkJob(job: string): Promise<Record<string, string>> {
  await closetJob(job, 17, '1" = 10\'-0"');
  const spots: [string, number, number][] = [["E19", 19, 5], ["E21", 21, 5], ["E23", 23, 5], ["W14", 14, 5], ["S7", 12.2, 7], ["S9", 12.2, 9], ["S11", 12.2, 11], ["S13", 12.2, 13], ["W9", 9, 5], ["W6", 6, 5], ["W4", 4, 5]];
  const name: Record<string, string> = {};
  for (const [i, [key, x, y]] of spots.entries()) {
    await hub(job, x, y);
    name[key] = tags(i + 1)[i]!;
  }
  await run("pathway", "add", job, "--sheet", "B01", "--kind", "jHooks", "--points", "3,5.2 31,5.2");
  await run("pathway", "add", job, "--sheet", "B01", "--kind", "jHooks", "--points", "12,15 12,5.2");
  return name;
}
const groupsOf = (text: string): string[][] => {
  const words = /Keep (.+?) on ACP-1-01; put (.+?)\. /.exec(text)!;
  return [words[1]!, ...words[2]!.split("; ")].map((one) => one.replace(/ on (a|an|another|ACP)[ -].*$/, "").split(/, | and /).sort());
};

describe("a hub chain keeps to one side of its closet (item 4)", () => {
  it("splits the near west hub off the east chain and runs it with the hubs west past the fork", async () => {
    const n = await forkJob("F");
    await run("panel", "assign", "F", ...tags(11), "--panel", "ACP-1-01");
    const groups = groupsOf(split((await run("panel", "list", "F")).findings));
    const east = [n.E19!, n.E21!, n.E23!];
    for (const group of groups) expect(group.some((one) => east.includes(one)) && group.some((one) => !east.includes(one))).toBe(false);
    expect(groups).toContainEqual([n.W14!, n.W9!, n.W6!, n.W4!].sort());
    expect(groups).toContainEqual([n.S7!, n.S9!, n.S11!, n.S13!].sort());
  }, 240_000);

  it("job check offers the regroup when a chain runs back past its closet, and says which link does", async () => {
    const n = await forkJob("G");
    await moreAc12("G", 17, 2);
    await run("panel", "assign", "G", n.E19!, n.E21!, n.E23!, n.W14!, "--panel", "ACP-1-01");
    await run("panel", "assign", "G", n.S7!, n.S9!, n.S11!, n.S13!, "--panel", "ACP-1-02");
    await run("panel", "assign", "G", n.W9!, n.W6!, n.W4!, "--panel", "ACP-1-03");
    const hint: string = (await run("job", "check", "G")).checks.gatewayCloset?.hint ?? "";
    expect(hint).toMatch(/^Regroup the hubs in IDF by where they hang along the drawn route/);
    // ACP-1-01's bus takes W14 first (nearest), then turns back east past the closet to E19.
    expect(hint).toMatch(new RegExp(`Now ${n.E19}'s \\d+ ft link from ${n.W14} runs back past IDF, where ACP-1-01's chain starts\\.`));
    const commands = [...hint.matchAll(/plot panel assign "G" ([^,]+?) --panel (ACP-1-0\d)/g)];
    expect(commands.length).toBeGreaterThan(0);
    for (const one of commands) await run("panel", "assign", "G", ...one[1]!.split(" "), "--panel", one[2]!);
    expect((await run("job", "check", "G")).checks.gatewayCloset?.hint).toBeUndefined();
  }, 300_000);
});

describe("G01 counts hubs as hubs and their locks as doors (item 3)", () => {
  it("an AC12 with 2 hubs and 3 wireless locks reads 2 hubs, 3 wireless doors", async () => {
    await closetJob("B", 17);
    await hub("B", 10);
    await hub("B", 24);
    await run("device", "add", "B", "--block", "CR", "--sheet", "B01", "--at", "10,5.4", "--at", "10.4,5.4", "--at", "24,5.4", "--location", "Classroom 101");
    await run("device", "set", "B", "CR-1-01", "CR-1-02", "CR-1-03", "--typical", "library:C3");
    await run("device", "set", "B", "CR-1-01", "CR-1-02", "--panel", "GW-1-01");
    await run("device", "set", "B", "CR-1-03", "--panel", "GW-1-02");
    const builds = panelJob(openJob(root, "B").document as never).builds;
    const notes = boardRows(builds, () => "").map((row) => row.at(-1));
    expect(notes).toEqual(["2 hubs, 3 wireless doors"]);
  }, 180_000);
});

describe("gear list says hubs where every Device on a box is a hub (item 5)", () => {
  const lands = (n: number) => ({ lands: Array.from({ length: n }, (_, i) => ({ deviceId: `d${i}`, tag: `GW-1-0${i + 1}`, code: "L6", at: "" })) });
  it("4 hubs land on it; a mix stays Devices; three or fewer keep their tags", () => {
    const hubs = new Set(["d0", "d1", "d2", "d3"]);
    expect(landsWords(lands(4), hubs)).toBe("4 hubs land on it");
    expect(landsWords(lands(5), hubs)).toBe("5 Devices land on it");
    expect(landsWords(lands(2), hubs)).toBe("GW-1-01 and GW-1-02 land on it");
    expect(landsWords(lands(4))).toBe("4 Devices land on it");
  });
});
