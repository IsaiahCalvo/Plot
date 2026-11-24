import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * KAL-612 fixes 41, bugs (blind test 2 job 08, OWNCS paging, round 4 items 15 to 18):
 * - The analog backup set from `closet backup` is listed under No rate: no EDC calculator gives it hours (OWNCS, LENS
 *   tool row 130 prices it inside the install lump).
 * - A gooseneck mic (NQ-ZPMS-G2) on a hand-made PH Block takes one CAT 6 (A1), and job check fails one left with no cable.
 * - Backup rows on the parts list read System Paging, with their own Item words.
 * - A horn in the gym takes LENS's indoor horn row (LENSSPKR6 "Suitable for gyms, cafes"), not the outdoor one.
 * - Labor's CAT 6 runs and the parts list's A1 runs count the same cables.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--name", "MDF");
  await cli.ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "4,3", "--zone", "1 Classrooms, 2 Gym");
  await cli.ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "8,8", "--at", "9,8", "--zone", "1 Classrooms");
  await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "12,8", "--zone", "2 Gym", "--location", "Gym");
  await cli.ok("device", "add", JOB, "--block", "HRN", "--sheet", "B01", "--at", "12,9", "--zone", "2 Gym", "--location", "Exterior wall");
  await cli.ok("block", "add", JOB, "--name", "PH", "--figure", "deskStation", "--category", "Paging");
  await cli.ok("device", "add", JOB, "--block", "PH", "--sheet", "B01", "--at", "5,3", "--model", "NQ-ZPMS-G2");
  await cli.ok("closet", "backup", JOB, "MDF");
});

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Cells = Record<string, string>;
type Line = { rate: string; qty: number; devices: string[] };
type Miss = { system: string; item: string; qty: number; devices: string[]; why: string };
const bom = async (): Promise<Cells[]> => ((await ok("schedule", "show", JOB, "bom")).groups as { rows: { cells: Cells }[] }[]).flatMap((group) => group.rows.map((row) => row.cells));
const labor = async (): Promise<{ lines: Line[]; noRate: Miss[] }> => ok("labor", "show", JOB);

describe("labor for the paging job", () => {
  it("lists the analog backup relays and supplies under No rate, and counts the TPU250 as before", async () => {
    const result = await labor();
    const missed = result.noRate.filter((row) => row.system === "Paging");
    expect(missed.map((row) => row.item)).toEqual(expect.arrayContaining(["Transfer Relay RB1224", "24 V Supply AL600ULACMCB", "PTT Relay RBSNTTL", "Relay Box BC100", "AV Mute Relay VAR1", "VAR1 Supply PRS40C"]));
    expect(missed.find((row) => row.item === "Transfer Relay RB1224")).toMatchObject({ qty: 2, devices: ["TR-1", "TR-2"] });
    expect(missed[0]!.why).toMatch(/No EDC paging calculator gives hours/);
    expect(result.noRate.some((row) => /TPU250/.test(row.item))).toBe(false);
  });

  it("bills a gym horn at the indoor horn rate and an outside one at the outdoor rate", async () => {
    const by = Object.fromEntries((await labor()).lines.map((line) => [line.rate, line]));
    expect(by["lens.hornIndoor"]).toMatchObject({ qty: 1, devices: ["HRN-1-01"] });
    expect(by["lens.horn"]).toMatchObject({ qty: 1, devices: ["HRN-1-02"] });
  });

  it("counts as many CAT 6 runs as the parts list buys", async () => {
    const runs = (await labor()).lines.find((line) => line.rate === "nq.run")!;
    const a1 = (await bom()).filter((row) => row["Item"] === "A1").reduce((sum, row) => sum + Number(row.Qty), 0);
    expect(a1).toBeGreaterThan(0);
    expect(runs.qty).toBe(a1);
    expect(runs.devices).toEqual(expect.arrayContaining(["PA-1-01", "AMP-1-01", "PH-1-01"]));
  });
});

describe("the parts list's backup rows", () => {
  it("reads System Paging and names each part", async () => {
    const rows = await bom();
    for (const part of ["TPU250", "RB1224", "AL600ULACMCB", "RBSNTTL", "BC100", "VAR1", "PRS40C"]) expect(rows.find((row) => row["Part Number"] === part)?.System).toBe("Paging");
    expect(rows.find((row) => row["Part Number"] === "RB1224")?.Item).toBe("Transfer Relay");
    expect(rows.find((row) => row["Part Number"] === "RBSNTTL")?.Item).toBe("PTT Relay");
  });
});

describe("the gooseneck mic's cable", () => {
  it("runs one CAT 6 home from a PH Block made with block add", async () => {
    const list = (await ok("device", "list", JOB)) as { device: string; cable: string | null }[];
    expect(list.find((row) => row.device === "PH-1-01")?.cable).toBe("A1");
  });

  it("fails job check when the mic's cable is taken off", async () => {
    expect(JSON.stringify(await ok("job", "check", JOB))).not.toMatch(/No cable: PH-1-01/);
    await ok("device", "set", JOB, "PH-1-01", "--cable", "");
    const check = await ok("job", "check", JOB);
    expect(check.checks.issue.failing.join(" ")).toMatch(/No cable: PH-1-01\./);
  });
});
