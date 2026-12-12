import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand, type CommandReply } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { drawingList } from "../src/document/front-data.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { GEAR, RACK_BY_CHOICE, rackChoiceOfModel } from "../src/document/wall-fields/catalog.ts";

/**
 * KAL-612 fixes 182 (blind test set 11 job 02, Worcester's four schools, round 3). Answer: the district's parts list,
 * bid pages 60 and 61, and the cage and visor rules, bid pages 66 and 67.
 * - Bug B1 and gap G3: --wireGuard yes on a strobe speaker said ok and bought nothing. Now an Axis D4200-VE buys American
 *   Time's G2002 cage and a C1710 the G2018, and a Device Plot has no guard for is refused in plain words.
 * - Gap G7: an outdoor D4200-VE buys Axis's TD4802-E weathershield (Axis's D4200-VE and TD4802-E pages).
 * - Gap G5: two closets that each hold a second switch named SW-2 added their loads into one switch; and on a job the
 *   owner furnishes, a switch whose model only Plot picked failed PoE, which nobody on the job could fix.
 * - Gap G6: --rack 16 was refused; Middle Atlantic's EWR comes in 8, 10, 12 and 16 spaces.
 */

const OWN = "Owner Job";
const OURS = "Our Job";
const POE = "Two Closets";
const POE_OWNER = "Two Closets Owner";

async function axisJob(c: { ok: (...argv: string[]) => Promise<unknown> }, job: string, owner: boolean): Promise<void> {
  await c.ok("job", "new", job, "--name", `${job} Middle School`);
  await c.ok("sheet", "building", job, "B01", "--building", "Main Building");
  await c.ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  if (owner) await c.ok("job", "furnish", job, "owner");
  for (const [name, figure, typical] of [["DS", "speaker", "V42"], ["SPS", "strobe", "V44"], ["SPX", "strobe", "V44"]]) await c.ok("block", "add", job, "--name", name!, "--figure", figure!, "--prefix", name!, "--category", "Paging", "--typical", typical!);
  await c.ok("device", "add", job, "--block", "DS", "--sheet", "B01", "--at", "3,3", "--zone", "1", "--location", "Gymnasium 120");
  await c.ok("device", "add", job, "--block", "SPS", "--sheet", "B01", "--at", "5,3", "--at", "6,3", "--zone", "1", "--location", "Gymnasium 120");
  await c.ok("device", "add", job, "--block", "SPX", "--sheet", "B01", "--at", "9,1", "--at", "9,2", "--zone", "2", "--location", "Exterior, north of Room 101");
  await c.ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "4,6", "--location", "Classroom 101");
}

/** Two closets on two floors, 50 and 60 strobe speakers: each closet's rack draws a second switch, SW-2. */
async function poeJob(c: { ok: (...argv: string[]) => Promise<unknown> }, job: string, owner: boolean): Promise<void> {
  await c.ok("job", "new", job, "--name", `${job} School`);
  await c.ok("sheet", "add", job, "--section", "B", "--name", "Second Floor", "--floor", "2");
  await c.ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await c.ok("closet", "add", job, "--floor", "2", "--name", "IDF 1");
  if (owner) await c.ok("job", "furnish", job, "owner");
  await c.ok("block", "add", job, "--name", "SPS", "--figure", "strobe", "--prefix", "SPS", "--category", "Paging", "--typical", "V44");
  const spots = (n: number) => Array.from({ length: n }, (_, i) => ["--at", `${2 + (i % 10)},${2 + Math.floor(i / 10)}`]).flat();
  await c.ok("device", "add", job, "--block", "SPS", "--sheet", "B01", ...spots(50), "--zone", "1", "--location", "Corridor 100");
  await c.ok("device", "add", job, "--block", "SPS", "--sheet", "B02", ...spots(60), "--zone", "1", "--location", "Corridor 200");
  await c.ok("closet", "land-all", job);
}

// One jobs root for the file, built once: the tests run in order on it (four jobs take longer than a 10 s hook).
let dir = "";
const root = () => dir;
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(dir, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<Extract<CommandReply, { ok: false }>> {
  const reply = await runCommand(dir, argv);
  expect(reply.ok).toBe(false);
  return reply as Extract<CommandReply, { ok: false }>;
}

beforeAll(async () => {
  setNightlyForRun(true);
  dir = mkdtempSync(path.join(tmpdir(), "plot-f182-"));
  const c = { ok };
  await axisJob(c, OWN, true);
  await axisJob(c, OURS, false);
  await poeJob(c, POE, false);
  await poeJob(c, POE_OWNER, true);
}, 600_000);
afterAll(() => {
  setNightlyForRun(null);
  rmSync(dir, { recursive: true, force: true });
});


type Rows = { groups: { heading: string; rows: { cells: Record<string, string> }[] }[] };
const bomOf = async (job: string) => ((await ok("schedule", "show", job, "bom")) as Rows).groups.flatMap((group) => group.rows.map((row) => row.cells));
const rowOf = async (job: string, part: string) => (await bomOf(job)).filter((row) => row["Part Number"] === part);

describe("fixes 182: wire guards on Axis speakers (B1, G3)", { timeout: 300_000 }, () => {
  it("buys American Time's cage for each guarded strobe speaker and display speaker, owner furnished on an install-only job", async () => {
    expect(await rowOf(OWN, "G2002")).toEqual([]);
    await ok("device", "set", OWN, "SPS-1-01", "SPS-1-02", "--wireGuard", "yes");
    await ok("device", "set", OWN, "DS-1-01", "--wireGuard", "yes");
    const strobe = await rowOf(OWN, "G2002");
    expect(strobe).toHaveLength(1);
    expect(strobe[0]).toMatchObject({ Manufacturer: "American Time", Qty: "2" });
    expect(strobe[0]!["Description"]).toMatch(/Wire Guard.*Strobe Speaker \(owner furnished, install only\)$/);
    expect((await rowOf(OWN, "G2018"))[0]).toMatchObject({ Manufacturer: "American Time", Qty: "1" });
    // Taking the flag off takes the cage off.
    await ok("device", "set", OWN, "DS-1-01", "--wireGuard", "");
    expect(await rowOf(OWN, "G2018")).toEqual([]);
  });

  it("buys the cage itself where the contractor furnishes the speakers", async () => {
    await ok("device", "set", OURS, "SPS-1-01", "--wireGuard", "yes");
    const strobe = await rowOf(OURS, "G2002");
    expect(strobe[0]).toMatchObject({ Manufacturer: "American Time", Qty: "1" });
    expect(strobe[0]!["Description"]).not.toMatch(/owner furnished/);
  });

  it("refuses --wireGuard yes on a Device Plot has no guard for, and changes nothing", async () => {
    const reply = await fails("device", "set", OWN, "SPK-1-01", "--wireGuard", "yes");
    expect(reply.error).toMatch(/^Plot has no wire guard for SPK-1-01\. --wireGuard fits an alarm motion sensor or glass break, and the Axis D4200-VE strobe speaker and C1710 display speaker\./);
    const list = (await ok("device", "list", OWN, "--block", "SPK")) as unknown;
    expect(JSON.stringify(list)).not.toMatch(/"wireGuard":"Yes"/);
    // Blank still clears it on any Device.
    await ok("device", "set", OWN, "SPK-1-01", "--wireGuard", "");
  });
});

describe("fixes 182: the weathershield on an outdoor strobe speaker (G7)", { timeout: 300_000 }, () => {
  it("buys one TD4802-E for each D4200-VE hung outside, none inside", async () => {
    const owner = await rowOf(OWN, "TD4802-E");
    expect(owner).toHaveLength(1);
    expect(owner[0]).toMatchObject({ Manufacturer: "Axis", Qty: "2" });
    expect(owner[0]!["Description"]).toMatch(/^Weathershield for an Outdoor Network Strobe Speaker \(03007-001\) \(owner furnished, install only\)$/);
    const ours = await rowOf(OURS, "TD4802-E");
    expect(ours[0]).toMatchObject({ Manufacturer: "Axis", Qty: "2" });
    // Moved inside, it takes none.
    await ok("device", "set", OURS, "SPX-1-01", "SPX-1-02", "--location", "Corridor 100");
    expect(await rowOf(OURS, "TD4802-E")).toEqual([]);
  });
});

describe("fixes 182: the 16U wall rack (G6)", { timeout: 300_000 }, () => {
  it("takes --rack 16 and buys Middle Atlantic's EWR-16, 22 in deep when the gear is deep", async () => {
    await ok("closet", "wall", OURS, "MDF", "--rack", "16U");
    expect(((await ok("closet", "list", OURS)).closets as { name: string; rack: string }[]).find((c) => c.name === "MDF")!.rack).toBe("16");
    const boxes = ((await ok("gear", "list", OURS, "MDF")).closets as { boxes: { slot: string; model: string }[] }[])[0]!.boxes;
    expect(boxes.find((b) => b.slot === "rack")!.model).toBe("EWR-16-17SD");
    expect(RACK_BY_CHOICE["16"]).toMatchObject({ partNumber: "EWR-16-17SD", units: 16, size: { h: 35 } });
    expect(GEAR.RACK16D).toMatchObject({ partNumber: "EWR-16-22SD", units: 16 });
    expect(rackChoiceOfModel("EWR-16-17SD")).toBe("16");
    // A size no maker line of Plot's holds is still refused, and the reply names the 16U.
    const reply = await fails("closet", "wall", OURS, "MDF", "--rack", "24");
    expect(reply.error).toMatch(/Plot also takes 10 and 16, the 10U and 16U wall racks\./);
  });
});

type Checked = { checks: { issue: { failing?: string[]; noted?: string[] } } };
const poeLines = async (job: string) => {
  const issue = ((await ok("job", "check", job)) as Checked).checks.issue;
  const pick = (lines: string[] | undefined) => (lines ?? []).filter((line) => /^PoE[^:]*: Switch SW-2\b/.test(line));
  return { failing: pick(issue.failing), noted: pick(issue.noted) };
};

describe("fixes 182: a second switch in each of two closets (G5)", { timeout: 300_000 }, () => {
  it("checks each closet's SW-2 on its own load, named by its closet", async () => {
    const { failing, noted } = await poeLines(POE);
    const all = [...failing, ...noted].join("\n");
    // 50 drops in the MDF leave 2 on its SW-2 (51 W on a 124 W 8-port: no line); 60 in IDF 1 leave 12 (306 W on 370 W).
    expect(all).not.toMatch(/SW-2 in MDF/);
    expect(all).not.toMatch(/14 more|SPS-1-49/);
    expect(failing).toEqual([expect.stringMatching(/^PoE: Switch SW-2 in IDF 1 feeds 306 W of PoE to SPS-2-49, SPS-2-50, SPS-2-51, SPS-2-52 and 8 more; its budget is 370 W \(JL677A\)\. Keep it at 80% or less\.$/)]);
  });

  it("asks the owner's IT, and fails nothing, for a switch the owner furnishes whose model only Plot picked", async () => {
    const { failing, noted } = await poeLines(POE_OWNER);
    expect(failing).toEqual([]);
    expect(noted).toEqual([expect.stringMatching(/^PoE: Switch SW-2 in IDF 1 is the owner's, and Plot does not know its PoE budget\. It feeds 306 W/)]);
    const rfis = JSON.stringify((drawingList(openJob(root(), POE_OWNER).document).rfis ?? []).map((rfi) => rfi.description));
    expect(rfis).toMatch(/Owner's IT: confirm the PoE budget of switch SW-2 in IDF 1/);
    // A model he types is his: Plot checks it as typed again.
    await ok("gear", "set", POE_OWNER, "IDF 1", "SW-2", "--model", "JL681A");
    expect((await poeLines(POE_OWNER)).failing).toEqual([expect.stringMatching(/^PoE \(must fix\): Switch SW-2 in IDF 1 feeds 306 W of PoE .* its budget is 124 W \(JL681A\)\. Move Blocks to another switch\./)]);
  });
});
